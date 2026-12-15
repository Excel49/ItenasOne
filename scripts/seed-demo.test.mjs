import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const seedPath = fileURLToPath(new URL('./seed-demo.mjs', import.meta.url));
async function withFakeGateway(users, run) {
  const state = { users, passwords: new Map(), registrations: 0, roleChanges: 0, loginAttempts: [] };
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : undefined;
    const send = (status, data) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (req.method === 'POST' && req.url === '/api/v1/auth/login') {
      const user = state.users.find((item) => item.nim_nip === body.nim_nip);
      state.loginAttempts.push(body.nim_nip);
      const expectedPassword = state.passwords.get(user?.id);
      if (!user || user.status !== 'ACTIVE' || body.password !== expectedPassword) return send(401, { message: 'Invalid credentials' });
      return send(200, { user, access_token: 'mhs-token' });
    }
    if (req.method === 'POST' && req.url === '/api/v1/auth/register') {
      if (state.users.some((user) => user.nim_nip === body.nim_nip || user.email === body.email)) {
        return send(409, { message: 'NIM/NIP or email is already registered' });
      }
      state.registrations += 1;
      const created = {
        id: '22222222-2222-4222-8222-222222222222', nim_nip: body.nim_nip, nama: body.nama,
        email: body.email, role: 'MHS', status: 'ACTIVE',
      };
      state.passwords.set(created.id, body.password);
      state.users.push(created);
      return send(201, { user: created, access_token: 'created-token' });
    }
    if (req.method === 'POST' && req.url === '/api/v1/auth/logout') return send(200, { logged_out: true });
    if (req.method === 'PATCH' && req.url.includes('/role')) {
      state.roleChanges += 1;
      return send(200, { message: 'unexpected role change' });
    }
    return send(404, { message: 'Unexpected test endpoint' });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run(server.address().port, state);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

function runSeed(port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [seedPath, '--mhs2-only'], {
      env: {
        ...process.env,
        ITENAS_API_BASE_URL: `http://127.0.0.1:${port}/api/v1`,
        DEMO_MHS2_NIM_NIP: 'DEMO-MHS-002',
        DEMO_MHS2_NAME: 'Demo Mahasiswa 2',
        DEMO_MHS2_EMAIL: 'demo-mhs2@example.invalid',
        DEMO_MHS2_PASSWORD: 'test-mhs2-password-123',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, stdout, stderr }));
  });
}

test('targeted MHS 2 seed creates once and reuses the same active account on rerun', async () => {
  await withFakeGateway([], async (port, state) => {
    const first = await runSeed(port);
    assert.equal(first.code, 0, first.stderr);
    assert.match(first.stdout, /DEMO-MHS-002: account created and login verified/);
    assert.equal(state.registrations, 1);
    assert.equal(state.users.length, 1);

    const second = await runSeed(port);
    assert.equal(second.code, 0, second.stderr);
    assert.match(second.stdout, /DEMO-MHS-002: existing account reused and login verified/);
    assert.equal(state.registrations, 1);
    assert.equal(state.roleChanges, 0);
    assert.equal(state.passwords.get(state.users[0].id), 'test-mhs2-password-123');
    assert.equal(state.users[0].role, 'MHS');
    assert.equal(state.users[0].status, 'ACTIVE');
    assert.doesNotMatch(`${first.stdout}${first.stderr}${second.stdout}${second.stderr}`, /test-mhs2-password-123/);
  });
});

test('targeted MHS 2 seed refuses to alter an existing non-MHS account', async () => {
  const existing = {
    id: '33333333-3333-4333-8333-333333333333', nim_nip: 'DEMO-MHS-002',
    nama: 'Demo Mahasiswa 2', email: 'demo-mhs2@example.invalid', role: 'DSN', status: 'ACTIVE',
  };
  await withFakeGateway([existing], async (port, state) => {
    state.passwords.set(existing.id, 'test-mhs2-password-123');
    const result = await runSeed(port);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /does not match the requested active MHS account; no changes were made/);
    assert.equal(state.registrations, 0);
    assert.equal(state.roleChanges, 0);
    assert.equal(state.users[0].role, 'DSN');
    assert.deepEqual(state.loginAttempts, ['DEMO-MHS-002']);
  });
});
