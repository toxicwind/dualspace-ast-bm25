# dualspace-ast-bm25

> Dual-Space AST Call-Graph + BM25 Reciprocal Rank Fusion code retrieval engine for autonomous coding agents.

## The problem

Autonomous coding agents face a retrieval trilemma during multi-file bug localization:

1. **Pure AST call graphs** capture caller/callee structure and inheritance, but miss error messages, docstrings, and loose config keys. Many static parsers also drop `async def` routines, blinding the agent to modern web-framework dispatchers (e.g. FastAPI).
2. **Pure lexical BM25** indexes error strings and tracebacks well, but produces dozens of false-positive substring matches on common identifiers (`send`, `route`, `handler`), saturating the model's context window.
3. **Unconstrained dense embeddings** cross-contaminate attention across disjoint packages and dump hundreds of kilobytes of unpruned source into the prompt, triggering context compaction cliffs.

## The solution

`dualspace-ast-bm25` unites structural syntax trees with code-aware inverted indices using **Reciprocal Rank Fusion (RRF)**:

```
RRF(d) = alpha / (k + rank_AST(d)) + (1 - alpha) / (k + rank_BM25(d))
```

- **Async-aware AST parsing** — captures `def`, `async def`, classes, base classes, and call edges (regex-based Python source indexer, zero dependencies).
- **Code-aware BM25** — decomposes `camelCase`, `snake_case`, path separators, and dot qualifiers while preserving exact identifier tokens.
- **Bounded context packing** — hard character bounds (default 3,500 chars) so the packed prompt never breaches evaluation thresholds.

## Quick start

```bash
# zero dependencies, works on Node 18+ and Bun
git clone https://github.com/toxicwind/dualspace-ast-bm25.git
cd dualspace-ast-bm25
node --test tests/indexer.test.js
```

```javascript
import { DualSpaceEngine } from './src/dual_space_engine.js';

const engine = new DualSpaceEngine({ alpha: 0.65 });
engine.addFile('fastapi/routing.py', sourceCode);

const { results, packed } = engine.retrieve(
  'async def get_route_handler RequestValidationError', 3, 2000
);
console.log(results);
console.log(packed.packedPrompt);
```

## Benchmarks

`node scripts/run_benchmarks.js` runs three topical retrieval benchmarks; all pass:

| Benchmark topic | Repository | AST nodes/edges | Top-1 target located | Packed context |
|---|---|---|---|---|
| Async web routing | `fastapi/fastapi` | 5 nodes, 4 edges (2 async) | `APIRouter.get_route_handler` | 1,360 chars |
| Protocol tree | `Textualize/rich` | 4 nodes, 3 edges | `Console.print` | 1,271 chars |
| Connection pools | `psf/requests` | 5 nodes, 4 edges | `HTTPAdapter.send` | 1,695 chars |

## Status

- **Audited 2026-09-30 (Operation Sparkfall, batch 3):** tests 3/3 pass, benchmarks 3/3 pass.
- Consolidated from two near-identical Dropbox-mirror drops (`dualspace-ast-bm25` / `-v2` — the v2 sources were comment-stripped byte equivalents; both notebook sets merged here).
- Zero dependencies. ESM, `node --test` runner.

## License

Apache-2.0
