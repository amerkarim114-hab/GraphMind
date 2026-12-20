# GraphMind — Eng Amer Karim

An agent-graph editor and runner in the browser. Transform, tool and condition nodes act on
real state, the run replays step by step, and the engine refuses to spin forever.

- **Live (GitHub Pages):** https://amerkarim114-hab.github.io/GraphMind/
- **Live (Vercel):** https://graphmind-livid.vercel.app/
- **Author:** Eng Amer Karim — https://eng-amer-karim.vercel.app/

## What it does

| Area | Detail |
| --- | --- |
| Nodes | Start, transform, tool, condition, end |
| Transforms | Uppercase, lowercase, trim, extract numbers, word count, reverse, text template |
| Tools | Top word frequency, FNV-1a checksum, token estimate |
| Conditions | contains, regular expression, length, has a number |
| Run | Deterministic execution from the start node with a 40-step cap and a per-node visit guard |
| Replay | Every step is logged with the state it produced; nodes light up as the run advances |
| Editing | Rename, retype, repoint edges, add and delete nodes; graph persists in `localStorage` |
| Portability | Export and import the graph as JSON |
| UI | Arabic/English (RTL/LTR), dark and light theme |

## The engine

`assets/engine.js` is pure: `runGraph(graph, input)` returns `{log, path, state, error}` and
never touches the DOM, so the same code runs in Node:

```bash
node --input-type=module -e "
import {runGraph, demoGraph} from './assets/engine.js';
console.log(runGraph(demoGraph(), 'The price is 250 EGP').path.join('>'));
"
# n1>n2>n3>n4>n6>n7
```

The demo graph routes on a price pattern: text that mentions a price takes the checksum
branch, everything else takes the word-frequency branch. Both converge on a template node.

## Run locally

```bash
python3 -m http.server 8080
```

## Structure

```
index.html          editor + run panel
docs.html           documentation (Arabic)
assets/engine.js    node types, transforms, tools, conditions, runner, validator
assets/app.js       editor UI, replay, import/export
assets/app.css      design system
assets/amer.png     project author
```

Built and maintained by Eng Amer Karim.
