const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JwtService } = require('@nestjs/jwt');
const { UnauthorizedException } = require('@nestjs/common');
const { AuthService } = require('../dist/auth/auth.service');

process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-at-least-32-characters';
const accessSecret = 'test-access-secret-that-is-at-least-32-characters-long';
const user = {
  id: '84b7e55a-9838-4bc6-8f32-43a5c4d83a53',
  nim_nip: 'TEST0001',
  nama: 'Session Test',
  email: 'session-test@example.invalid',
  password_hash: 'unused-in-session-tests',
  role_id: 1,
  role: 'MHS',
  unit_id: null,
  status: 'ACTIVE',
  created_at: new Date(),
};

function serviceWith(query) {
  const database = { query };
  const jwt = new JwtService({ secret: accessSecret, signOptions: { algorithm: 'HS256' } });
  return { service: new AuthService(database, jwt), jwt };
}

test('issueTokens persists a session and includes the session id in access token', async () => {
  let inserted;
  const { service, jwt } = serviceWith(async (sql, values) => {
    inserted = { sql, values };
    return { rowCount: 1, rows: [] };
  });

  const tokens = await service.issueTokens(user);
  const claims = await jwt.verifyAsync(tokens.access_token, { algorithms: ['HS256'] });
  assert.equal(inserted.sql.includes('INSERT INTO auth_schema.sessions'), true);
  assert.equal(claims.sub, user.id);
  assert.match(claims.sid, /^[0-9a-f-]{36}$/i);
  assert.equal(claims.token_use, 'access');
  assert.equal(tokens.expires_in, 1800);
});

test('refresh rotates the stored refresh id and issues a new pair', async () => {
  const sessionId = '8ef8d1f1-a84e-4ef1-9ddf-8f0bdb7d0ddd';
  const oldJti = '618bc293-4f5d-4890-a250-2c223bfe4294';
  const jwt = new JwtService({ secret: accessSecret, signOptions: { algorithm: 'HS256' } });
  const refreshToken = await jwt.signAsync(
    { sub: user.id, sid: sessionId, jti: oldJti, token_use: 'refresh' },
    { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d', algorithm: 'HS256' },
  );
  const calls = [];
  const { service } = serviceWith(async (sql, values) => {
    calls.push({ sql, values });
    if (sql.includes('FROM auth_schema.users')) return { rowCount: 1, rows: [user] };
    if (sql.includes('UPDATE auth_schema.sessions')) return { rowCount: 1, rows: [{ id: sessionId }] };
    throw new Error('Unexpected database query');
  });

  const pair = await service.refresh(refreshToken);
  assert.equal(calls[1].values[0], sessionId);
  assert.equal(calls[1].values[3], oldJti);
  assert.notEqual(calls[1].values[2], oldJti);
  assert.equal(pair.user.id, user.id);
  const rotatedClaims = await jwt.verifyAsync(pair.refresh_token, { secret: process.env.JWT_REFRESH_SECRET });
  assert.equal(rotatedClaims.sid, sessionId);
  assert.notEqual(rotatedClaims.jti, oldJti);
});

test('a revoked refresh token is rejected and logout revokes the active session', async () => {
  const sessionId = '8ef8d1f1-a84e-4ef1-9ddf-8f0bdb7d0ddd';
  const oldJti = '618bc293-4f5d-4890-a250-2c223bfe4294';
  const jwt = new JwtService({ secret: accessSecret, signOptions: { algorithm: 'HS256' } });
  const refreshToken = await jwt.signAsync(
    { sub: user.id, sid: sessionId, jti: oldJti, token_use: 'refresh' },
    { secret: process.env.JWT_REFRESH_SECRET, expiresIn: '7d', algorithm: 'HS256' },
  );
  let logoutQuery;
  const { service } = serviceWith(async (sql) => {
    if (sql.includes('FROM auth_schema.users')) return { rowCount: 1, rows: [user] };
    if (sql.includes('UPDATE auth_schema.sessions')) {
      if (sql.includes('refresh_jti=$3')) return { rowCount: 0, rows: [] };
      logoutQuery = sql;
      return { rowCount: 1, rows: [] };
    }
    throw new Error('Unexpected database query');
  });

  await assert.rejects(service.refresh(refreshToken), (error) => error instanceof UnauthorizedException);
  const result = await service.logout({ id: user.id, sessionId });
  assert.equal(result.revoked, true);
  assert.match(logoutQuery, /revoked_at=COALESCE\(revoked_at,now\(\)\)/);
});

test('session validation rejects a stale role or an inactive/missing session', async () => {
  let activeSession = true;
  const { service } = serviceWith(async () => ({
    rowCount: activeSession ? 1 : 0,
    rows: activeSession ? [{ role: 'MHS', unit_id: null }] : [],
  }));
  assert.equal(await service.validateSession('8ef8d1f1-a84e-4ef1-9ddf-8f0bdb7d0ddd', user.id, 'MHS', null), true);
  assert.equal(await service.validateSession('8ef8d1f1-a84e-4ef1-9ddf-8f0bdb7d0ddd', user.id, 'ADM', null), false);
  activeSession = false;
  assert.equal(await service.validateSession('8ef8d1f1-a84e-4ef1-9ddf-8f0bdb7d0ddd', user.id, 'MHS', null), false);
});
