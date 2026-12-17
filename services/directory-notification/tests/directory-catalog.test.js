import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogSchemas } from '../src/validators/directory.js';
process.env.DB_PASSWORD ??= 'test-only-not-used';
process.env.INTERNAL_SERVICE_KEY ??= 'test-only-not-used';
const { directoryService } = await import('../src/services/directory-service.js');
const { catalogRepository } = await import('../src/repositories/catalog-repository.js');
const { directoryRepository } = await import('../src/repositories/directory-repository.js');
const { notificationRepository } = await import('../src/repositories/notification-repository.js');
const { notificationService } = await import('../src/services/notification-service.js');
const { requireAdmin, requireUser } = await import('../src/http/internal-auth.js');

test('catalog resources validate required relationships and constrained types', () => {
  const facultyId = '26e3c0d0-a393-4e97-ae8c-a729ef4d4071';
  assert.equal(catalogSchemas.programs.safeParse({ nama: 'Informatika', jenjang: 'S1', faculty_id: facultyId }).success, true);
  assert.equal(catalogSchemas.programs.safeParse({ nama: 'Informatika', jenjang: 'S1' }).success, false);
  assert.equal(catalogSchemas.laboratories.safeParse({ nama: 'Studio', jenis: 'STUDIO', source_url: 'not-url' }).success, false);
  assert.equal(catalogSchemas.buildings.safeParse({ nama: 'Gedung 2', latitude: 91 }).success, false);
});

test('only ADM can request inactive catalog entries', async () => {
  const original = catalogRepository.list;
  let observed;
  catalogRepository.list = async (_resource, options) => { observed = options; return []; };
  try {
    await directoryService.listCatalog('buildings', { include_inactive: 'true' }, 'MHS');
    assert.equal(observed.includeInactive, false);
    await directoryService.listCatalog('buildings', { include_inactive: 'true' }, 'ADM');
    assert.equal(observed.includeInactive, true);
  } finally { catalogRepository.list = original; }
});

test('invalid relationship filter is rejected before database access', async () => {
  await assert.rejects(directoryService.listCatalog('programs', { faculty_id: 'not-a-uuid' }, 'MHS'), { status: 400, code: 'VALIDATION_ERROR' });
});

test('directory write middleware accepts ADM and rejects MHS/PTG/DSN', () => {
  const session = (role) => ({ get: (name) => ({ 'X-User-Id': '26e3c0d0-a393-4e97-ae8c-a729ef4d4071', 'X-User-Role': role })[name] });
  const invoke = (role) => {
    const req = session(role); let authError; let roleError;
    requireUser(req, {}, (error) => { authError = error; });
    requireAdmin(req, {}, (error) => { roleError = error; });
    return { authError, roleError };
  };
  assert.equal(invoke('ADM').authError, undefined);
  assert.equal(invoke('ADM').roleError, undefined);
  for (const role of ['MHS','DSN','PTG']) {
    const result = invoke(role);
    assert.equal(result.authError, undefined);
    assert.equal(result.roleError?.status, 403);
  }
});

test('notifications are listed and marked read only for each signed-in role recipient', async () => {
  const originalList = notificationRepository.list;
  const originalMarkRead = notificationRepository.markRead;
  const observed = [];
  notificationRepository.list = async (recipientId) => { observed.push(['list', recipientId]); return []; };
  notificationRepository.markRead = async (id, recipientId) => { observed.push(['read', id, recipientId]); return { id, recipient_id: recipientId, is_read: true }; };
  try {
    for (const [role, id] of [['MHS', 'mhs-id'], ['DSN', 'dsn-id'], ['PTG', 'ptg-id'], ['ADM', 'adm-id']]) {
      await notificationService.list({ id, role }, {});
      const row = await notificationService.markRead('notice-id', { id, role });
      assert.equal(row.recipient_id, id);
    }
    assert.deepEqual(observed, [
      ['list', 'mhs-id'], ['read', 'notice-id', 'mhs-id'],
      ['list', 'dsn-id'], ['read', 'notice-id', 'dsn-id'],
      ['list', 'ptg-id'], ['read', 'notice-id', 'ptg-id'],
      ['list', 'adm-id'], ['read', 'notice-id', 'adm-id'],
    ]);
  } finally { notificationRepository.list = originalList; notificationRepository.markRead = originalMarkRead; }
});

test('facility cannot link to a program owned by a different faculty and derives its faculty otherwise', async () => {
  const originalGet = catalogRepository.get;
  const originalCreate = directoryRepository.createFacility;
  const programId = '26e3c0d0-a393-4e97-ae8c-a729ef4d4071';
  const facultyId = '6bf5a5d8-1775-4db8-a6a8-f4f1be9548f2';
  catalogRepository.get = async () => ({ id: programId, faculty_id: facultyId, is_active: true });
  directoryRepository.createFacility = async (body) => body;
  try {
    await assert.rejects(directoryService.createFacility({ study_program_id: programId, faculty_id: 'ecea045f-0d68-4670-986b-0a8b32fc1698' }), { status: 400, code: 'VALIDATION_ERROR' });
    const created = await directoryService.createFacility({ study_program_id: programId });
    assert.equal(created.faculty_id, facultyId);
  } finally { catalogRepository.get = originalGet; directoryRepository.createFacility = originalCreate; }
});
