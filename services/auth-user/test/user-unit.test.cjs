const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BadRequestException, ServiceUnavailableException } = require('@nestjs/common');
const { UsersService } = require('../dist/users/users.service');

const userId = 'a99f0818-c27a-46ce-b3d3-c0e876f0aa27';
const unitId = 'b99f0818-c27a-46ce-b3d3-c0e876f0aa28';

function harness() {
  const queries = [];
  const database = { query: async (sql, values) => { queries.push({ sql, values }); return { rowCount: 1 }; } };
  const auth = { findById: async (id) => ({ id, role: 'PTG', unit_id: unitId }), publicUser: (user) => user };
  return { service: new UsersService(database, auth), queries };
}

test('setting a unit validates it through the internal directory API and revokes sessions', async () => {
  const previous = { key: process.env.INTERNAL_SERVICE_KEY, url: process.env.DIRECTORY_NOTIFICATION_SERVICE_URL, fetch: global.fetch };
  process.env.INTERNAL_SERVICE_KEY = 'unit-test-key';
  process.env.DIRECTORY_NOTIFICATION_SERVICE_URL = 'http://directory-notification:3002/';
  let requested;
  global.fetch = async (url, options) => { requested = { url, options }; return { status: 200, ok: true }; };
  try {
    const { service, queries } = harness();
    const result = await service.setUnit(userId, unitId);
    assert.equal(requested.url, `http://directory-notification:3002/internal/units/${unitId}`);
    assert.equal(requested.options.headers['x-internal-key'], 'unit-test-key');
    assert.equal(result.unit_id, unitId);
    assert.equal(queries.length, 2);
    assert.match(queries[0].sql, /UPDATE auth_schema\.users SET unit_id/);
    assert.match(queries[1].sql, /UPDATE auth_schema\.sessions/);
  } finally {
    global.fetch = previous.fetch;
    if (previous.key === undefined) delete process.env.INTERNAL_SERVICE_KEY; else process.env.INTERNAL_SERVICE_KEY = previous.key;
    if (previous.url === undefined) delete process.env.DIRECTORY_NOTIFICATION_SERVICE_URL; else process.env.DIRECTORY_NOTIFICATION_SERVICE_URL = previous.url;
  }
});

test('unit assignment fails closed without the internal service key', async () => {
  const previousKey = process.env.INTERNAL_SERVICE_KEY;
  delete process.env.INTERNAL_SERVICE_KEY;
  try {
    const { service, queries } = harness();
    await assert.rejects(service.setUnit(userId, unitId), ServiceUnavailableException);
    assert.equal(queries.length, 0);
  } finally {
    if (previousKey !== undefined) process.env.INTERNAL_SERVICE_KEY = previousKey;
  }
});

test('clearing a user unit skips directory lookup and revokes existing sessions', async () => {
  const previousFetch = global.fetch;
  global.fetch = async () => { throw new Error('Directory lookup must not run when clearing'); };
  try {
    const { service, queries } = harness();
    await service.setUnit(userId, null);
    assert.equal(queries[0].values[1], null);
    assert.equal(queries.length, 2);
  } finally { global.fetch = previousFetch; }
});

test('an unknown directory unit is rejected without modifying the user', async () => {
  const previous = { key: process.env.INTERNAL_SERVICE_KEY, fetch: global.fetch };
  process.env.INTERNAL_SERVICE_KEY = 'unit-test-key';
  global.fetch = async () => ({ status: 404, ok: false });
  try {
    const { service, queries } = harness();
    await assert.rejects(service.setUnit(userId, unitId), BadRequestException);
    assert.equal(queries.length, 0);
  } finally {
    global.fetch = previous.fetch;
    if (previous.key === undefined) delete process.env.INTERNAL_SERVICE_KEY; else process.env.INTERNAL_SERVICE_KEY = previous.key;
  }
});
