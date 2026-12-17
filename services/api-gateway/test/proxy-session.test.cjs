const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildProxyMiddleware } = require('../dist/proxy/proxy.middleware');
const { openApiDocument } = require('../dist/openapi.document');

const claims = {
  sub: '84b7e55a-9838-4bc6-8f32-43a5c4d83a53',
  role: 'MHS',
  unit_id: null,
  sid: '8ef8d1f1-a84e-4ef1-9ddf-8f0bdb7d0ddd',
  token_use: 'access',
};

function responseRecorder() {
  const response = {
    code: 200,
    body: undefined,
    headers: {},
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    send(body) { this.body = body; return this; },
    end() { return this; },
  };
  return response;
}

function request(role = 'MHS') {
  return {
    originalUrl: '/api/v1/complaints/mine',
    method: 'GET',
    socket: { remoteAddress: '127.0.0.1' },
    header(name) {
      return name.toLowerCase() === 'authorization' ? 'Bearer test-access-token' : undefined;
    },
    role,
  };
}

test('Gateway Swagger document includes the proxied API contract', () => {
  assert.ok(Object.keys(openApiDocument.paths).length >= 37);
  assert.ok(openApiDocument.paths['/auth/register']);
  assert.ok(openApiDocument.paths['/complaints/{ticket_id}/status']);
  assert.ok(openApiDocument.paths['/complaints/{ticket_id}/assignable-officers']);
  assert.ok(openApiDocument.paths['/lost-found/claims/validate-ticket']);
  assert.ok(openApiDocument.paths['/lost-found/claims/confirm-handover']);
  assert.ok(openApiDocument.paths['/notifications/{id}/read']);
  assert.ok(openApiDocument.paths['/directory/buildings']);
  assert.ok(openApiDocument.paths['/directory/programs']);
  assert.ok(openApiDocument.paths['/directory/laboratories']);
});

test('Gateway exposes catalog reads and restricts catalog writes to ADM', async () => {
  const priorFetch = global.fetch;
  const priorKey = process.env.INTERNAL_SERVICE_KEY;
  process.env.INTERNAL_SERVICE_KEY = 'test-internal-service-key';
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return String(url).includes('/sessions/validate') ? Response.json({ active: true }) : Response.json([], { status: init.method === 'POST' ? 201 : 200 });
  };
  try {
    const anonymous = buildProxyMiddleware({ verifyAsync: async () => { throw new Error('must not validate anonymous request'); } });
    const publicReq = request(); publicReq.method = 'GET'; publicReq.originalUrl = '/api/v1/directory/buildings';
    publicReq.header = () => undefined;
    const publicRes = responseRecorder();
    await anonymous(publicReq, publicRes, () => {});
    assert.equal(publicRes.code, 200);
    assert.match(calls[0].url, /directory-notification:3002\/directory\/buildings$/);

    const mhsMiddleware = buildProxyMiddleware({ verifyAsync: async () => claims });
    const deniedReq = request(); deniedReq.method = 'POST'; deniedReq.originalUrl = '/api/v1/directory/buildings';
    const denied = responseRecorder();
    await mhsMiddleware(deniedReq, denied, () => {});
    assert.equal(denied.code, 403);

    const admMiddleware = buildProxyMiddleware({ verifyAsync: async () => ({ ...claims, role: 'ADM' }) });
    const allowedReq = request('ADM'); allowedReq.method = 'POST'; allowedReq.originalUrl = '/api/v1/directory/buildings'; allowedReq.body = { nama: 'QA Building' };
    allowedReq.header = (name) => name.toLowerCase() === 'authorization' ? 'Bearer test-access-token' : name.toLowerCase() === 'content-type' ? 'application/json' : undefined;
    const allowed = responseRecorder();
    await admMiddleware(allowedReq, allowed, () => {});
    assert.equal(allowed.code, 201);
    assert.equal(calls.at(-1).init.headers.get('x-user-role'), 'ADM');
  } finally { global.fetch = priorFetch; process.env.INTERNAL_SERVICE_KEY = priorKey; }
});

test('Gateway restricts assignment candidate lookup to ADM', async () => {
  const priorFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => { calls.push(String(url)); return Response.json({ active: true }); };
  try {
    const middleware = buildProxyMiddleware({ verifyAsync: async () => ({ ...claims, role: 'PTG' }) });
    const req = request('PTG');
    req.originalUrl = '/api/v1/complaints/11111111-1111-4111-8111-111111111111/assignable-officers';
    const res = responseRecorder();
    await middleware(req, res, () => {});
    assert.equal(res.code, 403);
    assert.equal(calls.length, 1);
  } finally { global.fetch = priorFetch; }
});

test('Gateway permits PTG Lost & Found tasks and denies MHS access to the PTG queue', async () => {
  const priorFetch = global.fetch;
  const priorKey = process.env.INTERNAL_SERVICE_KEY;
  process.env.INTERNAL_SERVICE_KEY = 'test-internal-service-key';
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return String(url).includes('/sessions/validate') ? Response.json({ active: true }) : Response.json({ custody: [], pickups: [] });
  };
  try {
    const mhsMiddleware = buildProxyMiddleware({ verifyAsync: async () => claims });
    const denied = responseRecorder();
    const req = request('MHS'); req.originalUrl = '/api/v1/lost-found/tasks';
    await mhsMiddleware(req, denied, () => {});
    assert.equal(denied.code, 403);
    assert.equal(calls.length, 1);

    calls.length = 0;
    const ptgMiddleware = buildProxyMiddleware({ verifyAsync: async () => ({ ...claims, role: 'PTG' }) });
    const allowed = responseRecorder();
    await ptgMiddleware(req, allowed, () => {});
    assert.equal(allowed.code, 200);
    assert.equal(calls.length, 2);
    assert.match(calls[1].url, /lost-found:8002\/tasks$/);
    assert.equal(calls[1].init.headers.get('x-user-role'), 'PTG');
  } finally { global.fetch = priorFetch; process.env.INTERNAL_SERVICE_KEY = priorKey; }
});

test('Gateway enables DSN personal service endpoints and denies staff-only operations', async () => {
  const priorFetch = global.fetch;
  const priorKey = process.env.INTERNAL_SERVICE_KEY;
  process.env.INTERNAL_SERVICE_KEY = 'test-internal-service-key';
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return String(url).includes('/sessions/validate') ? Response.json({ active: true }) : Response.json([]);
  };
  const dsn = buildProxyMiddleware({ verifyAsync: async () => ({ ...claims, role: 'DSN' }) });
  try {
    for (const [method, path] of [
      ['GET', '/api/v1/complaints/mine'],
      ['GET', '/api/v1/lost-found/claims/mine'],
      ['GET', '/api/v1/notifications'],
    ]) {
      calls.length = 0;
      const req = request('DSN'); req.method = method; req.originalUrl = path;
      const res = responseRecorder();
      await dsn(req, res, () => {});
      assert.equal(res.code, 200, `${method} ${path} should be available to DSN`);
      assert.equal(calls.length, 2);
    }
    for (const [method, path] of [
      ['GET', '/api/v1/complaints'],
      ['PATCH', '/api/v1/complaints/11111111-1111-4111-8111-111111111111/assignment'],
      ['GET', '/api/v1/lost-found/tasks'],
      ['POST', '/api/v1/lost-found/items/11111111-1111-4111-8111-111111111111/custody/confirm'],
      ['PATCH', '/api/v1/lost-found/claims/11111111-1111-4111-8111-111111111111/decision'],
    ]) {
      calls.length = 0;
      const req = request('DSN'); req.method = method; req.originalUrl = path;
      const res = responseRecorder();
      await dsn(req, res, () => {});
      assert.equal(res.code, 403, `${method} ${path} must remain staff-only`);
      assert.equal(calls.length, 1, 'forbidden operations must not be proxied to a business service');
    }
  } finally { global.fetch = priorFetch; process.env.INTERNAL_SERVICE_KEY = priorKey; }
});

test('Gateway rejects a revoked session before proxying to a business service', async () => {
  const priorFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    return Response.json({ active: false });
  };
  process.env.INTERNAL_SERVICE_KEY = 'test-internal-service-key';
  try {
    const middleware = buildProxyMiddleware({ verifyAsync: async () => claims });
    const res = responseRecorder();
    await middleware(request(), res, () => {});
    assert.equal(res.code, 401);
    assert.equal(calls.length, 1);
    assert.match(calls[0], /auth\/internal\/sessions\/validate$/);
  } finally { global.fetch = priorFetch; }
});

test('Gateway enforces the MHS role after validating the active session', async () => {
  const priorFetch = global.fetch;
  const calls = [];
  global.fetch = async (url) => {
    calls.push(String(url));
    return Response.json({ active: true });
  };
  try {
    const middleware = buildProxyMiddleware({ verifyAsync: async () => ({ ...claims, role: 'PTG' }) });
    const res = responseRecorder();
    await middleware(request('PTG'), res, () => {});
    assert.equal(res.code, 403);
    assert.equal(calls.length, 1);
  } finally { global.fetch = priorFetch; }
});

test('Gateway forwards an active verified session with internal headers', async () => {
  const priorFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return String(url).includes('/sessions/validate')
      ? Response.json({ active: true })
      : Response.json([{ ticket_no: 'CMP-TEST' }]);
  };
  try {
    const middleware = buildProxyMiddleware({ verifyAsync: async () => claims });
    const res = responseRecorder();
    await middleware(request(), res, () => {});
    assert.equal(res.code, 200);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].init.headers.get('x-internal-key'), process.env.INTERNAL_SERVICE_KEY);
    assert.equal(calls[1].init.headers.get('x-user-id'), claims.sub);
    assert.equal(calls[1].init.headers.get('x-session-id'), claims.sid);
  } finally { global.fetch = priorFetch; }
});
