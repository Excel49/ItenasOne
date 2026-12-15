#!/usr/bin/env node

// Local-only, additive and repeatable demo seeding. This script intentionally
// does not load .env, print credentials, reset records, or delete data.
const baseUrl = (process.env.ITENAS_API_BASE_URL || 'http://127.0.0.1:3000/api/v1').replace(/\/$/, '');
const required = (name, minimum = 1) => {
  const value = process.env[name];
  if (!value || value.trim().length < minimum) throw new Error(`${name} must be set (minimum ${minimum} characters)`);
  return value;
};
const accounts = [
  { role: 'MHS', prefix: 'DEMO_MHS' },
  { role: 'MHS', prefix: 'DEMO_MHS2', strictExisting: true },
  { role: 'DSN', prefix: 'DEMO_DSN' },
  { role: 'PTG', prefix: 'DEMO_PTG' },
];

async function request(path, { token, method = 'GET', body } = {}) {
  const headers = { accept: 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  const raw = response.status === 204 ? '' : await response.text();
  let data;
  try { data = raw ? JSON.parse(raw) : undefined; } catch { data = raw; }
  if (!response.ok) {
    const message = data?.error?.message || data?.message || `HTTP ${response.status}`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function allUsers(adminToken) {
  const result = [];
  for (let offset = 0; ; offset += 100) {
    const page = await request(`/auth/admin/users?limit=100&offset=${offset}`, { token: adminToken });
    result.push(...(page.items || []));
    if ((page.items || []).length < 100) return result;
  }
}

async function addAccount(adminToken, currentUsers, account) {
  const prefix = account.prefix;
  const nim_nip = required(`${prefix}_NIM_NIP`);
  const nama = required(`${prefix}_NAME`);
  const email = required(`${prefix}_EMAIL`).trim().toLowerCase();
  const password = required(`${prefix}_PASSWORD`, 12);
  const findUser = (rows) => {
    const matches = rows.filter((row) => row.nim_nip === nim_nip || row.email.toLowerCase() === email);
    if (matches.length > 1) throw new Error(`${account.role} demo identity matches multiple existing accounts; no changes were made`);
    if (matches.length === 1 && (matches[0].nim_nip !== nim_nip || matches[0].email.toLowerCase() !== email)) {
      throw new Error(`${account.role} demo identity conflicts with an existing NIM/NIP or email; no changes were made`);
    }
    return matches[0];
  };
  let user = findUser(currentUsers);
  let createdNow = false;
  if (!user) {
    try {
      const created = await request('/auth/register', { method: 'POST', body: { nim_nip, nama, email, password } });
      user = created.user;
      if (created.access_token) await request('/auth/logout', { token: created.access_token, method: 'POST' });
      currentUsers.push(user);
      createdNow = true;
      console.log(`${account.role}: account created`);
    } catch (error) {
      if (error.status !== 409) throw error;
      currentUsers = await allUsers(adminToken);
      user = findUser(currentUsers);
      if (!user) throw error;
      console.log(`${account.role}: account already exists`);
    }
  } else {
    console.log(`${account.role}: existing account reused`);
  }
  if (account.strictExisting && !createdNow && (user.role !== account.role || user.status !== 'ACTIVE')) {
    throw new Error(`${prefix} already exists but is not an ACTIVE ${account.role}; no changes were made`);
  }
  if (!account.strictExisting && user.role !== account.role) {
    user = await request(`/auth/admin/users/${user.id}/role`, { token: adminToken, method: 'PATCH', body: { role: account.role } });
    console.log(`${account.role}: role assigned`);
  }
  const login = await request('/auth/login', { method: 'POST', body: { nim_nip, password } });
  if (login.user?.role !== account.role) throw new Error(`Demo ${account.role} account role did not verify`);
  await request('/auth/logout', { token: login.access_token, method: 'POST' });
  if (account.strictExisting) console.log(`${prefix}: ${createdNow ? 'account created' : 'existing account reused'} and login verified`);
  return { user, currentUsers, createdNow };
}

async function seedMhs2Only() {
  const account = accounts.find((row) => row.prefix === 'DEMO_MHS2');
  if (!account) throw new Error('The targeted MHS demo account is not configured');
  const nim_nip = required(`${account.prefix}_NIM_NIP`);
  const nama = required(`${account.prefix}_NAME`);
  const email = required(`${account.prefix}_EMAIL`).trim().toLowerCase();
  const password = required(`${account.prefix}_PASSWORD`, 12);

  let result;
  let createdNow = false;
  try {
    result = await request('/auth/register', { method: 'POST', body: { nim_nip, nama, email, password } });
    createdNow = true;
  } catch (error) {
    if (error.status !== 409) throw error;
    result = await request('/auth/login', { method: 'POST', body: { nim_nip, password } });
  }

  try {
    const user = result.user;
    if (user?.nim_nip !== nim_nip || user?.email?.toLowerCase() !== email
      || user?.role !== 'MHS' || user?.status !== 'ACTIVE') {
      throw new Error('DEMO-MHS-002 identity already exists but does not match the requested active MHS account; no changes were made');
    }
  } finally {
    if (result.access_token) await request('/auth/logout', { token: result.access_token, method: 'POST' }).catch(() => {});
  }

  console.log(`DEMO-MHS-002: ${createdNow ? 'account created' : 'existing account reused'} and login verified`);
  console.log('Targeted MHS seed complete. No other demo accounts or directory records were changed.');
}

async function ensureByName(token, path, name, payload) {
  const rows = await request(path, { token });
  const existing = rows.find((row) => row.nama?.trim().toLowerCase() === name.toLowerCase());
  if (existing) return existing;
  return request(path, { token, method: 'POST', body: payload });
}

async function main() {
  const destination = new URL(baseUrl);
  if (destination.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(destination.hostname)) {
    throw new Error('Demo seed is restricted to a local HTTP Gateway (localhost/127.0.0.1/::1)');
  }
  if (process.argv.includes('--mhs2-only')) {
    await seedMhs2Only();
    return;
  }
  const adminNim = required('BOOTSTRAP_ADMIN_NIM_NIP');
  const adminName = required('BOOTSTRAP_ADMIN_NAME');
  const adminEmail = required('BOOTSTRAP_ADMIN_EMAIL');
  const adminPassword = required('BOOTSTRAP_ADMIN_PASSWORD', 16);
  void adminName;
  void adminEmail;
  const login = await request('/auth/login', { method: 'POST', body: { nim_nip: adminNim, password: adminPassword } });
  if (login.user?.role !== 'ADM') throw new Error('Configured bootstrap account is not an active ADM');
  const token = login.access_token;
  const logoutAdmin = () => request('/auth/logout', { token, method: 'POST' }).catch(() => {});

  try {
  let users = await allUsers(token);
  const admin = users.find((row) => row.nim_nip === adminNim);
  if (!admin || admin.role !== 'ADM') throw new Error('Bootstrap administrator was not found in the ADM user list');

  const unitName = 'DEMO - Unit Layanan Terpadu';
  const facilityName = 'DEMO - Pusat Informasi Kampus';
  const unit = await ensureByName(token, '/directory/units?limit=100', unitName, {
    nama: unitName, pic_nama: 'Petugas Demo', kontak_email: 'unit-demo@example.invalid', kontak_telp: null,
  });

  for (const account of accounts) {
    const result = await addAccount(token, users, account);
    users = result.currentUsers;
    if (account.role === 'PTG') {
      const assigned = await request(`/auth/admin/users/${result.user.id}/unit`, { token, method: 'PATCH', body: { unit_id: unit.id } });
      if (assigned.unit_id !== unit.id) throw new Error('PTG unit association was not persisted');
      console.log('PTG: demo unit association verified by API response');
    }
  }

  const facility = await ensureByName(token, '/directory/facilities?limit=100', facilityName, {
    nama: facilityName, jenis: 'Pusat Informasi', gedung: 'Gedung Demo', lantai: '1',
    deskripsi_lokasi: 'Fasilitas simulasi untuk demonstrasi ITENAS ONE.',
    jam_operasional: 'Hari kerja, 08.00-16.00', unit_id: unit.id,
  });
  const details = await request(`/directory/facilities/${facility.id}`, { token });
  const guideTitle = 'Panduan layanan demo';
  if (!(details.guides || []).some((guide) => guide.judul.toLowerCase() === guideTitle.toLowerCase())) {
    await request(`/directory/facilities/${facility.id}/guides`, {
      token, method: 'POST', body: { judul: guideTitle, langkah: 'Hubungi unit layanan demo atau ajukan pengaduan melalui portal ITENAS ONE.' },
    });
  }

  const categories = [
    { nama: 'DEMO - Fasilitas Kampus', prioritas_default: 'Normal', unit_default_id: unit.id },
    { nama: 'DEMO - Kebersihan Lingkungan', prioritas_default: 'Normal', unit_default_id: unit.id },
  ];
  const knownCategories = await request('/complaints/categories', { token });
  for (const category of categories) {
    if (!(knownCategories || []).some((row) => row.nama.toLowerCase() === category.nama.toLowerCase())) {
      await request('/complaints/categories', { token, method: 'POST', body: category });
    }
  }

  console.log('Demo seed complete: 4 roles, 1 unit, 1 facility, 1 guide, and demo complaint categories ensured. No records were deleted.');
  console.log('Existing users are reused; their passwords are not reset. Use the configured account passwords at login.');
  } finally {
    await logoutAdmin();
  }
}

main().catch((error) => {
  console.error(`Demo seed failed: ${error.message}`);
  process.exitCode = 1;
});
