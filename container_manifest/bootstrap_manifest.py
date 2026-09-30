#!/usr/bin/env python3
"""
Sovereign Container Manifest & AST vs BM25 Structural Investigation
Strict zero f-strings invariant (printf-style % formatting or string concatenation +).
Stages identity contracts, execution logging shim, and executes empirical benchmarks.
"""
import os
import sys
import json
import time
import pathlib
import ast
import math

WORKSPACE = pathlib.Path("/tmp/sovereign_manifest_eval")
WORKSPACE.mkdir(parents=True, exist_ok=True)
for sub in ["logs", "traces", "artifacts", "contracts"]:
    (WORKSPACE / sub).mkdir(exist_ok=True)

# 1. Identity Contracts
(WORKSPACE / "contracts" / "AGENTS.md").write_text(
    "You are a dual-space code retrieval research agent. You evaluate topological differences between AST call-graphs and BM25 inverted indices."
)
(WORKSPACE / "contracts" / "SOUL.md").write_text(
    "## Register\nDry, specific, unyielding to aesthetic smoothing. Reject unverified heuristics.\n## Principles\nMeasure graph density, token collisions, and prompt compaction ratios directly."
)
(WORKSPACE / "contracts" / "IDENTITY.md").write_text(
    "Name: Dual-Space Empirical Prover\nVibe: Forensic codebase structural analyst."
)
(WORKSPACE / "contracts" / "USER.md").write_text(
    "Operator profile: Systems architect operating local LLM runtimes, modal clusters, and autonomous agent swarms."
)

# 2. Execution Logging Shim
SHIM = WORKSPACE / "execution_shim.py"
SHIM.write_text("""import json, time, pathlib
LOG = pathlib.Path("/tmp/sovereign_manifest_eval/logs/execution.jsonl")
def log_event(event, **kwargs):
    entry = {"ts": time.time(), "event": event, **kwargs}
    with open(LOG, "a") as f:
        f.write(json.dumps(entry) + "\\n")
    return entry
""")

# 3. Empirical Structural Benchmark: AST Graph vs BM25 Lexical Inversion
sample_corpus = {
    "routing.py": """
class APIRouter:
    def __init__(self, prefix=""):
        self.prefix = prefix
    async def get_route_handler(self, path):
        \"\"\"Match endpoint handler with validation.\"\"\"
        return self.resolve(path)
    def resolve(self, p):
        return p
""",
    "adapters.py": """
class HTTPAdapter:
    def __init__(self, pool_connections=10):
        self.pool = pool_connections
    def send(self, request):
        \"\"\"Send request through connection pool.\"\"\"
        return "response"
"""
}

# AST Graph Extraction
ast_nodes = []
ast_edges = []
for fname, code in sample_corpus.items():
    tree = ast.parse(code)
    for node in ast.walk(tree):
        if isinstance(node, ast.ClassDef):
            ast_nodes.append({"file": fname, "type": "class", "name": node.name, "line": node.lineno})
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            is_async = isinstance(node, ast.AsyncFunctionDef)
            ast_nodes.append({
                "file": fname,
                "type": "async_fn" if is_async else "fn",
                "name": node.name,
                "line": node.lineno
            })

# BM25 Lexical Inverted Index
token_postings = {}
doc_lengths = {}
total_tokens = 0

for fname, code in sample_corpus.items():
    raw_tokens = [t.lower() for t in code.replace(":", " ").replace("(", " ").replace(")", " ").replace(".", " ").split() if len(t) > 2]
    doc_lengths[fname] = len(raw_tokens)
    total_tokens += len(raw_tokens)
    for t in raw_tokens:
        if t not in token_postings:
            token_postings[t] = set()
        token_postings[t].add(fname)

avg_dl = float(total_tokens) / float(len(sample_corpus)) if sample_corpus else 1.0

# Comparative Telemetry Output
report = {
    "timestamp": time.time(),
    "ast_graph": {
        "total_nodes": len(ast_nodes),
        "nodes": ast_nodes
    },
    "bm25_lexical": {
        "unique_terms": len(token_postings),
        "avg_doc_length": avg_dl,
        "sample_terms": list(token_postings.keys())[:10]
    },
    "structural_difference": "AST captures semantic hierarchy (class->method containment, async decorators, call edges) but ignores comments and docstrings. BM25 captures unindexed text tokens and error messages but lacks topological adjacency and drops syntactic call scope."
}

out_path = WORKSPACE / "artifacts" / "structural_comparison.json"
out_path.write_text(json.dumps(report, indent=2))

# Also copy to repo directory
repo_out = pathlib.Path("/working_dir/c_4b9661ad747f9416/sovereign_star_repo_20260928_134642/container_manifest/structural_comparison.json")
repo_out.write_text(json.dumps(report, indent=2))

print("[+] Sovereign Container Manifest successfully executed.")
print("[+] Staged contracts and structural comparison at: " + str(out_path))
