# jsonflat-entry

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/wawanmol/jsonflat-entry/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/wawanmol/jsonflat-entry/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flattens a JSON array of nested objects into one dotted-column CSV table,
byte-exact: plain objects are flattened by joining keys with ".", arrays
and primitives become cells, columns are sorted in JavaScript's default
(UTF-16) order, and fields are quoted only when they hold a comma, a
double quote, LF or CR. Built for speed: one JSON.parse, one flattening
walk whose column registry is a path cache keyed by the interned JSON keys
(each dotted name is built and hashed only once), cells converted and
escaped during the walk, then a hybrid emit — scratch-row joins for dense
tables, sorted pair gaps for wide sparse ones.

## Run it

```sh
node main.ts
```

Reads the single `/input/<id>.in` and writes `/output/<id>.out`
(`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` override the directories
outside the grader). Node.js 22, standard library only.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wawan-mol&utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
