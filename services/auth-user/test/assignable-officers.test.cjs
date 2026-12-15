const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AuthService } = require('../dist/auth/auth.service');

test('assignable officer lookup is restricted to active PTG accounts in the requested unit', async () => {
  const previousSecret = process.env.JWT_REFRESH_SECRET;
  process.env.JWT_REFRESH_SECRET = 'unit-test-refresh-secret-at-least-32-chars';
  const queries = [];
  const rows = [{ id: 'd0b21d7c-ff86-4754-b2a2-b41b88e5e11d', nama: 'Petugas Demo', nim_nip: 'DEMO-PTG-001' }];
  const database = { query: async (sql, values) => { queries.push({ sql, values }); return { rows, rowCount: rows.length }; } };
  try {
    const auth = new AuthService(database, {});
    const result = await auth.listAssignableOfficers('b99f0818-c27a-46ce-b3d3-c0e876f0aa28');
    assert.deepEqual(result, rows);
    assert.match(queries[0].sql, /r\.name='PTG'/);
    assert.match(queries[0].sql, /u\.status='ACTIVE'/);
    assert.match(queries[0].sql, /u\.unit_id=\$1/);
    assert.deepEqual(queries[0].values, ['b99f0818-c27a-46ce-b3d3-c0e876f0aa28']);
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
    else process.env.JWT_REFRESH_SECRET = previousSecret;
  }
});
