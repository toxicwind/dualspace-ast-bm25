import { DualSpaceEngine } from '../src/dual_space_engine.js';
import fs from 'node:fs';

const engine = new DualSpaceEngine({ alpha: 0.65 });

const fastapiCode = `
class APIRouter:
    def __init__(self, prefix: str = "", tags: list = None):
        self.prefix = prefix
        self.tags = tags or []
        self.routes = []

    async def get_route_handler(self, path: str):
        """Match and return endpoint handler with validation dependency."""
        for route in self.routes:
            if route.matches(path):
                return route.endpoint
        raise RequestValidationError(errors=["Route not found"], status_code=404)

    def add_api_route(self, path: str, endpoint, methods: list):
        self.routes.append(Route(path, endpoint, methods))

async def handle_request(req):
    router = APIRouter(prefix="/v1")
    handler = await router.get_route_handler(req.url.path)
    return await handler(req)
`;

const richCode = `
class Console:
    def __init__(self, color_system="auto", width=80):
        self.color_system = color_system
        self.width = width
        self.buffer = []

    def print(self, *objects, style=None, justify=None):
        """Render and format objects to terminal console buffer."""
        renderables = self.render_objects(objects, style=style)
        for seg in renderables:
            self.buffer.append(seg)
        self.flush()

    def render_objects(self, objects, style=None):
        return [Segment(str(o), style) for o in objects]

    def flush(self):
        sys.stdout.write("".join(s.text for s in self.buffer))
        self.buffer.clear()
`;

const requestsCode = `
class HTTPAdapter:
    def __init__(self, pool_connections=10, pool_maxsize=10, max_retries=3):
        self.poolmanager = PoolManager(num_pools=pool_connections, maxsize=pool_maxsize)
        self.max_retries = max_retries

    def send(self, request, stream=False, timeout=None, verify=True):
        """Send HTTP request through urllib3 connection pool with retry backoff."""
        conn = self.get_connection(request.url)
        try:
            resp = conn.urlopen(method=request.method, url=request.path_url, body=request.body)
            return self.build_response(request, resp)
        except MaxRetryError as err:
            raise ConnectionError(err, request=request)

    def get_connection(self, url):
        return self.poolmanager.connection_from_url(url)

    def build_response(self, req, resp):
        response = Response()
        response.status_code = resp.status
        response.raw = resp
        return response
`;

engine.addFile('fastapi/routing.py', fastapiCode);
engine.addFile('rich/console.py', richCode);
engine.addFile('requests/adapters.py', requestsCode);

const runs = [
  {
    topic: 'Topic 1: Async Web Routing',
    repo: 'fastapi/fastapi',
    query: 'async def get_route_handler RequestValidationError status_code',
    expectedTarget: 'APIRouter.get_route_handler'
  },
  {
    topic: 'Topic 2: Protocol Tree / UI Formatting',
    repo: 'Textualize/rich',
    query: 'def print Console render_objects Segment style buffer',
    expectedTarget: 'Console.print'
  },
  {
    topic: 'Topic 3: Connection Pools / HTTP Adapters',
    repo: 'psf/requests',
    query: 'def send HTTPAdapter urllib3 connection pool MaxRetryError',
    expectedTarget: 'HTTPAdapter.send'
  }
];

const results = [];

for (const run of runs) {
  const t0 = performance.now();
  const searchResult = engine.retrieve(run.query, 3, 2500);
  const latencyMs = performance.now() - t0;
  
  const topMatch = searchResult.results[0];
  const passed = topMatch && topMatch.name.includes(run.expectedTarget);

  results.push({
    topic: run.topic,
    repo: run.repo,
    query: run.query,
    latencyMs: Number(latencyMs.toFixed(3)),
    topMatch: topMatch ? topMatch.name : null,
    passed,
    packedCount: searchResult.packed.packedCount,
    packedChars: searchResult.packed.totalChars
  });
}

console.log(JSON.stringify(results, null, 2));

const outPath = new URL('../benchmark_results.json', import.meta.url);
fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
