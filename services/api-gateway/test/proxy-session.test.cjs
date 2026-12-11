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
  assert.ok(openApiDocument.paths['/lost-found/claims/{claim_id}/handover']);
  assert.ok(openApiDocument.paths['/notifications/{id}/read']);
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
