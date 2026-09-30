import test from 'node:test';
import assert from 'node:assert';
import { ASTGraphIndexer } from '../src/ast_indexer.js';
import { BM25Retriever } from '../src/bm25_retriever.js';
import { DualSpaceEngine } from '../src/dual_space_engine.js';

test('ASTGraphIndexer: parses classes, async functions, methods, and call edges', () => {
  const indexer = new ASTGraphIndexer();
  const sampleCode = `
class APIRouter:
    def __init__(self, prefix=""):
        self.prefix = prefix

    async def get_route_handler(self, path):
        """Retrieve handler for path."""
        handler = self.match_route(path)
        return handler

    def match_route(self, path):
        return path

async def top_level_async(req):
    router = APIRouter()
    return await router.get_route_handler(req)
`;

  const summary = indexer.parsePython('fastapi/routing.py', sampleCode);
  assert.strictEqual(summary.nodeCount, 5);
  assert.ok(summary.edgeCount > 0);

  const routeHandlerNode = indexer.nodes.get('fastapi/routing.py::fn::APIRouter.get_route_handler');
  assert.ok(routeHandlerNode);
  assert.strictEqual(routeHandlerNode.isAsync, true);
  assert.strictEqual(routeHandlerNode.type, 'async_function');
  assert.strictEqual(routeHandlerNode.docstring, '"""Retrieve handler for path."""');

  const neighbors = indexer.getNeighbors('fastapi/routing.py::class::APIRouter', 1);
  assert.ok(neighbors.length >= 3);

  const deepNeighbors = indexer.getNeighbors('fastapi/routing.py::class::APIRouter', 2);
  assert.ok(deepNeighbors.length >= 3);
});

test('BM25Retriever: tokenizes and ranks relevant documents with sub-token splitting', () => {
  const bm25 = new BM25Retriever();
  bm25.addDocument('doc1', 'async def get_route_handler RequestValidationError HTTP_422');
  bm25.addDocument('doc2', 'class ConnectionPool urllib3 PoolManager maxsize');
  bm25.addDocument('doc3', 'def render_console_table Textualize Rich Console print');

  assert.strictEqual(bm25.totalDocs, 3);
  assert.ok(bm25.avgDocLength > 0);

  const results = bm25.score('route handler validation error');
  assert.ok(results.length > 0);
  assert.strictEqual(results[0].docId, 'doc1');

  assert.deepStrictEqual(bm25.tokenize(''), []);
  assert.deepStrictEqual(bm25.tokenize('123 456'), []);
  assert.deepStrictEqual(bm25.score('nonexistent term'), []);
});

test('DualSpaceEngine: Reciprocal Rank Fusion & bounded context packing', () => {
  const engine = new DualSpaceEngine({ alpha: 0.65, rrfConstant: 50 });

  const pyCode1 = `
class APIRouter:
    async def get_route_handler(self, path):
        return self.resolve(path)
    def resolve(self, p):
        return p
`;
  const pyCode2 = `
class HTTPAdapter:
    def send(self, request):
        return "response"
`;

  engine.addFile('fastapi/routing.py', pyCode1);
  engine.addFile('requests/adapters.py', pyCode2);

  const search = engine.retrieve('async get_route_handler', 3, 2000);
  assert.strictEqual(search.results[0].name, 'APIRouter.get_route_handler');
  assert.ok(search.packed.totalChars <= 2000);
  assert.ok(search.packed.packedCount >= 1);
  assert.ok(search.packed.packedPrompt.includes('get_route_handler'));
});
