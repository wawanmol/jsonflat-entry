// Fastest Nested JSON Flattener to Dotted CSV — make.fun entry.
// Reads the single /input/<id>.in (MAKEFUN_INPUT_DIR locally), writes
// /output/<id>.out. Strategy: JSON.parse once; flatten every row in one
// walk that registers columns through a path cache keyed by the interned
// JSON keys (each dotted column name is built and hashed only on its first
// occurrence); cells are converted and CSV-escaped during the walk; column
// names are sorted with JavaScript's default sort; rows are then emitted
// either through a scratch array (dense tables) or by sorting each row's
// pairs and emitting comma gaps (wide sparse tables).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

let id = '';
for (const f of readdirSync(inDir)) {
  if (f.endsWith('.in')) { id = f.slice(0, -3); break; }
}
const text = readFileSync(join(inDir, id + '.in'), 'utf8');

// CSV field quoting: quote only when the field holds a comma, a double
// quote, LF or CR; double quotes inside are doubled.
function esc(s) {
  const i1 = s.indexOf(',');
  const i2 = s.indexOf('"');
  if (i1 < 0 && i2 < 0 && s.indexOf('\n') < 0 && s.indexOf('\r') < 0) return s;
  return '"' + (i2 >= 0 ? s.replaceAll('"', '""') : s) + '"';
}

// Array cell: JSON.stringify(array), then CSV quoting. The stringify text
// never holds a literal LF/CR, and an array of 2+ elements always holds a
// top-level comma, so only '"' needs checking there.
function arrCell(v) {
  const len = v.length;
  if (len === 0) return '[]';
  if (len === 1) {
    const e = v[0];
    if (e === null) return '[null]';
    const t = typeof e;
    if (t === 'number') return '[' + e + ']';
    if (t === 'boolean') return e ? '[true]' : '[false]';
  }
  const s = JSON.stringify(v);
  if (len >= 2) return '"' + (s.indexOf('"') >= 0 ? s.replaceAll('"', '""') : s) + '"';
  if (s.indexOf(',') < 0 && s.indexOf('"') < 0) return s;
  return '"' + (s.indexOf('"') >= 0 ? s.replaceAll('"', '""') : s) + '"';
}

const rows = JSON.parse(text);
const reg = Object.create(null); // dotted column name -> discovery index
const names = [];                // discovery index -> dotted column name
const pcol = [];                 // flat pairs: column discovery index
const pcell = [];                // flat pairs: escaped cell text
const rowOff = [0];              // pair offset per row
// Path cache: node.kids[key] = { leaf, child }; leaf caches the column
// index for that exact key path, child the node for nested objects.
// Dotted keys ({"a.b":1} vs {"a":{"b":2}}) resolve through reg, so both
// paths land on the same column.
const root = { prefix: '', kids: Object.create(null) };

function walk(o, node) {
  const kids = node.kids;
  for (const k in o) {
    const v = o[k];
    const t = typeof v;
    let e = kids[k];
    if (e === undefined) { e = { leaf: -1, child: null }; kids[k] = e; }
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      if (e.child === null) e.child = { prefix: node.prefix + k + '.', kids: Object.create(null) };
      walk(v, e.child);
      continue;
    }
    if (e.leaf < 0) {
      const name = node.prefix + k;
      let idx = reg[name];
      if (idx === undefined) { idx = names.length; reg[name] = idx; names.push(name); }
      e.leaf = idx;
    }
    let c;
    if (v === null) c = '';
    else if (t === 'string') c = esc(v);
    else if (t === 'number') c = '' + v;
    else if (t === 'boolean') c = v ? 'true' : 'false';
    else c = arrCell(v);
    pcol.push(e.leaf);
    pcell.push(c);
  }
}
for (let r = 0; r < rows.length; r++) { walk(rows[r], root); rowOff.push(pcol.length); }

const sorted = names.slice().sort(); // default sort: UTF-16 code units
const C = sorted.length;
const remap = new Int32Array(C); // discovery index -> sorted index
for (let i = 0; i < C; i++) remap[reg[sorted[i]]] = i;
for (let j = 0; j < pcol.length; j++) pcol[j] = remap[pcol[j]];

let out = sorted.map(esc).join(',') + '\n';
const avgK = rows.length > 0 ? pcol.length / rows.length : 0;
if (C >= 160 && avgK * 3 < C) {
  // Wide sparse table: sort each row's pairs by column, emit comma gaps.
  const commas = [''];
  for (let i = 1; i <= C; i++) commas.push(commas[i - 1] + ',');
  if (C < 2097152 && pcol.length < 2097152) {
    let maxK = 0;
    for (let r = 0; r < rows.length; r++) { const k = rowOff[r + 1] - rowOff[r]; if (k > maxK) maxK = k; }
    const packed = new Float64Array(maxK); // column * 2^21 + pair index
    for (let r = 0; r < rows.length; r++) {
      const a = rowOff[r], b = rowOff[r + 1];
      const k = b - a;
      for (let j = 0; j < k; j++) packed[j] = pcol[a + j] * 2097152 + (a + j);
      const view = packed.subarray(0, k);
      view.sort();
      let p = -1;
      for (let j = 0; j < k; j++) {
        const key = view[j];
        const si = Math.floor(key / 2097152);
        // RULES guarantee one value per column per row; if a duplicate ever
        // appeared, keep the last in walk order (packed keys sort by pair
        // index within a column), matching plain overwrite semantics.
        if (j + 1 < k && Math.floor(view[j + 1] / 2097152) === si) continue;
        out += commas[p < 0 ? si : si - p] + pcell[key - si * 2097152];
        p = si;
      }
      out += commas[p < 0 ? C - 1 : C - 1 - p] + '\n';
    }
  } else {
    const idxs = [];
    for (let r = 0; r < rows.length; r++) {
      const a = rowOff[r], b = rowOff[r + 1];
      idxs.length = 0;
      for (let j = a; j < b; j++) idxs.push(j);
      idxs.sort((x, y) => pcol[x] - pcol[y] || x - y);
      let p = -1;
      for (let j = 0; j < idxs.length; j++) {
        const si = pcol[idxs[j]];
        if (j + 1 < idxs.length && pcol[idxs[j + 1]] === si) continue;
        out += commas[p < 0 ? si : si - p] + pcell[idxs[j]];
        p = si;
      }
      out += commas[p < 0 ? C - 1 : C - 1 - p] + '\n';
    }
  }
} else if (avgK * 2 > C) {
  // Dense table: place cells into a scratch row, join by hand.
  const scratch = new Array(C).fill('');
  for (let r = 0; r < rows.length; r++) {
    scratch.fill('');
    for (let j = rowOff[r]; j < rowOff[r + 1]; j++) scratch[pcol[j]] = pcell[j];
    let line = C > 0 ? scratch[0] : '';
    for (let i = 1; i < C; i++) line += ',' + scratch[i];
    out += line + '\n';
  }
} else {
  const scratch = new Array(C).fill('');
  const touched = [];
  for (let r = 0; r < rows.length; r++) {
    touched.length = 0;
    for (let j = rowOff[r]; j < rowOff[r + 1]; j++) { const si = pcol[j]; scratch[si] = pcell[j]; touched.push(si); }
    out += scratch.join(',') + '\n';
    for (let j = 0; j < touched.length; j++) scratch[touched[j]] = '';
  }
}

try {
  writeFileSync(join(outDir, id + '.out'), out);
} catch {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, id + '.out'), out);
}
