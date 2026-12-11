import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, Bell, Building2, Check, CheckCircle2, ChevronDown, ClipboardList,
  FileText, Home, LogOut, MapPin, Menu, PackageSearch, Plus, Search, ShieldCheck,
  UserRound, Users, X
} from 'lucide-react'
import api, { getErrorMessage, getProfile, loginUser, logoutUser, registerUser } from './api'

const roleLabel = { MHS: 'Mahasiswa', DSN: 'Dosen', PTG: 'Petugas', ADM: 'Administrator' }
const roleNavigation = {
  MHS: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Lost & Found', PackageSearch], ['Direktori', MapPin], ['Notifikasi', Bell], ['Profil', UserRound]],
  DSN: [['Ringkasan', Home], ['Direktori', MapPin], ['Profil', UserRound]],
  PTG: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Direktori', MapPin], ['Notifikasi', Bell], ['Profil', UserRound]],
  ADM: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Lost & Found', PackageSearch], ['Direktori', MapPin], ['Notifikasi', Bell], ['Pengguna', Users], ['Profil', UserRound]],
}
const ticketStates = ['Diterima', 'Ditolak', 'Data Tambahan', 'Diverifikasi', 'Ditugaskan', 'Diproses', 'Selesai']
const ticketTransitions = { Diterima: ['Ditolak', 'Data Tambahan', 'Diverifikasi'], 'Data Tambahan': ['Diterima'], Ditugaskan: ['Diproses'], Diproses: ['Selesai'] }
const dateLabel = (value) => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const shortDate = (value) => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value)) : '—'
const fileFrom = (event) => event.target.files?.[0]

function Brand() {
  return <div className="brand"><div className="brand-mark"><span>I</span><i /></div><div className="brand-copy"><b>ITENAS <em>ONE</em></b><small>Campus Service Platform</small></div></div>
}

function Field({ label, children, required = false }) {
  return <label className="field"><span>{label}{required && <b className="required"> *</b>}</span>{children}</label>
}

function Notice({ kind = 'info', children }) {
  return <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>
}

function Login({ onLogin, onRegister, loading, error }) {
  const [registering, setRegistering] = useState(false)
  const [form, setForm] = useState({ nim_nip: '', nama: '', email: '', password: '' })
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))
  const submit = (event) => {
    event.preventDefault()
    registering ? onRegister(form) : onLogin(form.nim_nip, form.password)
  }
  return <main className="auth-screen">
    <section className="auth-brand-panel"><Brand /><div className="auth-promo"><span>ONE CAMPUS, CONNECTED SERVICES</span><h1>Layanan kampus<br /><em>dalam satu tempat.</em></h1><p>Sampaikan pengaduan, temukan informasi kampus, dan ikuti perkembangan layanan melalui satu akun.</p><ul><li><Check size={16} /> Pengaduan fasilitas</li><li><Check size={16} /> Barang hilang dan temuan</li><li><Check size={16} /> Direktori layanan kampus</li></ul></div><small className="auth-copyright">Institut Teknologi Nasional Bandung</small></section>
    <section className="auth-form-panel"><div className="auth-form"><div className="mobile-brand"><Brand /></div><p className="eyebrow">{registering ? 'BUAT AKUN MAHASISWA' : 'SELAMAT DATANG'}</p><h2>{registering ? 'Daftar ITENAS ONE' : 'Masuk ke ITENAS ONE'}</h2><p className="subtle">{registering ? 'Registrasi mandiri membuat akun dengan peran mahasiswa.' : 'Gunakan NIM/NIP dan kata sandi akun Anda.'}</p>
      <form onSubmit={submit}>
        {registering && <><Field label="Nama lengkap" required><input required maxLength="160" value={form.nama} onChange={update('nama')} autoComplete="name" /></Field><Field label="Email" required><input required type="email" maxLength="254" value={form.email} onChange={update('email')} autoComplete="email" /></Field></>}
        <Field label="NIM / NIP" required><input required maxLength="30" value={form.nim_nip} onChange={update('nim_nip')} autoComplete="username" /></Field>
        <Field label="Kata sandi" required><input required type="password" minLength={registering ? 12 : 1} maxLength="128" value={form.password} onChange={update('password')} autoComplete={registering ? 'new-password' : 'current-password'} /></Field>
        {error && <Notice kind="error">{error}</Notice>}
        <button className="primary-btn full-width" type="submit" disabled={loading}>{loading ? 'Memproses…' : registering ? 'Buat akun' : 'Masuk'}</button>
      </form>
      <p className="auth-switch">{registering ? 'Sudah memiliki akun?' : 'Belum memiliki akun mahasiswa?'} <button type="button" onClick={() => { setRegistering(!registering); setForm({ nim_nip: '', nama: '', email: '', password: '' }) }}>{registering ? 'Masuk' : 'Daftar'}</button></p>
    </div></section>
  </main>
}

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [busy, setBusy] = useState(false)
  const [page, setPage] = useState('Ringkasan')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [complaints, setComplaints] = useState([])
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [claims, setClaims] = useState([])
  const [units, setUnits] = useState([])
  const [facilities, setFacilities] = useState([])
  const [notifications, setNotifications] = useState([])
  const [users, setUsers] = useState([])
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [ticketHistory, setTicketHistory] = useState([])
  const [tracking, setTracking] = useState(null)
  const [trackCode, setTrackCode] = useState('')
  const [claimItem, setClaimItem] = useState(null)
  const [complaintPhoto, setComplaintPhoto] = useState(null)
  const [itemPhoto, setItemPhoto] = useState(null)
  const [claimPhoto, setClaimPhoto] = useState(null)

  const role = user?.role || ''
  const navigation = roleNavigation[role] || []
  const canUseComplaints = ['MHS', 'PTG', 'ADM'].includes(role)
  const canUseLostFound = ['MHS', 'ADM'].includes(role)
  const visibleComplaints = useMemo(() => complaints.filter((row) => `${row.ticket_no || ''} ${row.judul || ''} ${row.status || ''}`.toLowerCase().includes(search.toLowerCase())), [complaints, search])
  const visibleItems = useMemo(() => items.filter((row) => `${row.item_no || ''} ${row.nama_barang || ''} ${row.kategori || ''} ${row.lokasi || ''}`.toLowerCase().includes(search.toLowerCase())), [items, search])

  useEffect(() => {
    const restore = async () => {
      if (!sessionStorage.getItem('itenas_access_token')) { setAuthLoading(false); return }
      try { setUser(await getProfile()) } catch { sessionStorage.removeItem('itenas_access_token'); sessionStorage.removeItem('itenas_refresh_token') }
      finally { setAuthLoading(false) }
    }
    const expired = () => { setUser(null); setPage('Ringkasan'); setAuthError('Sesi berakhir. Silakan masuk kembali.') }
    window.addEventListener('itenas-auth-expired', expired)
    restore()
    return () => window.removeEventListener('itenas-auth-expired', expired)
  }, [])

  const loadPage = useCallback(async (target = page, currentUser = user) => {
    if (!currentUser) return
    setLoading(true); setError(''); setNotice('')
    try {
      if (target === 'Ringkasan') {
        const jobs = []
        if (['MHS', 'ADM', 'PTG'].includes(currentUser.role)) jobs.push(api.get(currentUser.role === 'MHS' ? '/complaints/mine' : '/complaints').then(({ data }) => setComplaints(Array.isArray(data) ? data : data.items || [])))
        if (['MHS', 'ADM'].includes(currentUser.role)) jobs.push(api.get('/lost-found/items', { params: { limit: 6 } }).then(({ data }) => setItems(Array.isArray(data) ? data : [])))
        if (['MHS', 'ADM', 'PTG'].includes(currentUser.role)) jobs.push(api.get('/notifications', { params: { limit: 5 } }).then(({ data }) => setNotifications(Array.isArray(data) ? data : data.items || [])))
        await Promise.all(jobs)
      } else if (target === 'Pengaduan') {
        if (!canUseComplaints) throw new Error('Akses modul pengaduan belum ditetapkan untuk role Anda.')
        const path = currentUser.role === 'MHS' ? '/complaints/mine' : '/complaints'
        const requests = [api.get(path), api.get('/complaints/categories')]
        if (currentUser.role === 'ADM') requests.push(api.get('/directory/units', { params: { limit: 100 } }))
        const [{ data }, categoryResponse, unitResponse] = await Promise.all(requests)
        setComplaints(Array.isArray(data) ? data : data.items || []); setCategories(categoryResponse.data || [])
        if (unitResponse) setUnits(unitResponse.data || [])
      } else if (target === 'Buat Pengaduan') {
        const { data } = await api.get('/complaints/categories'); setCategories(data || [])
      } else if (target === 'Lost & Found') {
        if (!['MHS', 'ADM'].includes(currentUser.role)) throw new Error('Akses modul Lost & Found belum ditetapkan untuk role Anda.')
        const [{ data }, claimResponse] = await Promise.all([
          api.get('/lost-found/items', { params: { limit: 100 } }),
          currentUser.role === 'ADM' ? api.get('/lost-found/claims', { params: { limit: 100 } }) : api.get('/lost-found/claims/mine'),
        ])
        setItems(Array.isArray(data) ? data : []); setClaims(claimResponse.data || [])
      } else if (target === 'Direktori') {
        const [{ data: facilityRows }, { data: unitRows }] = await Promise.all([api.get('/directory/facilities', { params: { limit: 100 } }), api.get('/directory/units', { params: { limit: 100 } })])
        setFacilities(Array.isArray(facilityRows) ? facilityRows : []); setUnits(Array.isArray(unitRows) ? unitRows : [])
      } else if (target === 'Notifikasi') {
        const { data } = await api.get('/notifications', { params: { limit: 100 } }); setNotifications(Array.isArray(data) ? data : data.items || [])
      } else if (target === 'Pengguna') {
        if (currentUser.role !== 'ADM') throw new Error('Hanya administrator dapat mengelola pengguna.')
        const { data } = await api.get('/auth/admin/users', { params: { limit: 100 } }); setUsers(data.items || [])
      } else if (target === 'Profil') {
        setUser(await getProfile())
      }
    } catch (requestError) { setError(getErrorMessage(requestError)) }
    finally { setLoading(false) }
  }, [page, user, canUseComplaints])

  useEffect(() => { if (user) loadPage(page, user) }, [user?.id, page])

  const openPage = (next) => { setPage(next); setMobileMenu(false); setSelectedTicket(null); setClaimItem(null); setSearch('') }
  const signIn = async (nim, password) => {
    setBusy(true); setAuthError('')
    try { const profile = await loginUser(nim, password); setUser(profile); setPage('Ringkasan') }
    catch (requestError) { setAuthError(getErrorMessage(requestError)) }
    finally { setBusy(false) }
  }
  const signUp = async (payload) => {
    setBusy(true); setAuthError('')
    try { const profile = await registerUser(payload); setUser(profile); setPage('Ringkasan') }
    catch (requestError) { setAuthError(getErrorMessage(requestError)) }
    finally { setBusy(false) }
  }
  const signOut = async () => {
    setBusy(true)
    try { await logoutUser() } catch { /* local credentials are still cleared */ }
    setUser(null); setPage('Ringkasan'); setBusy(false)
  }
  const runAction = async (action, successMessage, after = () => loadPage(page, user)) => {
    setBusy(true); setError(''); setNotice('')
    try { await action(); await after(); setNotice(successMessage) }
    catch (requestError) { setError(getErrorMessage(requestError)) }
    finally { setBusy(false) }
  }

  const openTicket = async (ticket) => {
    setBusy(true); setError('')
    try {
      const [{ data }, { data: history }] = await Promise.all([api.get(`/complaints/${ticket.id}`), api.get(`/complaints/${ticket.id}/history`)]); setSelectedTicket(data); setTicketHistory(history)
    } catch (requestError) { setError(getErrorMessage(requestError)) }
    finally { setBusy(false) }
  }
  const submitComplaint = async (event) => {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    setBusy(true); setError(''); setNotice('')
    try {
      const { data } = await api.post('/complaints', { category_id: Number(form.get('category_id')), gedung: form.get('gedung'), ruangan: form.get('ruangan') || null, judul: form.get('judul'), deskripsi: form.get('deskripsi'), prioritas: form.get('prioritas') })
      let attachmentWarning = ''
      if (complaintPhoto) {
        try {
          const upload = new FormData(); upload.append('file', complaintPhoto)
          await api.post(`/complaints/${data.id}/attachments`, upload, { headers: { 'Content-Type': 'multipart/form-data' } })
        } catch (uploadError) {
          attachmentWarning = ` Lampiran belum tersimpan: ${getErrorMessage(uploadError)}`
        }
      }
      setComplaintPhoto(null); setPage('Pengaduan'); await loadPage('Pengaduan', user); setNotice(`Pengaduan tersimpan. Nomor tiket ${data.ticket_no}; simpan kode pelacakan: ${data.tracking_code}.${attachmentWarning}`)
    } catch (requestError) { setError(getErrorMessage(requestError)) }
    finally { setBusy(false) }
  }
  const trackTicket = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setTracking(null)
    try { const { data } = await api.get(`/complaints/track/${encodeURIComponent(trackCode.trim())}`); setTracking(data) }
    catch (requestError) { setError(getErrorMessage(requestError)) }
    finally { setBusy(false) }
  }
  const submitItem = async (event) => {
    event.preventDefault(); const formElement = event.currentTarget; const body = new FormData(formElement)
    if (itemPhoto) body.append('foto', itemPhoto)
    await runAction(() => api.post('/lost-found/items', body, { headers: { 'Content-Type': 'multipart/form-data' } }), 'Laporan barang berhasil dikirim.')
    setItemPhoto(null); formElement.reset()
  }
  const submitClaim = async (event) => {
    event.preventDefault(); const body = new FormData(event.currentTarget); if (claimPhoto) body.append('bukti', claimPhoto)
    await runAction(() => api.post(`/lost-found/items/${claimItem.id}/claims`, body, { headers: { 'Content-Type': 'multipart/form-data' } }), 'Klaim berhasil diajukan.')
    setClaimItem(null); setClaimPhoto(null)
  }
  const addFacility = async (event) => {
    event.preventDefault(); const formElement = event.currentTarget; const body = Object.fromEntries(new FormData(formElement)); body.unit_id = String(body.unit_id)
    await runAction(() => api.post('/directory/facilities', body), 'Fasilitas berhasil ditambahkan.', async () => { formElement.reset(); await loadPage('Direktori', user) })
  }

  if (authLoading) return <div className="boot-screen"><Brand /><p>Memeriksa sesi…</p></div>
  if (!user) return <Login onLogin={signIn} onRegister={signUp} loading={busy} error={authError} />

  const pageTitle = page === 'Ringkasan' ? 'Ringkasan' : page
  const unread = notifications.filter((entry) => !entry.is_read).length
  const filteredFacilities = facilities.filter((row) => `${row.nama} ${row.jenis} ${row.gedung} ${row.unit_nama || ''}`.toLowerCase().includes(search.toLowerCase()))

  return <div className="workspace">
    {mobileMenu && <button className="nav-scrim" aria-label="Tutup navigasi" onClick={() => setMobileMenu(false)} />}
    <aside className={`side-nav ${mobileMenu ? 'open' : ''}`}><div className="side-brand"><Brand /><button className="mobile-close" onClick={() => setMobileMenu(false)} aria-label="Tutup"><X size={18} /></button></div><p className="nav-caption">LAYANAN KAMPUS</p><nav>{navigation.map(([label, Icon]) => <button key={label} className={`nav-item ${page === label ? 'active' : ''}`} onClick={() => openPage(label)}><Icon size={18} /><span>{label}</span>{label === 'Notifikasi' && unread > 0 && <b className="nav-badge">{unread}</b>}</button>)}</nav><div className="side-bottom"><div className="side-safety"><ShieldCheck size={19} /><span><b>Akses terlindungi</b><small>Hak akses mengikuti peran akun.</small></span></div><small>ITENAS ONE · Prototype</small></div></aside>
    <main className="main-view"><header className="app-header"><div className="header-left"><button className="mobile-menu" onClick={() => setMobileMenu(true)} aria-label="Buka navigasi"><Menu size={20} /></button><span>Workspace</span><b>/</b><strong>{pageTitle}</strong></div><div className="header-user"><div className="user-avatar">{(user.nama || 'U').slice(0, 1).toUpperCase()}</div><span><b>{user.nama}</b><small>{roleLabel[role] || role}</small></span><button className="logout-button" disabled={busy} onClick={signOut} title="Keluar"><LogOut size={17} /></button></div></header>
      <section className="page-area">
        {error && <Notice kind="error">{error}</Notice>}{notice && <Notice kind="success">{notice}</Notice>}{loading && <Notice>Memuat data dari layanan…</Notice>}
        {page === 'Ringkasan' && <>
          <div className="welcome-block"><div><p className="eyebrow">PORTAL LAYANAN NONAKADEMIK</p><h1>Selamat datang, {user.nama?.split(' ')[0]}.</h1><p className="subtle">Akses layanan kampus dan pantau informasi sesuai peran akun Anda.</p></div>{role === 'MHS' && <button className="primary-btn" onClick={() => openPage('Pengaduan') }><Plus size={17} /> Buat pengaduan</button>}</div>
          <div className="stat-grid"><article className="stat"><span>Pengaduan</span><b>{complaints.length}</b><small>{role === 'MHS' ? 'Laporan Anda' : 'Dalam antrean layanan'}</small></article><article className="stat"><span>Barang terdaftar</span><b>{items.length}</b><small>Informasi Lost & Found</small></article><article className="stat"><span>Belum dibaca</span><b>{unread}</b><small>Notifikasi layanan</small></article></div>
          <section className="panel"><div className="panel-title"><div><h2>Pengaduan terbaru</h2><p>Data langsung dari layanan pengaduan.</p></div><button className="text-button" onClick={() => openPage('Pengaduan')}>Buka pengaduan</button></div><ComplaintTable rows={complaints.slice(0, 5)} onSelect={openTicket} empty="Belum ada pengaduan." /></section>
          {role === 'MHS' && <div className="quick-actions"><button onClick={() => openPage('Lost & Found')}><PackageSearch /> <span><b>Lost & Found</b><small>Cari barang atau buat laporan</small></span></button><button onClick={() => openPage('Direktori')}><MapPin /> <span><b>Direktori kampus</b><small>Fasilitas dan unit layanan</small></span></button></div>}
        </>}

        {page === 'Pengaduan' && !selectedTicket && <>
          <PageHeading title={role === 'MHS' ? 'Pengaduan saya' : 'Pengelolaan pengaduan'} description="Lihat status, detail, dan riwayat laporan." action={role === 'MHS' && <button className="primary-btn" onClick={() => openPage('Buat Pengaduan')}><Plus size={16} /> Buat pengaduan</button>} />
          {role === 'MHS' && <form className="tracking-form" onSubmit={trackTicket}><input aria-label="Kode pelacakan" value={trackCode} onChange={(event) => setTrackCode(event.target.value)} placeholder="Masukkan kode pelacakan tiket" required /><button className="secondary-btn" disabled={busy}>Lacak tiket</button></form>}
          {tracking && <section className="panel tracking-result"><b>{tracking.ticket_no} · {tracking.status}</b><span>Dibuat {dateLabel(tracking.created_at)}</span><ol>{tracking.history?.map((entry, index) => <li key={`${entry.status}-${index}`}>{entry.status} <small>{dateLabel(entry.occurred_at)}</small></li>)}</ol></section>}
          {role === 'ADM' && <CategoryManagement categories={categories} units={units} busy={busy} create={(body) => runAction(() => api.post('/complaints/categories', body), 'Kategori pengaduan dibuat.', () => loadPage('Pengaduan', user))} remove={(id) => runAction(() => api.delete(`/complaints/categories/${id}`), 'Kategori dihapus.', () => loadPage('Pengaduan', user))} />}
          <section className="panel"><div className="panel-title"><div><h2>{role === 'MHS' ? 'Laporan Anda' : 'Antrean laporan'}</h2><p>{complaints.length} laporan dimuat</p></div><SearchInput value={search} onChange={setSearch} placeholder="Cari tiket…" /></div><ComplaintTable rows={visibleComplaints} onSelect={openTicket} empty="Belum ada data laporan." /></section>
        </>}

        {page === 'Buat Pengaduan' && <><PageHeading title="Buat pengaduan" description="Lengkapi informasi kejadian. Data dikirim ke layanan pengaduan." /><form className="panel data-form" onSubmit={submitComplaint}><Field label="Kategori" required><select name="category_id" required defaultValue=""><option value="" disabled>Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.nama}</option>)}</select></Field><Field label="Judul laporan" required><input name="judul" required maxLength="200" /></Field><div className="field-row"><Field label="Gedung" required><input name="gedung" required maxLength="120" /></Field><Field label="Ruangan"><input name="ruangan" maxLength="120" /></Field></div><Field label="Prioritas" required><select name="prioritas" defaultValue="Normal"><option>Rendah</option><option>Normal</option><option>Tinggi</option><option>Darurat</option></select></Field><Field label="Deskripsi" required><textarea name="deskripsi" required minLength="1" maxLength="10000" rows="5" /></Field><Field label="Foto pendukung (JPEG/PNG, maks. 5 MB)"><input type="file" accept="image/jpeg,image/png" onChange={(event) => setComplaintPhoto(fileFrom(event))} /></Field><div className="form-buttons"><button type="button" className="secondary-btn" onClick={() => openPage('Pengaduan')}>Batal</button><button className="primary-btn" disabled={busy || categories.length === 0}>{busy ? 'Mengirim…' : 'Kirim pengaduan'}</button></div></form></>}

        {page === 'Pengaduan' && selectedTicket && <><button className="back-button" onClick={() => setSelectedTicket(null)}><ArrowLeft size={16} /> Kembali ke daftar</button><PageHeading title={selectedTicket.ticket_no} description={selectedTicket.judul} /><section className="panel detail-panel"><dl><dt>Status</dt><dd><Status value={selectedTicket.status} /></dd><dt>Lokasi</dt><dd>{selectedTicket.gedung}{selectedTicket.ruangan ? ` · ${selectedTicket.ruangan}` : ''}</dd><dt>Kategori</dt><dd>{categories.find((row) => row.id === selectedTicket.category_id)?.nama || selectedTicket.category_id}</dd><dt>Prioritas</dt><dd>{selectedTicket.prioritas}</dd><dt>Dibuat</dt><dd>{dateLabel(selectedTicket.created_at)}</dd><dt>Deskripsi</dt><dd>{selectedTicket.deskripsi}</dd></dl><h3>Riwayat status</h3><ol className="history-list">{ticketHistory.map((event) => <li key={event.id}><b>{event.status_baru}</b><small>{dateLabel(event.created_at)}{event.catatan ? ` · ${event.catatan}` : ''}</small></li>)}</ol></section>
          {role === 'MHS' && selectedTicket.status === 'Data Tambahan' && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); runAction(() => api.patch(`/complaints/${selectedTicket.id}/additional-data`, { deskripsi: form.get('deskripsi') }), 'Informasi tambahan terkirim.', async () => openTicket(selectedTicket)) }}><input name="deskripsi" required maxLength="10000" placeholder="Lengkapi informasi yang diminta petugas" /><button className="primary-btn" disabled={busy}>Kirim informasi</button></form>}
          {role === 'ADM' && selectedTicket.status === 'Diverifikasi' && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); runAction(() => api.patch(`/complaints/${selectedTicket.id}/assignment`, { assigned_unit_id: form.get('assigned_unit_id'), assigned_officer_id: form.get('assigned_officer_id') || null }), 'Pengaduan berhasil ditugaskan.', async () => openTicket(selectedTicket)) }}><select name="assigned_unit_id" required defaultValue=""><option value="" disabled>Pilih unit penanganan</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nama}</option>)}</select><input name="assigned_officer_id" placeholder="UUID petugas (opsional)" /><button className="primary-btn" disabled={busy || units.length === 0}>Tugaskan</button></form>}
          {['PTG', 'ADM'].includes(role) && (ticketTransitions[selectedTicket.status] || []).length > 0 && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); runAction(() => api.patch(`/complaints/${selectedTicket.id}/status`, { status: form.get('status'), catatan: form.get('catatan') || null }), 'Status pengaduan diperbarui.', async () => openTicket(selectedTicket)) }}><select name="status" defaultValue="">{(ticketTransitions[selectedTicket.status] || []).map((state) => <option key={state}>{state}</option>)}</select><input name="catatan" placeholder="Catatan tindak lanjut (opsional)" /><button className="primary-btn" disabled={busy}>Simpan status</button></form>}</>}

        {page === 'Lost & Found' && <><PageHeading title="Lost & Found" description="Cari laporan barang hilang dan temuan di lingkungan kampus." />{role === 'MHS' && <form className="panel data-form compact" onSubmit={submitItem}><h2>Buat laporan barang</h2><div className="field-row"><Field label="Jenis laporan" required><select name="type"><option value="HILANG">Barang hilang</option><option value="TEMUAN">Barang ditemukan</option></select></Field><Field label="Kategori" required><input name="kategori" required maxLength="120" /></Field></div><div className="field-row"><Field label="Nama barang" required><input name="nama_barang" required maxLength="200" /></Field><Field label="Tanggal kejadian" required><input name="tanggal_kejadian" type="date" required /></Field></div><Field label="Lokasi" required><input name="lokasi" required maxLength="240" /></Field><Field label="Deskripsi" required><textarea name="deskripsi" required maxLength="10000" rows="3" /></Field><Field label="Foto (JPEG/PNG, maks. 5 MB)"><input type="file" accept="image/jpeg,image/png" onChange={(event) => setItemPhoto(fileFrom(event))} /></Field><button className="primary-btn" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim laporan'}</button></form>}<section className="panel"><div className="panel-title"><div><h2>Daftar barang</h2><p>Hasil dari database kampus.</p></div><SearchInput value={search} onChange={setSearch} placeholder="Cari nama/kategori/lokasi" /></div><ItemGrid rows={visibleItems} canClaim={role === 'MHS'} canManage={role === 'ADM'} busy={busy} onClaim={setClaimItem} onClose={(id) => runAction(() => api.patch(`/lost-found/items/${id}/status`, { status: 'Ditutup' }), 'Laporan barang ditutup.')} /></section>
          {role === 'ADM' && <section className="panel"><div className="panel-title"><div><h2>Antrean klaim</h2><p>Verifikasi klaim dan catat serah terima langsung di service.</p></div></div><ClaimList claims={claims} busy={busy} decide={(id, decision) => runAction(() => api.patch(`/lost-found/claims/${id}/decision`, { decision }), 'Keputusan klaim tersimpan.')} handover={(id) => runAction(() => api.post(`/lost-found/claims/${id}/handover`), 'Serah terima tercatat.')} /></section>}
        </>}

        {page === 'Direktori' && <><PageHeading title="Direktori kampus" description="Informasi fasilitas, unit layanan, dan panduan kampus." /><section className="panel"><div className="panel-title"><div><h2>Fasilitas dan layanan</h2><p>{facilities.length} entri tersedia</p></div><SearchInput value={search} onChange={setSearch} placeholder="Cari fasilitas…" /></div>{role === 'ADM' && <FacilityForm units={units} onSubmit={addFacility} busy={busy} />}<div className="facility-grid">{filteredFacilities.map((facility) => <FacilityCard key={facility.id} facility={facility} />)}{!loading && filteredFacilities.length === 0 && <Empty text="Belum ada fasilitas yang cocok." />}</div></section><section className="panel"><div className="panel-title"><div><h2>Unit layanan</h2><p>Kontak resmi unit kampus.</p></div></div>{role === 'ADM' && <UnitForm busy={busy} onSubmit={(body) => runAction(() => api.post('/directory/units', body), 'Unit layanan dibuat.', () => loadPage('Direktori', user))} />}<div className="unit-grid">{units.map((unit) => <article className="unit-card" key={unit.id}><Building2 size={19} /><div><b>{unit.nama}</b><small>{unit.pic_nama || 'Unit layanan'}</small>{unit.kontak_email && <a href={`mailto:${unit.kontak_email}`}>{unit.kontak_email}</a>}{unit.kontak_telp && <a href={`tel:${unit.kontak_telp}`}>{unit.kontak_telp}</a>}</div></article>)}{!loading && units.length === 0 && <Empty text="Belum ada unit layanan." />}</div></section></>}

        {page === 'Notifikasi' && <><PageHeading title="Notifikasi" description="Pemberitahuan terkait laporan dan layanan Anda." /><section className="panel notification-list">{notifications.map((entry) => <article key={entry.id} className={`notification-row ${entry.is_read ? '' : 'unread'}`}><div className="notification-icon"><Bell size={17} /></div><div><b>{entry.judul}</b><p>{entry.pesan}</p><small>{dateLabel(entry.created_at)}</small></div>{!entry.is_read && <button className="secondary-btn" disabled={busy} onClick={() => runAction(() => api.patch(`/notifications/${entry.id}/read`), 'Notifikasi ditandai dibaca.')}>Tandai dibaca</button>}</article>)}{!loading && notifications.length === 0 && <Empty text="Belum ada notifikasi." />}</section></>}

        {page === 'Pengguna' && <><PageHeading title="Pengelolaan pengguna" description="Ubah peran dan status akun sesuai kewenangan administrator." /><section className="panel"><UserTable users={users} busy={busy} update={(id, fields) => runAction(() => api.patch(`/auth/admin/users/${id}/${fields.role ? 'role' : 'status'}`, fields), 'Data pengguna diperbarui.')} /></section></>}

        {page === 'Profil' && <><PageHeading title="Profil akun" description="Perbarui informasi profil Anda." /><form className="panel data-form compact" onSubmit={(event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget)); runAction(async () => { const { data } = await api.patch('/auth/profile', body); setUser(data) }, 'Profil berhasil diperbarui.') }}><Field label="NIM / NIP"><input value={user.nim_nip || ''} disabled /></Field><Field label="Nama lengkap" required><input name="nama" defaultValue={user.nama || ''} required maxLength="160" /></Field><Field label="Email" required><input name="email" type="email" defaultValue={user.email || ''} required maxLength="254" /></Field><Field label="Peran"><input value={`${roleLabel[role] || role}${user.unit_id ? ` · Unit ${user.unit_id}` : ''}`} disabled /></Field><button className="primary-btn" disabled={busy}>Simpan profil</button></form></>}
      </section>
    </main>
    {claimItem && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setClaimItem(null) }}><form className="panel claim-modal data-form compact" onSubmit={submitClaim}><button type="button" className="modal-close" onClick={() => setClaimItem(null)} aria-label="Tutup"><X size={18} /></button><h2>Ajukan klaim barang</h2><p>{claimItem.nama_barang} · {claimItem.item_no}</p><Field label="Jelaskan bukti kepemilikan" required><textarea name="deskripsi_bukti" required maxLength="10000" rows="4" /></Field><Field label="Lampiran bukti (JPEG/PNG, maks. 5 MB)"><input type="file" accept="image/jpeg,image/png" onChange={(event) => setClaimPhoto(fileFrom(event))} /></Field><button className="primary-btn" disabled={busy}>Kirim klaim</button></form></div>}
  </div>
}

function PageHeading({ title, description, action }) { return <div className="page-heading"><div><p className="eyebrow">ITENAS ONE</p><h1>{title}</h1><p className="subtle">{description}</p></div>{action}</div> }
function SearchInput({ value, onChange, placeholder }) { return <label className="search-input"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label> }
function Empty({ text }) { return <div className="empty-state">{text}</div> }
function Status({ value }) { const color = value === 'Selesai' || value === 'Diserahkan' ? 'success' : ['Ditolak', 'Ditutup'].includes(value) ? 'danger' : ['Diproses', 'Ditugaskan', 'Diverifikasi'].includes(value) ? 'info' : 'warning'; return <span className={`status ${color}`}>{value}</span> }

function ComplaintTable({ rows, onSelect, empty }) {
  if (!rows.length) return <Empty text={empty} />
  return <div className="responsive-table"><table><thead><tr><th>Nomor tiket</th><th>Judul</th><th>Lokasi</th><th>Tanggal</th><th>Status</th><th /></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.ticket_no}</td><td>{row.judul}</td><td>{row.gedung}{row.ruangan ? ` · ${row.ruangan}` : ''}</td><td>{shortDate(row.created_at)}</td><td><Status value={row.status} /></td><td><button className="text-button" onClick={() => onSelect(row)}>Detail</button></td></tr>)}</tbody></table></div>
}

function ItemGrid({ rows, canClaim, canManage, busy, onClaim, onClose }) {
  if (!rows.length) return <Empty text="Belum ada laporan barang." />
  return <div className="item-grid">{rows.map((item) => <article className="item-card" key={item.id}><div className="item-card-head"><PackageSearch size={20} /><Status value={item.status} /></div><p className="eyebrow">{item.type === 'HILANG' ? 'BARANG HILANG' : 'BARANG TEMUAN'}</p><h3>{item.nama_barang}</h3><p>{item.deskripsi}</p><small>{item.kategori} · {item.lokasi} · {shortDate(item.tanggal_kejadian)}</small><div className="item-card-foot"><span>{item.item_no}</span>{canClaim && item.status === 'Dicocokkan' && <button className="secondary-btn" onClick={() => onClaim(item)}>Ajukan klaim</button>}{canManage && item.status === 'Diserahkan' && <button className="secondary-btn" disabled={busy} onClick={() => onClose(item.id)}>Tutup laporan</button>}</div></article>)}</div>
}

function ClaimList({ claims, busy, decide, handover }) {
  if (!claims.length) return <Empty text="Belum ada klaim." />
  return <div className="claim-list">{claims.map((claim) => <article key={claim.id}><div><b>Klaim {claim.id.slice(0, 8)}</b><p>{claim.deskripsi_bukti}</p><small>Barang {claim.item_id} · pemohon {claim.claimant_id}</small><Status value={claim.status} /></div><div className="claim-actions">{claim.status === 'Diajukan' && <><button className="secondary-btn" disabled={busy} onClick={() => decide(claim.id, 'REJECTED')}>Tolak</button><button className="primary-btn" disabled={busy} onClick={() => decide(claim.id, 'VERIFIED')}>Verifikasi</button></>}{claim.status === 'Diverifikasi' && <button className="primary-btn" disabled={busy} onClick={() => handover(claim.id)}>Catat serah terima</button>}</div></article>)}</div>
}

function CategoryManagement({ categories, units, busy, create, remove }) {
  return <section className="panel category-management"><div className="panel-title"><div><h2>Kategori pengaduan</h2><p>Kelola pilihan kategori yang digunakan formulir MHS.</p></div></div><details><summary>Tambah kategori</summary><form className="field-row" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); create({ nama: form.get('nama'), prioritas_default: form.get('prioritas_default'), unit_default_id: form.get('unit_default_id') || null }) }}><Field label="Nama kategori" required><input name="nama" required maxLength="120" /></Field><Field label="Prioritas default" required><select name="prioritas_default" defaultValue="Normal"><option>Rendah</option><option>Normal</option><option>Tinggi</option><option>Darurat</option></select></Field><Field label="Unit default"><select name="unit_default_id" defaultValue=""><option value="">Belum ditentukan</option>{units.map((unit) => <option value={unit.id} key={unit.id}>{unit.nama}</option>)}</select></Field><button className="primary-btn" disabled={busy}>Simpan kategori</button></form></details><div className="category-list">{categories.map((category) => <div key={category.id}><span><b>{category.nama}</b><small>Prioritas default: {category.prioritas_default}</small></span><button className="secondary-btn" disabled={busy} onClick={() => remove(category.id)}>Hapus</button></div>)}{categories.length === 0 && <Empty text="Belum ada kategori. Tambahkan kategori untuk membuka formulir pengaduan." />}</div></section>
}

function UnitForm({ busy, onSubmit }) {
  return <details className="facility-create"><summary><Plus size={16} /> Tambah unit</summary><form className="data-form compact" onSubmit={(event) => { event.preventDefault(); const fields = Object.fromEntries(new FormData(event.currentTarget)); onSubmit(fields); event.currentTarget.reset() }}><div className="field-row"><Field label="Nama unit" required><input name="nama" required maxLength="160" /></Field><Field label="PIC"><input name="pic_nama" maxLength="160" /></Field></div><div className="field-row"><Field label="Email kontak"><input name="kontak_email" type="email" maxLength="254" /></Field><Field label="Nomor telepon"><input name="kontak_telp" maxLength="40" /></Field></div><button className="primary-btn" disabled={busy}>Simpan unit</button></form></details>
}

function FacilityForm({ units, onSubmit, busy }) {
  if (!units.length) return <Notice>Tambahkan unit layanan terlebih dahulu melalui API direktori sebelum membuat fasilitas.</Notice>
  return <details className="facility-create"><summary><Plus size={16} /> Tambah fasilitas</summary><form className="data-form compact" onSubmit={onSubmit}><div className="field-row"><Field label="Nama" required><input name="nama" required maxLength="180" /></Field><Field label="Jenis" required><input name="jenis" required maxLength="120" /></Field></div><div className="field-row"><Field label="Gedung" required><input name="gedung" required maxLength="120" /></Field><Field label="Lantai"><input name="lantai" maxLength="40" /></Field></div><Field label="Deskripsi lokasi" required><textarea name="deskripsi_lokasi" required maxLength="10000" rows="2" /></Field><div className="field-row"><Field label="Jam operasional"><input name="jam_operasional" maxLength="240" /></Field><Field label="Unit layanan" required><select name="unit_id" required defaultValue=""><option value="" disabled>Pilih unit</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nama}</option>)}</select></Field></div><button className="primary-btn" disabled={busy}>Simpan fasilitas</button></form></details>
}

function FacilityCard({ facility }) {
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')
  const showDetails = async () => {
    if (detail) { setDetail(null); return }
    try { const { data } = await api.get(`/directory/facilities/${facility.id}`); setDetail(data); setError('') }
    catch (requestError) { setError(getErrorMessage(requestError)) }
  }
  return <article className="facility-card"><div className="facility-icon"><Building2 size={20} /></div><div className="facility-info"><span>{facility.jenis}</span><h3>{facility.nama}</h3><p>{facility.gedung}{facility.lantai ? ` · Lantai ${facility.lantai}` : ''}</p><small>{facility.unit_nama}</small><button className="text-button" onClick={showDetails}>{detail ? 'Tutup detail' : 'Detail & panduan'}</button>{error && <small className="inline-error">{error}</small>}{detail && <div className="facility-detail"><p>{detail.deskripsi_lokasi}</p>{detail.jam_operasional && <small>Jam: {detail.jam_operasional}</small>}{detail.guides?.map((guide) => <details key={guide.id}><summary>{guide.judul}</summary><p>{guide.langkah}</p></details>)}</div>}</div></article>
}

function UserTable({ users, busy, update }) {
  if (!users.length) return <Empty text="Tidak ada akun pengguna." />
  return <div className="responsive-table"><table><thead><tr><th>NIM/NIP</th><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{users.map((account) => <tr key={account.id}><td>{account.nim_nip}</td><td>{account.nama}</td><td>{account.email}</td><td><select aria-label={`Peran ${account.nama}`} defaultValue={account.role} onChange={(event) => update(account.id, { role: event.target.value })}>{['MHS', 'DSN', 'PTG', 'ADM'].map((role) => <option key={role}>{role}</option>)}</select></td><td><Status value={account.status} /></td><td><button className="secondary-btn" disabled={busy} onClick={() => update(account.id, { status: account.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}>{account.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>)}</tbody></table></div>
}

export default App
