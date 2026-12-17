import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft, Bell, Building2, Check, CheckCircle2, ChevronDown, ClipboardList,
  FileText, Home, LogOut, MapPin, Menu, PackageSearch, Plus, Search, ShieldCheck,
  UserRound, Users, X
} from 'lucide-react'
import api, { getErrorMessage, getProfile, loginUser, logoutUser, registerUser } from './api'
import { ticketHandoverPayload, ticketValidationPayload } from './lostFoundTicket'

const roleLabel = { MHS: 'Mahasiswa', DSN: 'Dosen', PTG: 'Petugas', ADM: 'Administrator' }
const roleNavigation = {
  MHS: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Lost & Found', PackageSearch], ['Direktori', MapPin], ['Notifikasi', Bell], ['Profil', UserRound]],
  DSN: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Lost & Found', PackageSearch], ['Direktori', MapPin], ['Notifikasi', Bell], ['Profil', UserRound]],
  PTG: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Lost & Found', PackageSearch], ['Direktori', MapPin], ['Notifikasi', Bell], ['Profil', UserRound]],
  ADM: [['Ringkasan', Home], ['Pengaduan', ClipboardList], ['Lost & Found', PackageSearch], ['Direktori', MapPin], ['Notifikasi', Bell], ['Pengguna', Users], ['Profil', UserRound]],
}
const ticketStates = ['Diterima', 'Ditolak', 'Data Tambahan', 'Diverifikasi', 'Ditugaskan', 'Diproses', 'Selesai']
const ticketTransitions = { Diterima: ['Ditolak', 'Data Tambahan', 'Diverifikasi'], 'Data Tambahan': ['Diterima'], Ditugaskan: ['Diproses'], Diproses: ['Selesai'] }
const dateLabel = (value) => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const shortDate = (value) => value ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(new Date(value)) : '—'
const fileFrom = (event) => event.target.files?.[0]

function Brand() {
  return <div className="brand"><div className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 1.5 30.5 16 16 30.5 1.5 16 16 1.5Z" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="16" cy="16" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4"/><path d="m16 10.5 5.2 10h-10.4l5.2-10Z" fill="currentColor"/></svg></div><div className="brand-copy"><b>ITENAS <em>ONE</em></b><small>Campus Service Platform</small></div></div>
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [complaintStatusFilter, setComplaintStatusFilter] = useState('Semua')
  const [complaintCategoryFilter, setComplaintCategoryFilter] = useState('')
  const [complaints, setComplaints] = useState([])
  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [myItemIds, setMyItemIds] = useState([])
  const [claims, setClaims] = useState([])
  const [lostFoundTasks, setLostFoundTasks] = useState({ custody: [], pickups: [] })
  const [lostFoundOfficers, setLostFoundOfficers] = useState([])
  const [validatedPickupTicket, setValidatedPickupTicket] = useState(null)
  const [units, setUnits] = useState([])
  const [facilities, setFacilities] = useState([])
  const [buildings, setBuildings] = useState([])
  const [faculties, setFaculties] = useState([])
  const [programs, setPrograms] = useState([])
  const [laboratories, setLaboratories] = useState([])
  const [directoryFilters, setDirectoryFilters] = useState({ category: '', faculty_id: '', program_id: '', building_id: '' })
  const [notifications, setNotifications] = useState([])
  const [users, setUsers] = useState([])
  const [selectedTicket, setSelectedTicket] = useState(null)
  const [ticketHistory, setTicketHistory] = useState([])
  const [assignableOfficers, setAssignableOfficers] = useState([])
  const [assignmentOfficerId, setAssignmentOfficerId] = useState('')
  const [tracking, setTracking] = useState(null)
  const [trackCode, setTrackCode] = useState('')
  const [claimItem, setClaimItem] = useState(null)
  const [selectedItem, setSelectedItem] = useState(null)
  const [complaintPhoto, setComplaintPhoto] = useState(null)
  const [itemPhoto, setItemPhoto] = useState(null)
  const [claimPhoto, setClaimPhoto] = useState(null)
  const [foundCustodyMode, setFoundCustodyMode] = useState('AT_LOCATION')
  const [reportType, setReportType] = useState('HILANG')
  const [reportItemOpen, setReportItemOpen] = useState(false)

  const role = user?.role || ''
  const navigation = roleNavigation[role] || []
  const isCampusUser = ['MHS', 'DSN'].includes(role)
  const canUseComplaints = ['MHS', 'DSN', 'PTG', 'ADM'].includes(role)
  const canUseLostFound = ['MHS', 'DSN', 'PTG', 'ADM'].includes(role)
  const visibleComplaints = useMemo(() => complaints.filter((row) => `${row.ticket_no || ''} ${row.judul || ''} ${row.status || ''}`.toLowerCase().includes(search.toLowerCase())), [complaints, search])
  const filteredComplaints = useMemo(() => visibleComplaints.filter((row) => (complaintStatusFilter === 'Semua' || row.status === complaintStatusFilter) && (!complaintCategoryFilter || String(row.category_id) === complaintCategoryFilter)), [visibleComplaints, complaintStatusFilter, complaintCategoryFilter])
  const complaintStatusOptions = useMemo(() => ['Semua', ...new Set([...ticketStates, ...complaints.map((row) => row.status).filter(Boolean)])], [complaints])
  const visibleItems = useMemo(() => items.filter((row) => `${row.item_no || ''} ${row.nama_barang || ''} ${row.kategori || ''} ${row.lokasi || ''}`.toLowerCase().includes(search.toLowerCase())), [items, search])
  const activeClaimItemIds = useMemo(() => claims.filter((claim) => ['Diajukan', 'Perlu Informasi', 'Disetujui', 'Siap Diambil'].includes(claim.status)).map((claim) => claim.item_id), [claims])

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
        if (['MHS', 'DSN', 'ADM', 'PTG'].includes(currentUser.role)) jobs.push(api.get(['MHS', 'DSN'].includes(currentUser.role) ? '/complaints/mine' : '/complaints').then(({ data }) => setComplaints(Array.isArray(data) ? data : data.items || [])))
        if (['MHS', 'DSN', 'ADM'].includes(currentUser.role)) jobs.push(api.get('/lost-found/items', { params: { limit: 6 } }).then(({ data }) => setItems(Array.isArray(data) ? data : [])))
        if (['MHS', 'DSN', 'ADM', 'PTG'].includes(currentUser.role)) jobs.push(api.get('/notifications', { params: { limit: 5 } }).then(({ data }) => setNotifications(Array.isArray(data) ? data : data.items || [])))
        await Promise.all(jobs)
      } else if (target === 'Pengaduan') {
        if (!canUseComplaints) throw new Error('Akses modul pengaduan belum ditetapkan untuk role Anda.')
        const path = ['MHS', 'DSN'].includes(currentUser.role) ? '/complaints/mine' : '/complaints'
        const requests = [api.get(path), api.get('/complaints/categories')]
        if (currentUser.role === 'ADM') requests.push(api.get('/directory/units', { params: { limit: 100 } }))
        const [{ data }, categoryResponse, unitResponse] = await Promise.all(requests)
        setComplaints(Array.isArray(data) ? data : data.items || []); setCategories(categoryResponse.data || [])
        if (unitResponse) setUnits(unitResponse.data || [])
      } else if (target === 'Buat Pengaduan') {
        const { data } = await api.get('/complaints/categories'); setCategories(data || [])
      } else if (target === 'Lost & Found') {
        if (!['MHS', 'DSN', 'PTG', 'ADM'].includes(currentUser.role)) throw new Error('Akses modul Lost & Found belum ditetapkan untuk role Anda.')
        if (currentUser.role === 'PTG') {
          const { data } = await api.get('/lost-found/tasks'); setLostFoundTasks(data || { custody: [], pickups: [] })
          setMyItemIds([])
        } else {
          const requests = [
            api.get('/lost-found/items', { params: { limit: 100 } }),
            currentUser.role === 'ADM' ? api.get('/lost-found/claims', { params: { limit: 100 } }) : api.get('/lost-found/claims/mine'),
            currentUser.role === 'ADM' ? api.get('/auth/admin/users', { params: { limit: 100 } }) : Promise.resolve(null),
            ['MHS', 'DSN'].includes(currentUser.role) ? api.get('/lost-found/items/mine', { params: { limit: 100 } }) : Promise.resolve(null),
          ]
          const [itemResponse, claimResponse, userResponse, mineResponse] = await Promise.all(requests)
          setItems(Array.isArray(itemResponse.data) ? itemResponse.data : []); setClaims(claimResponse.data || [])
          setLostFoundOfficers((userResponse?.data?.items || []).filter((candidate) => candidate.role === 'PTG' && candidate.status === 'ACTIVE'))
          setMyItemIds((mineResponse?.data || []).map((item) => item.id))
        }
      } else if (target === 'Direktori') {
        const params = { limit: 100, ...(currentUser.role === 'ADM' ? { include_inactive: true } : {}) }
        const [{ data: facilityRows }, { data: unitRows }, { data: buildingRows }, { data: facultyRows }, { data: programRows }, { data: laboratoryRows }] = await Promise.all([
          api.get('/directory/facilities', { params }), api.get('/directory/units', { params }),
          api.get('/directory/buildings', { params }), api.get('/directory/faculties', { params }),
          api.get('/directory/programs', { params }), api.get('/directory/laboratories', { params }),
        ])
        setFacilities(Array.isArray(facilityRows) ? facilityRows : []); setUnits(Array.isArray(unitRows) ? unitRows : [])
        setBuildings(buildingRows || []); setFaculties(facultyRows || []); setPrograms(programRows || []); setLaboratories(laboratoryRows || [])
      } else if (target === 'Notifikasi') {
        const { data } = await api.get('/notifications', { params: { limit: 100 } }); setNotifications(Array.isArray(data) ? data : data.items || [])
      } else if (target === 'Pengguna') {
        if (currentUser.role !== 'ADM') throw new Error('Hanya administrator dapat mengelola pengguna.')
        const [{ data }, { data: unitRows }] = await Promise.all([api.get('/auth/admin/users', { params: { limit: 100 } }), api.get('/directory/units', { params: { limit: 100 } })]); setUsers(data.items || []); setUnits(unitRows || [])
      } else if (target === 'Profil') {
        setUser(await getProfile())
      }
    } catch (requestError) { setError(getErrorMessage(requestError)) }
    finally { setLoading(false) }
  }, [page, user, canUseComplaints])

  useEffect(() => { if (user) loadPage(page, user) }, [user?.id, page])

  const openPage = (next) => { setPage(next); setMobileMenu(false); setSelectedTicket(null); setSelectedItem(null); setClaimItem(null); setSearch('') }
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
    try { await action(); await after(); setNotice(successMessage); return true }
    catch (requestError) { setError(getErrorMessage(requestError)); return false }
    finally { setBusy(false) }
  }

  const openTicket = async (ticket) => {
    // A detail selection from the dashboard must switch to the page that renders it.
    setPage('Pengaduan')
    setBusy(true); setError('')
    try {
      const [{ data }, { data: history }] = await Promise.all([api.get(`/complaints/${ticket.id}`), api.get(`/complaints/${ticket.id}/history`)]); setSelectedTicket(data); setTicketHistory(history)
      setAssignmentOfficerId(data.assigned_officer_id || ''); setAssignableOfficers([])
      if (role === 'ADM' && data.status === 'Diverifikasi') {
        const { data: officers } = await api.get(`/complaints/${ticket.id}/assignable-officers`)
        setAssignableOfficers(Array.isArray(officers) ? officers : [])
      }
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
    if (body.get('waktu_penemuan')) body.set('waktu_penemuan', new Date(body.get('waktu_penemuan')).toISOString())
    const succeeded = await runAction(() => api.post('/lost-found/items', body, { headers: { 'Content-Type': 'multipart/form-data' } }), 'Laporan barang berhasil dikirim.')
    if (!succeeded) return
    setItemPhoto(null); setFoundCustodyMode('AT_LOCATION'); setReportType('HILANG'); formElement.reset()
  }
  const submitClaim = async (event) => {
    event.preventDefault(); const body = new FormData(event.currentTarget); if (claimPhoto) body.append('bukti', claimPhoto)
    const succeeded = await runAction(() => api.post(`/lost-found/items/${claimItem.id}/claims`, body, { headers: { 'Content-Type': 'multipart/form-data' } }), 'Klaim berhasil diajukan.')
    if (!succeeded) return
    setClaimItem(null); setClaimPhoto(null)
  }
  const addFacility = async (event) => {
    event.preventDefault(); const formElement = event.currentTarget; const body = Object.fromEntries(new FormData(formElement));
    for (const key of ['unit_id','building_id','faculty_id','study_program_id','foto_url','kontak','source_url','latitude','longitude']) if (body[key] === '') body[key] = null
    for (const key of ['latitude','longitude']) if (body[key] !== null) body[key] = Number(body[key])
    body.verification_status = 'NEEDS_REVIEW'
    return runAction(() => api.post('/directory/facilities', body), 'Fasilitas berhasil ditambahkan.', async () => { formElement.reset(); await loadPage('Direktori', user) })
  }

  if (authLoading) return <div className="boot-screen"><Brand /><p>Memeriksa sesi…</p></div>
  if (!user) return <Login onLogin={signIn} onRegister={signUp} loading={busy} error={authError} />

  const pageTitle = page === 'Ringkasan' ? 'Beranda' : page
  const unread = notifications.filter((entry) => !entry.is_read).length
  const filteredFacilities = facilities.filter((row) => `${row.nama} ${row.jenis} ${row.gedung} ${row.unit_nama || ''} ${row.faculty_nama || ''} ${row.program_nama || ''}`.toLowerCase().includes(search.toLowerCase())
    && (!directoryFilters.category || row.jenis === directoryFilters.category)
    && (!directoryFilters.faculty_id || row.faculty_id === directoryFilters.faculty_id)
    && (!directoryFilters.program_id || row.study_program_id === directoryFilters.program_id)
    && (!directoryFilters.building_id || row.building_id === directoryFilters.building_id))
  const directorySearch = search.trim().toLowerCase()
  const visibleBuildings = buildings.filter((row) => `${row.nama} ${row.nomor || ''} ${row.deskripsi || ''}`.toLowerCase().includes(directorySearch))
  const visibleFaculties = faculties.filter((row) => `${row.nama} ${row.kode} ${row.deskripsi || ''}`.toLowerCase().includes(directorySearch))
  const visiblePrograms = programs.filter((row) => `${row.nama} ${row.jenjang} ${row.faculty_nama || ''} ${row.building_nama || ''}`.toLowerCase().includes(directorySearch)
    && (!directoryFilters.faculty_id || row.faculty_id === directoryFilters.faculty_id)
    && (!directoryFilters.building_id || row.building_id === directoryFilters.building_id))
  const visibleLaboratories = laboratories.filter((row) => `${row.nama} ${row.jenis} ${row.program_nama || ''} ${row.faculty_nama || ''} ${row.building_nama || ''}`.toLowerCase().includes(directorySearch)
    && (!directoryFilters.program_id || row.study_program_id === directoryFilters.program_id)
    && (!directoryFilters.building_id || row.building_id === directoryFilters.building_id)
    && (!directoryFilters.faculty_id || programs.find((program) => program.id === row.study_program_id)?.faculty_id === directoryFilters.faculty_id))

  return <div className={`workspace ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
    {mobileMenu && <button className="nav-scrim" aria-label="Tutup navigasi" onClick={() => setMobileMenu(false)} />}
    <aside className={`side-nav ${mobileMenu ? 'open' : ''}`}><div className="side-brand"><Brand /><button className="mobile-close" onClick={() => setMobileMenu(false)} aria-label="Tutup"><X size={18} /></button></div><p className="nav-caption">LAYANAN KAMPUS</p><nav>{navigation.map(([label, Icon]) => <button key={label} className={`nav-item ${page === label ? 'active' : ''}`} onClick={() => openPage(label)} title={sidebarCollapsed ? label : undefined}><Icon size={18} /><span>{label === 'Ringkasan' ? 'Beranda' : label}</span>{label === 'Notifikasi' && unread > 0 && <b className="nav-badge">{unread}</b>}</button>)}</nav><div className="side-bottom"><div className="side-safety"><ShieldCheck size={19} /><span><b>Akses terlindungi</b><small>Hak akses mengikuti peran akun.</small></span></div><small>ITENAS ONE · Prototype</small></div></aside>
    <main className="main-view"><header className="app-header"><div className="header-left"><button className="mobile-menu" onClick={() => { if (window.matchMedia('(max-width: 680px)').matches) setMobileMenu(true); else setSidebarCollapsed((value) => !value) }} aria-label="Buka atau ciutkan navigasi" aria-expanded={window.matchMedia('(max-width: 680px)').matches ? mobileMenu : !sidebarCollapsed}><Menu size={19} /></button><strong>{pageTitle}</strong></div><div className="header-user"><div className="user-avatar">{(user.nama || 'U').slice(0, 1).toUpperCase()}</div><span><b>{user.nama}</b><small>{roleLabel[role] || role} · {user.nim_nip}</small></span><button className="logout-button" disabled={busy} onClick={signOut} title="Keluar"><LogOut size={17} /></button></div></header>
      <section className="page-area">
        {error && <Notice kind="error">{error}</Notice>}{notice && <Notice kind="success">{notice}</Notice>}{loading && <Notice>Memuat data dari layanan…</Notice>}
        {page === 'Ringkasan' && <>
          <div className="welcome-block"><div><p className="eyebrow">PORTAL LAYANAN NONAKADEMIK</p><h1>Selamat datang, {user.nama?.split(' ')[0]}.</h1><p className="subtle">Akses layanan kampus dan pantau informasi sesuai peran akun Anda.</p></div>{isCampusUser && <button className="primary-btn" onClick={() => openPage('Pengaduan')}><Plus size={17} /> Buat pengaduan</button>}</div>
          <div className={`stat-grid metrics-${role.toLowerCase()}`}>
            <article className="stat"><div className="stat-icon"><ClipboardList size={18} aria-hidden="true" /></div><div className="stat-copy"><span>{isCampusUser ? 'Pengaduan saya' : 'Antrean pengaduan'}</span><b>{complaints.length}</b><small>{isCampusUser ? 'Laporan yang Anda kirim' : 'Laporan yang dapat ditangani'}</small></div></article>
            {['MHS', 'DSN', 'ADM'].includes(role) && <article className="stat"><div className="stat-icon"><PackageSearch size={18} aria-hidden="true" /></div><div className="stat-copy"><span>Barang terdaftar</span><b>{items.length}</b><small>Data Lost & Found dimuat</small></div></article>}
            <article className="stat"><div className="stat-icon"><Bell size={18} aria-hidden="true" /></div><div className="stat-copy"><span>Belum dibaca</span><b>{unread}</b><small>Notifikasi layanan</small></div></article>
          </div>
          <div className="dashboard-lower"><section className="panel dashboard-activity"><div className="panel-title"><div><h2>{isCampusUser ? 'Aktivitas pengaduan terbaru' : 'Antrean pengaduan terbaru'}</h2><p>{isCampusUser ? 'Laporan yang Anda kirim.' : 'Data dari layanan pengaduan kampus.'}</p></div><button className="text-button" onClick={() => openPage('Pengaduan')}>Lihat semua</button></div><ComplaintTable rows={complaints.slice(0, 5)} onSelect={openTicket} empty="Belum ada pengaduan." /></section><section className="panel dashboard-notifications"><div className="panel-title"><div><h2>Notifikasi</h2><p>{unread ? `${unread} belum dibaca` : 'Semua sudah dibaca'}</p></div><button className="text-button" onClick={() => openPage('Notifikasi')}>Lihat semua</button></div><div className="notification-list compact-notifications">{notifications.slice(0, 4).map((entry) => <article key={entry.id} className={`notification-row ${entry.is_read ? '' : 'unread'}`}><div className="notification-icon"><Bell size={17} /></div><div><b>{entry.judul}</b><p>{entry.pesan}</p><small>{dateLabel(entry.created_at)}</small></div>{!entry.is_read && <button className="secondary-btn" disabled={busy} onClick={() => runAction(() => api.patch(`/notifications/${entry.id}/read`), 'Notifikasi ditandai dibaca.')}>Tandai dibaca</button>}</article>)}{notifications.length === 0 && <Empty text="Belum ada notifikasi." />}</div></section></div>
        </>}

        {page === 'Pengaduan' && !selectedTicket && <>
          <PageHeading title={isCampusUser ? 'Pengaduan saya' : 'Pengelolaan pengaduan'} description="Lihat status, detail, dan riwayat laporan." action={isCampusUser && <button className="primary-btn" onClick={() => openPage('Buat Pengaduan')}><Plus size={16} /> Buat pengaduan</button>} />
          {role === 'MHS' && <form className="tracking-form" onSubmit={trackTicket}><input aria-label="Kode pelacakan" value={trackCode} onChange={(event) => setTrackCode(event.target.value)} placeholder="Masukkan kode pelacakan tiket" required /><button className="secondary-btn" disabled={busy}>Lacak tiket</button></form>}
          {tracking && <section className="panel tracking-result"><b>{tracking.ticket_no} · {tracking.status}</b><span>Dibuat {dateLabel(tracking.created_at)}</span><ol>{tracking.history?.map((entry, index) => <li key={`${entry.status}-${index}`}>{entry.status} <small>{dateLabel(entry.occurred_at)}</small></li>)}</ol></section>}
          {role === 'ADM' && <CategoryManagement categories={categories} units={units} busy={busy} create={(body) => runAction(() => api.post('/complaints/categories', body), 'Kategori pengaduan dibuat.', () => loadPage('Pengaduan', user))} remove={(id) => runAction(() => api.delete(`/complaints/categories/${id}`), 'Kategori dihapus.', () => loadPage('Pengaduan', user))} />}
          <section className="panel complaint-index"><div className="panel-title"><div><h2>{isCampusUser ? 'Laporan Anda' : 'Antrean laporan'}</h2><p>{filteredComplaints.length} dari {complaints.length} laporan</p></div></div>
            <div className="complaint-status-tabs" role="tablist" aria-label="Filter status pengaduan">{complaintStatusOptions.map((status) => <button type="button" role="tab" aria-selected={complaintStatusFilter === status} className={complaintStatusFilter === status ? 'active' : ''} key={status} onClick={() => setComplaintStatusFilter(status)}>{status}<b>{status === 'Semua' ? complaints.length : complaints.filter((row) => row.status === status).length}</b></button>)}</div>
            <div className="complaint-filters"><label className="select-filter"><span>Kategori</span><select value={complaintCategoryFilter} onChange={(event) => setComplaintCategoryFilter(event.target.value)}><option value="">Semua kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.nama}</option>)}</select></label><SearchInput value={search} onChange={setSearch} placeholder="Cari nomor tiket atau judul…" /></div>
            <ComplaintTable rows={filteredComplaints} onSelect={openTicket} empty="Tidak ada laporan yang sesuai dengan filter." /></section>
        </>}

        {page === 'Buat Pengaduan' && isCampusUser && <><PageHeading title="Buat pengaduan" description="Lengkapi informasi kejadian. Data dikirim ke layanan pengaduan." /><form className="panel data-form" onSubmit={submitComplaint}><Field label="Kategori" required><select name="category_id" required defaultValue=""><option value="" disabled>Pilih kategori</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.nama}</option>)}</select></Field><Field label="Judul laporan" required><input name="judul" required maxLength="200" /></Field><div className="field-row"><Field label="Gedung" required><input name="gedung" required maxLength="120" /></Field><Field label="Ruangan"><input name="ruangan" maxLength="120" /></Field></div><Field label="Prioritas" required><select name="prioritas" defaultValue="Normal"><option>Rendah</option><option>Normal</option><option>Tinggi</option><option>Darurat</option></select></Field><Field label="Deskripsi" required><textarea name="deskripsi" required minLength="1" maxLength="10000" rows="5" /></Field><Field label="Foto pendukung (JPEG/PNG, maks. 5 MB)"><input type="file" accept="image/jpeg,image/png" onChange={(event) => setComplaintPhoto(fileFrom(event))} /></Field><div className="form-buttons"><button type="button" className="secondary-btn" onClick={() => openPage('Pengaduan')}>Batal</button><button className="primary-btn" disabled={busy || categories.length === 0}>{busy ? 'Mengirim…' : 'Kirim pengaduan'}</button></div></form></>}

        {page === 'Pengaduan' && selectedTicket && <><button className="back-button" onClick={() => setSelectedTicket(null)}><ArrowLeft size={16} /> Kembali ke daftar</button><PageHeading title={selectedTicket.ticket_no} description={selectedTicket.judul} /><div className="ticket-detail-layout"><section className="panel ticket-overview"><div className="ticket-status-overview"><div><span className="eyebrow">STATUS LAPORAN</span><Status value={selectedTicket.status} /></div><div><span className="eyebrow">PRIORITAS</span><b>{selectedTicket.prioritas}</b></div><div><span className="eyebrow">DIBUAT</span><b>{dateLabel(selectedTicket.created_at)}</b></div></div><h2>Informasi laporan</h2><dl className="ticket-meta"><dt>Lokasi</dt><dd>{selectedTicket.gedung}{selectedTicket.ruangan ? ` · ${selectedTicket.ruangan}` : ''}</dd><dt>Kategori</dt><dd>{categories.find((row) => row.id === selectedTicket.category_id)?.nama || selectedTicket.category_id}</dd>{!isCampusUser && <><dt>Unit tujuan</dt><dd>{selectedTicket.assigned_unit_nama || (selectedTicket.assigned_unit_id ? `Unit ${selectedTicket.assigned_unit_id}` : 'Belum ditentukan')}</dd><dt>Petugas</dt><dd>{selectedTicket.assigned_officer_nama || (selectedTicket.assigned_officer_id ? selectedTicket.assigned_officer_id : 'Belum ditugaskan')}</dd></>}<dt>Deskripsi</dt><dd>{selectedTicket.deskripsi}</dd></dl></section><aside className="panel ticket-timeline"><div className="panel-title"><div><h2>Riwayat penanganan</h2><p>Perkembangan status laporan</p></div></div><ol className="history-list">{ticketHistory.map((event) => <li key={event.id}><b>{event.status_baru}</b><small>{dateLabel(event.created_at)}{event.catatan ? ` · ${event.catatan}` : ''}</small></li>)}</ol>{ticketHistory.length === 0 && <Empty text="Belum ada riwayat status." />}</aside></div>
          {isCampusUser && selectedTicket.status === 'Data Tambahan' && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); runAction(() => api.patch(`/complaints/${selectedTicket.id}/additional-data`, { deskripsi: form.get('deskripsi') }), 'Informasi tambahan terkirim.', async () => openTicket(selectedTicket)) }}><input name="deskripsi" required maxLength="10000" placeholder="Lengkapi informasi yang diminta petugas" /><button className="primary-btn" disabled={busy}>Kirim informasi</button></form>}
          {role === 'ADM' && selectedTicket.status === 'Diverifikasi' && <form key={selectedTicket.id} className="inline-form" onSubmit={(event) => { event.preventDefault(); runAction(() => api.patch(`/complaints/${selectedTicket.id}/assignment`, { assigned_unit_id: selectedTicket.assigned_unit_id, assigned_officer_id: assignmentOfficerId }), 'Petugas berhasil ditugaskan.', async () => openTicket(selectedTicket)) }}><Field label="Petugas unit tujuan" required><select value={assignmentOfficerId} onChange={(event) => setAssignmentOfficerId(event.target.value)} required><option value="" disabled>Pilih petugas aktif</option>{assignableOfficers.map((officer) => <option key={officer.id} value={officer.id}>{officer.nama} · {officer.nim_nip}</option>)}</select></Field><button className="primary-btn" disabled={busy || !selectedTicket.assigned_unit_id || assignableOfficers.length === 0}>{busy ? 'Menyimpan…' : 'Tugaskan petugas'}</button>{assignableOfficers.length === 0 && <small>Belum ada akun PTG aktif pada unit tujuan.</small>}</form>}
          {['PTG', 'ADM'].includes(role) && (ticketTransitions[selectedTicket.status] || []).length > 0 && <form className="inline-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); runAction(() => api.patch(`/complaints/${selectedTicket.id}/status`, { status: form.get('status'), catatan: form.get('catatan') || null }), 'Status pengaduan diperbarui.', async () => openTicket(selectedTicket)) }}><select name="status" defaultValue="">{(ticketTransitions[selectedTicket.status] || []).map((state) => <option key={state}>{state}</option>)}</select><input name="catatan" placeholder="Catatan tindak lanjut (opsional)" /><button className="primary-btn" disabled={busy}>Simpan status</button></form>}</>}

        {page === 'Lost & Found' && <>
          <PageHeading title="Lost & Found" description={role === 'PTG' ? 'Antrean penitipan dan pengambilan barang yang ditugaskan kepada Anda.' : 'Cari laporan barang dan kelola klaim di lingkungan kampus.'} action={isCampusUser && <button type="button" className="primary-btn" onClick={() => setReportItemOpen((value) => !value)}><Plus size={15} /> {reportItemOpen ? 'Tutup formulir' : 'Laporkan barang'}</button>} />
          {isCampusUser && reportItemOpen && <form className="panel data-form compact item-report-form" onSubmit={submitItem}>
            <h2>Buat laporan barang</h2>
            <div className="field-row"><Field label="Jenis laporan" required><select name="type" value={reportType} onChange={(event) => setReportType(event.target.value)}><option value="HILANG">Barang hilang</option><option value="TEMUAN">Barang ditemukan</option></select></Field><Field label="Kategori" required><input name="kategori" required maxLength="120" /></Field></div>
            <div className="field-row"><Field label="Nama barang" required><input name="nama_barang" required maxLength="200" /></Field><Field label="Tanggal kejadian" required><input name="tanggal_kejadian" type="date" required /></Field></div>
            <Field label="Lokasi kejadian/penemuan" required><input name="lokasi" required maxLength="240" /></Field>
            <Field label="Deskripsi" required><textarea name="deskripsi" required maxLength="10000" rows="3" /></Field>
            <Field label="Foto (JPEG/PNG, maks. 5 MB)" required={reportType === 'TEMUAN'}><input type="file" accept="image/jpeg,image/png" required={reportType === 'TEMUAN'} onChange={(event) => setItemPhoto(fileFrom(event))} /></Field>
            {reportType === 'TEMUAN' && <><div className="field-row"><Field label="Waktu penemuan" required><input name="waktu_penemuan" type="datetime-local" required /></Field><Field label="Kondisi barang" required><input name="kondisi_barang" required maxLength="2000" placeholder="Contoh: casing tergores, berfungsi" /></Field></div>
              <Field label="Kondisi penitipan" required><select name="custody_mode" value={foundCustodyMode} onChange={(event) => setFoundCustodyMode(event.target.value)}><option value="AT_LOCATION">Masih di lokasi penemuan (perlu diambil petugas)</option><option value="REPORTER_SECURED">Diamankan sementara oleh saya (perlu dijemput petugas)</option><option value="REPORTED_HANDED_TO_STAFF">Saya sudah menyerahkan ke petugas (menunggu konfirmasi petugas)</option></select></Field>
              {foundCustodyMode === 'REPORTED_HANDED_TO_STAFF' && <div className="field-row"><Field label="Nama petugas yang menerima (sesuai laporan)" required><input name="reported_staff_name" required maxLength="160" /></Field><Field label="Lokasi penitipan yang dilaporkan" required><input name="reported_storage_location" required maxLength="240" /></Field></div>}
              <p className="subtle">Status penitipan resmi hanya berubah setelah PTG mengonfirmasi penerimaan barang.</p></>}
            <button className="primary-btn" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim laporan'}</button>
          </form>}
          {role === 'PTG' && <>
            <section className="panel"><h2>Tugas pengambilan dan konfirmasi penitipan</h2><CustodyTaskList tasks={lostFoundTasks.custody} busy={busy} confirm={(id, body) => runAction(() => api.post(`/lost-found/items/${id}/custody/confirm`, body), 'Penerimaan dan lokasi penitipan tercatat.')}/></section>
            <section className="panel"><h2>Tugas barang siap diambil</h2><PickupTaskList tasks={lostFoundTasks.pickups}/></section>
            <section className="panel"><h2>Validasi tiket pengambilan</h2><PickupTicketForm busy={busy} ticket={validatedPickupTicket} validate={(code) => runAction(async () => { const payload = ticketValidationPayload(code); const { data } = await api.post('/lost-found/claims/validate-ticket', payload); setValidatedPickupTicket({ ...data, ticket_code: payload.ticket_code }) }, 'Tiket aktif. Cocokkan identitas pemilik sebelum serah terima.')} handover={() => runAction(() => api.post('/lost-found/claims/confirm-handover', ticketHandoverPayload(validatedPickupTicket.ticket_code)), 'Serah terima selesai; tiket tidak dapat digunakan kembali.', () => { setValidatedPickupTicket(null); return loadPage('Lost & Found', user) })}/></section>
          </>}
          {isCampusUser && <ItemCatalog rows={visibleItems} search={search} setSearch={setSearch} canClaim myItemIds={myItemIds} activeClaimItemIds={activeClaimItemIds} canViewPhotos={false} onDetail={setSelectedItem} onClaim={setClaimItem} />}
          {['MHS','DSN','ADM'].includes(role) && <section className="panel"><div className="panel-title"><div><h2>{role === 'ADM' ? 'Antrean klaim' : 'Klaim saya'}</h2><p>{role === 'ADM' ? 'Tinjau pesan, minta informasi, tolak dengan alasan, atau setujui dan terbitkan tiket.' : 'Status klaim, percakapan dengan ADM, dan tiket pengambilan.'}</p></div></div><ClaimList claims={claims} busy={busy} canManage={role === 'ADM'} officers={lostFoundOfficers} sendMessage={(id, message) => runAction(() => api.post(`/lost-found/claims/${id}/messages`, { message }), 'Pesan klaim terkirim.')} decide={(id, body) => runAction(() => api.patch(`/lost-found/claims/${id}/decision`, body), 'Keputusan klaim tersimpan.')} /></section>}
          {role === 'ADM' && <ItemCatalog rows={visibleItems} search={search} setSearch={setSearch} myItemIds={myItemIds} activeClaimItemIds={activeClaimItemIds} canViewPhotos onDetail={setSelectedItem} onClaim={setClaimItem} />}
        </>}

        {page === 'Direktori' && <>
          <PageHeading title="Direktori kampus ITENAS" description="Temukan fasilitas, gedung, fakultas, program studi, dan laboratorium kampus." />
          <section className="panel" id="directory-facilities">
            <div className="panel-title"><div><h2>Fasilitas dan layanan</h2><p>{filteredFacilities.length} dari {facilities.length} entri</p></div><SearchInput value={search} onChange={setSearch} placeholder="Cari fasilitas, lokasi, fakultas…" /></div>
            <div className="directory-filter-row">
              <select aria-label="Filter kategori" value={directoryFilters.category} onChange={(event) => setDirectoryFilters((current) => ({ ...current, category: event.target.value }))}><option value="">Semua kategori</option>{[...new Set(facilities.map((item) => item.jenis))].sort().map((category) => <option key={category}>{category}</option>)}</select>
              <select aria-label="Filter fakultas" value={directoryFilters.faculty_id} onChange={(event) => setDirectoryFilters((current) => ({ ...current, faculty_id: event.target.value, program_id: '' }))}><option value="">Semua fakultas</option>{faculties.map((faculty) => <option key={faculty.id} value={faculty.id}>{faculty.nama}</option>)}</select>
              <select aria-label="Filter program studi" value={directoryFilters.program_id} onChange={(event) => setDirectoryFilters((current) => ({ ...current, program_id: event.target.value }))}><option value="">Semua program studi</option>{programs.filter((program) => !directoryFilters.faculty_id || program.faculty_id === directoryFilters.faculty_id).map((program) => <option key={program.id} value={program.id}>{program.nama} ({program.jenjang})</option>)}</select>
              <select aria-label="Filter gedung" value={directoryFilters.building_id} onChange={(event) => setDirectoryFilters((current) => ({ ...current, building_id: event.target.value }))}><option value="">Semua gedung</option>{buildings.map((building) => <option key={building.id} value={building.id}>{building.nama}</option>)}</select>
            </div>
            {role === 'ADM' && <FacilityForm units={units.filter((unit) => unit.is_active)} buildings={buildings.filter((row) => row.is_active)} faculties={faculties.filter((row) => row.is_active)} programs={programs.filter((row) => row.is_active)} onSubmit={addFacility} busy={busy} />}
            <div className="facility-grid">{filteredFacilities.map((facility) => <FacilityCard key={facility.id} facility={facility} units={units} buildings={buildings} faculties={faculties} programs={programs} isAdmin={role === 'ADM'} busy={busy} runAction={runAction} reload={() => loadPage('Direktori', user)} />)}{!loading && filteredFacilities.length === 0 && <Empty text="Belum ada fasilitas yang cocok." />}</div>
          </section>
          <CatalogSection title="Gedung kampus" kind="buildings" entries={visibleBuildings} faculties={faculties} programs={visiblePrograms} laboratories={visibleLaboratories} busy={busy} isAdmin={role === 'ADM'} reload={() => loadPage('Direktori', user)} runAction={runAction} />
          <CatalogSection title="Fakultas" kind="faculties" entries={visibleFaculties} faculties={faculties} programs={visiblePrograms} laboratories={visibleLaboratories} busy={busy} isAdmin={role === 'ADM'} reload={() => loadPage('Direktori', user)} runAction={runAction} />
          <CatalogSection title="Program studi" kind="programs" entries={visiblePrograms} faculties={faculties} programs={programs} laboratories={visibleLaboratories} buildings={buildings} busy={busy} isAdmin={role === 'ADM'} reload={() => loadPage('Direktori', user)} runAction={runAction} />
          <CatalogSection title="Laboratorium, studio, dan workshop" kind="laboratories" entries={visibleLaboratories} programs={programs} buildings={buildings} faculties={faculties} laboratories={laboratories} busy={busy} isAdmin={role === 'ADM'} reload={() => loadPage('Direktori', user)} runAction={runAction} />
          <section className="panel"><div className="panel-title"><div><h2>Unit layanan kampus</h2><p>Informasi kontak unit yang tersedia.</p></div></div>{role === 'ADM' && <UnitForm busy={busy} onSubmit={(body) => runAction(() => api.post('/directory/units', body), 'Unit layanan dibuat.', () => loadPage('Direktori', user))} />}<div className="unit-grid">{units.filter((unit) => unit.is_active).map((unit) => <UnitCard key={unit.id} unit={unit} isAdmin={role === 'ADM'} busy={busy} runAction={runAction} reload={() => loadPage('Direktori', user)} />)}{!loading && units.filter((unit) => unit.is_active).length === 0 && <Empty text="Belum ada unit layanan terverifikasi." />}</div></section>
        </>}

        {page === 'Notifikasi' && <><PageHeading title="Notifikasi" description="Pemberitahuan terkait laporan dan layanan Anda." /><section className="panel notification-list">{notifications.map((entry) => <article key={entry.id} className={`notification-row ${entry.is_read ? '' : 'unread'}`}><div className="notification-icon"><Bell size={17} /></div><div><b>{entry.judul}</b><p>{entry.pesan}</p><small>{dateLabel(entry.created_at)}</small></div>{!entry.is_read && <button className="secondary-btn" disabled={busy} onClick={() => runAction(() => api.patch(`/notifications/${entry.id}/read`), 'Notifikasi ditandai dibaca.')}>Tandai dibaca</button>}</article>)}{!loading && notifications.length === 0 && <Empty text="Belum ada notifikasi." />}</section></>}

        {page === 'Pengguna' && <><PageHeading title="Pengelolaan pengguna" description="Ubah peran, unit layanan, dan status akun sesuai kewenangan administrator." /><section className="panel user-management-panel"><div className="panel-title"><div><h2>Daftar akun</h2><p>{users.length} akun dimuat · Perubahan mengikuti kewenangan administrator.</p></div></div><UserTable users={users} units={units} busy={busy} update={(id, fields) => runAction(() => api.patch(`/auth/admin/users/${id}/${fields.role ? 'role' : fields.unit_id !== undefined ? 'unit' : 'status'}`, fields), 'Data pengguna diperbarui.')} /></section></>}

        {page === 'Profil' && <><PageHeading title="Profil akun" description="Perbarui informasi profil Anda." /><div className="profile-layout"><section className="panel profile-summary"><div className="profile-identity"><div className="profile-avatar">{(user.nama || 'U').slice(0, 1).toUpperCase()}</div><h2>{user.nama}</h2><span className="profile-role">{roleLabel[role] || role}</span><div className="profile-id"><span>NIM / NIP</span><b>{user.nim_nip || '—'}</b></div>{user.unit_id && <div className="profile-id"><span>Unit</span><b>{user.unit_id}</b></div>}</div></section><form className="panel data-form compact profile-form" onSubmit={(event) => { event.preventDefault(); const body = Object.fromEntries(new FormData(event.currentTarget)); runAction(async () => { const { data } = await api.patch('/auth/profile', body); setUser(data) }, 'Profil berhasil diperbarui.') }}><h2>Informasi akun</h2><Field label="NIM / NIP"><input value={user.nim_nip || ''} disabled /></Field><Field label="Nama lengkap" required><input name="nama" defaultValue={user.nama || ''} required maxLength="160" /></Field><Field label="Email" required><input name="email" type="email" defaultValue={user.email || ''} required maxLength="254" /></Field><Field label="Peran"><input value={`${roleLabel[role] || role}${user.unit_id ? ` · Unit ${user.unit_id}` : ''}`} disabled /></Field><div className="form-buttons"><button className="primary-btn" disabled={busy}>Simpan profil</button></div></form></div></>}
      </section>
    </main>
    {selectedItem && <ItemDetail item={selectedItem} role={role} isReporter={myItemIds.includes(selectedItem.id)} hasActiveClaim={activeClaimItemIds.includes(selectedItem.id)} close={() => setSelectedItem(null)} onClaim={(item) => { setSelectedItem(null); setClaimItem(item) }} />}
    {claimItem && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setClaimItem(null) }}><form className="panel claim-modal data-form compact" onSubmit={submitClaim}><button type="button" className="modal-close" onClick={() => setClaimItem(null)} aria-label="Tutup"><X size={18} /></button><h2>Ajukan klaim barang</h2><p>{claimItem.nama_barang} · {claimItem.item_no}</p><Field label="Jelaskan bukti kepemilikan" required><textarea name="deskripsi_bukti" required maxLength="10000" rows="4" /></Field><Field label="Lampiran bukti (JPEG/PNG, maks. 5 MB)"><input type="file" accept="image/jpeg,image/png" onChange={(event) => setClaimPhoto(fileFrom(event))} /></Field><button className="primary-btn" disabled={busy}>Kirim klaim</button></form></div>}
  </div>
}

function PageHeading({ title, description, action }) { return <div className="page-heading"><div><p className="eyebrow">ITENAS ONE</p><h1>{title}</h1><p className="subtle">{description}</p></div>{action}</div> }
function SearchInput({ value, onChange, placeholder }) { return <label className="search-input"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} /></label> }
function Empty({ text }) { return <div className="empty-state">{text}</div> }
function Status({ value }) { const color = ['Selesai','Diserahkan','Dititipkan','Disetujui','Siap Diambil','Diambil'].includes(value) ? 'success' : ['Ditolak','Ditutup'].includes(value) ? 'danger' : ['Diproses','Ditugaskan','Diverifikasi','Klaim Diajukan','Perlu Informasi'].includes(value) ? 'info' : 'warning'; return <span className={`status ${color}`}>{value}</span> }

function claimUnavailableReason(item, isReporter, hasActiveClaim) {
  if (item.type === 'HILANG') return 'Barang hilang tidak dapat diklaim oleh mahasiswa lain.'
  if (isReporter) return 'Pelapor/penemu tidak dapat mengajukan klaim atas barang temuannya sendiri.'
  if (hasActiveClaim) return 'Anda sudah memiliki klaim aktif untuk barang ini.'
  if (item.status === 'Menunggu Pengambilan' || item.status === 'Diamankan Pelapor') return 'Barang belum dapat diklaim sampai PTG mengonfirmasi penerimaan dan lokasi penitipan resminya.'
  if (['Klaim Diajukan', 'Perlu Informasi', 'Disetujui', 'Siap Diambil'].includes(item.status)) return 'Barang sedang dalam proses klaim dan belum dapat menerima klaim baru.'
  if (item.status === 'Diambil') return 'Barang sudah diserahkan kepada pemiliknya.'
  if (item.status !== 'Dititipkan') return 'Barang dapat diklaim setelah berstatus Dititipkan dan diterima resmi oleh PTG.'
  return ''
}

function ComplaintTable({ rows, onSelect, empty }) {
  if (!rows.length) return <Empty text={empty} />
  return <div className="responsive-table"><table><thead><tr><th>Nomor tiket</th><th>Judul</th><th>Lokasi</th><th>Tanggal</th><th>Status</th><th /></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.ticket_no}</td><td>{row.judul}</td><td>{row.gedung}{row.ruangan ? ` · ${row.ruangan}` : ''}</td><td>{shortDate(row.created_at)}</td><td><Status value={row.status} /></td><td><button type="button" className="text-button" onClick={() => onSelect(row)}>Detail</button></td></tr>)}</tbody></table></div>
}

function ItemCatalog({ rows, search, setSearch, canClaim = false, canViewPhotos = false, myItemIds, activeClaimItemIds, onDetail, onClaim }) {
  return <section className="panel lost-found-catalog"><div className="panel-title"><div><h2>Daftar barang</h2><p>{rows.length} barang · Informasi barang dan status penitipan aktual.</p></div><SearchInput value={search} onChange={setSearch} placeholder="Cari nama, kategori, atau lokasi…" /></div><ItemGrid rows={rows} canClaim={canClaim} canViewPhotos={canViewPhotos} myItemIds={myItemIds} activeClaimItemIds={activeClaimItemIds} onDetail={onDetail} onClaim={onClaim} /></section>
}

function ItemGrid({ rows, canClaim, canViewPhotos, myItemIds, activeClaimItemIds, onDetail, onClaim }) {
  if (!rows.length) return <Empty text="Belum ada laporan barang." />
  return <div className="item-grid">{rows.map((item) => {
    const reason = claimUnavailableReason(item, myItemIds.includes(item.id), activeClaimItemIds.includes(item.id))
    return <article className="item-card" key={item.id}>
      <ItemThumbnail item={item} canView={canViewPhotos || myItemIds.includes(item.id)} />
      <div className="item-card-head"><PackageSearch size={20} /><Status value={item.status} /></div>
      <p className="eyebrow">{item.type === 'HILANG' ? 'BARANG HILANG' : 'BARANG TEMUAN'}</p>
      <h3>{item.nama_barang}</h3>
      <p>{item.deskripsi}</p>
      <small>{item.kategori} · {item.lokasi} · {shortDate(item.tanggal_kejadian)}</small>
      <div className="item-card-foot">
        <span>{item.item_no}</span>
        <button type="button" className="text-button" onClick={() => onDetail(item)}>Detail</button>
        {canClaim && !reason && <button type="button" className="secondary-btn" onClick={() => onClaim(item)}>Ajukan klaim</button>}
      </div>
    </article>
  })}</div>
}

function ItemThumbnail({ item, canView }) {
  const [node, setNode] = useState(null)
  const [photo, setPhoto] = useState('')
  useEffect(() => {
    if (!canView || !node || typeof IntersectionObserver === 'undefined') return
    let active = true
    let objectUrl = ''
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      observer.disconnect()
      api.get(`/lost-found/items/${item.id}/photo`, { responseType: 'blob' }).then(({ data }) => {
        if (!active) return
        objectUrl = URL.createObjectURL(data)
        setPhoto(objectUrl)
      }).catch(() => {})
    }, { rootMargin: '120px' })
    observer.observe(node)
    return () => { active = false; observer.disconnect(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [canView, item.id, node])
  return <div className="item-thumbnail" ref={setNode}>{photo ? <img src={photo} alt={`Foto ${item.nama_barang}`} loading="lazy" /> : <PackageSearch size={27} aria-hidden="true" />}</div>
}

function ItemDetail({ item, role, isReporter, hasActiveClaim, close, onClaim }) {
  const [detail, setDetail] = useState(item)
  const [history, setHistory] = useState([])
  const [photo, setPhoto] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true; let objectUrl = ''
    const load = async () => {
      try {
        const { data } = await api.get(`/lost-found/items/${item.id}`)
        if (active) setDetail(data)
        if (['MHS', 'DSN', 'ADM'].includes(role)) {
          const results = await Promise.allSettled([api.get(`/lost-found/items/${item.id}/history`), api.get(`/lost-found/items/${item.id}/photo`, { responseType: 'blob' })])
          if (!active) return
          if (results[0].status === 'fulfilled') setHistory(results[0].value.data)
          if (results[1].status === 'fulfilled') { objectUrl = URL.createObjectURL(results[1].value.data); setPhoto(objectUrl) }
        }
      } catch (err) { if (active) setError(getErrorMessage(err)) }
    }
    load()
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [item.id, role])
  const claimReason = claimUnavailableReason(detail, isReporter, hasActiveClaim)
  const custodyDetails = {
    AT_LOCATION: 'Barang masih di lokasi penemuan; PTG perlu mengambilnya.',
    REPORTER_SECURED: 'Barang diamankan sementara oleh pelapor; PTG perlu menjemputnya.',
    REPORTED_HANDED_TO_STAFF: 'Pelapor menyatakan barang sudah diserahkan kepada petugas; penerimaan resmi tetap menunggu konfirmasi PTG.',
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}>
    <section className="panel claim-modal item-detail-modal">
      <button type="button" className="modal-close" onClick={close} aria-label="Tutup"><X size={18} /></button>
      <p className="eyebrow">{detail.item_no}</p><h2>{detail.nama_barang}</h2><Status value={detail.status} />
      {error && <Notice kind="error">{error}</Notice>}
      <dl className="detail-grid">
        <dt>Jenis</dt><dd>{detail.type === 'HILANG' ? 'Barang hilang' : 'Barang temuan'}</dd>
        <dt>Kategori</dt><dd>{detail.kategori}</dd>
        <dt>Lokasi</dt><dd>{detail.lokasi}</dd>
        <dt>Tanggal</dt><dd>{shortDate(detail.tanggal_kejadian)}</dd>
        <dt>Deskripsi</dt><dd>{detail.deskripsi}</dd>
        {detail.custody_mode && <><dt>Penanganan saat dilaporkan</dt><dd>{custodyDetails[detail.custody_mode] || 'Informasi penanganan tersedia.'}{detail.custody_mode === 'REPORTED_HANDED_TO_STAFF' && <> {detail.reported_staff_name && `Nama petugas yang dilaporkan: ${detail.reported_staff_name}. `}{detail.reported_storage_location && `Lokasi yang dilaporkan: ${detail.reported_storage_location}.`}</>}</dd></>}
        {detail.kondisi_barang && <><dt>Kondisi barang</dt><dd>{detail.kondisi_barang}</dd></>}
        {detail.waktu_penemuan && <><dt>Waktu ditemukan</dt><dd>{dateLabel(detail.waktu_penemuan)}</dd></>}
        {detail.storage_location && <><dt>Penitipan resmi</dt><dd>{detail.storage_location}</dd></>}
      </dl>
      {photo && <img className="item-detail-photo" src={photo} alt={`Foto ${detail.nama_barang}`} />}
      <h3>Riwayat status</h3>
      {history.length ? <ol className="history-list item-history-list">{history.map((entry) => <li key={entry.id}><b>{entry.status_baru}</b><small>{dateLabel(entry.created_at)}{entry.catatan ? ` · ${entry.catatan}` : ''}</small></li>)}</ol> : <p className="subtle">Riwayat privat tersedia bagi pelapor dan administrator.</p>}
      {['MHS', 'DSN'].includes(role) && (claimReason ? <Notice>{claimReason}</Notice> : <button type="button" className="primary-btn" onClick={() => onClaim(detail)}>Ajukan Klaim</button>)}
    </section>
  </div>
}

function ClaimList({ claims, busy, canManage, officers, sendMessage, decide }) {
  if (!claims.length) return <Empty text="Belum ada klaim." />
  return <div className="claim-list">{claims.map((claim) => <article className="claim-record" key={claim.id}>
    <div className="claim-summary"><b>{claim.claim_no || `Klaim ${claim.id.slice(0, 8)}`}</b><p>{claim.deskripsi_bukti}</p><small>{claim.nama_barang || claim.item_no || 'Barang terkait'}{claim.item_no ? ` · ${claim.item_no}` : ''}{canManage && claim.claimant_nama ? ` · pemohon ${claim.claimant_nama}` : ''}</small><Status value={claim.status} />
      {claim.rejection_reason && <Notice kind="error">Alasan penolakan: {claim.rejection_reason}</Notice>}
      {claim.status === 'Siap Diambil' && <div className="ticket-card"><b>Tiket pengambilan</b><p>Pemilik: {claim.claimant_nama || 'Akun Anda'}{claim.claimant_nim_nip ? ` · ${claim.claimant_nim_nip}` : ''}</p><p>Barang: {claim.nama_barang || 'Barang terkait'} · {claim.item_no}</p><p>Lokasi: {claim.pickup_location}</p><p>Petugas: {claim.pickup_officer_nama || 'Petugas terkait'}</p>{claim.ticket_code && <code>{claim.ticket_code}</code>}<small>Kode berlaku sekali. Tunjukkan kepada petugas yang ditugaskan.</small></div>}
      {claim.bukti_available && <ClaimEvidence claimId={claim.id} />}
    </div>
    <ClaimConversation claim={claim} canManage={canManage} busy={busy} sendMessage={sendMessage} />
    {canManage && claim.status === 'Diajukan' && <ClaimDecisionForm claim={claim} officers={officers} busy={busy} decide={decide} />}
  </article>)}</div>
}

function ClaimConversation({ claim, canManage, busy, sendMessage }) {
  const [messages, setMessages] = useState([])
  const [error, setError] = useState('')
  const load = async () => { try { const { data } = await api.get(`/lost-found/claims/${claim.id}/messages`); setMessages(data || []); setError('') } catch (err) { setError(getErrorMessage(err)) } }
  useEffect(() => { load() }, [claim.id])
  const submit = async (event) => {
    event.preventDefault(); const form = event.currentTarget; const text = new FormData(form).get('message')
    const success = await sendMessage(claim.id, text)
    if (success) { form.reset(); await load() }
  }
  return <section className="claim-conversation"><h4>Percakapan pemohon-ADM</h4>{messages.map((message) => <div className={`claim-message ${message.author_role === 'ADM' ? 'staff' : ''}`} key={message.id}><b>{message.author_name}</b><small>{dateLabel(message.created_at)}</small><p>{message.message}</p></div>)}{error && <Notice kind="error">{error}</Notice>}<form className="inline-form" onSubmit={submit}><input name="message" maxLength="10000" required placeholder={canManage ? 'Balas atau minta informasi kepada pemohon' : 'Balas pesan administrator'} /><button className="secondary-btn" disabled={busy}>Kirim pesan</button></form></section>
}

function ClaimDecisionForm({ claim, officers, busy, decide }) {
  const [pickupLocation, setPickupLocation] = useState('')
  const [officerId, setOfficerId] = useState('')
  const [reason, setReason] = useState('')
  const submit = (decision) => decide(claim.id, decision === 'VERIFIED'
    ? { decision, pickup_location: pickupLocation, pickup_officer_id: officerId }
    : { decision, catatan: reason })
  return <section className="claim-actions" aria-label={`Keputusan klaim ${claim.claim_no || claim.id.slice(0, 8)}`}>
    <Field label="Lokasi pengambilan untuk pemilik"><input value={pickupLocation} onChange={(event) => setPickupLocation(event.target.value)} maxLength="240" placeholder="Contoh: Pos keamanan gerbang utama" /></Field>
    <Field label="Petugas penanggung jawab"><select value={officerId} onChange={(event) => setOfficerId(event.target.value)}><option value="">Pilih PTG aktif</option>{officers.map((officer) => <option key={officer.id} value={officer.id}>{officer.nama} · {officer.nim_nip}</option>)}</select></Field>
    <button className="primary-btn" disabled={busy || !pickupLocation.trim() || !officerId || officers.length === 0} onClick={() => submit('VERIFIED')}>Setujui & terbitkan tiket</button>
    {officers.length === 0 && <small>Tidak ada akun PTG aktif yang tersedia.</small>}
    <Field label="Alasan penolakan atau informasi yang diperlukan"><textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength="10000" rows="2" /></Field>
    <button className="secondary-btn" disabled={busy || !reason.trim()} onClick={() => submit('NEED_INFO')}>Minta informasi</button>
    <button className="secondary-btn" disabled={busy || !reason.trim()} onClick={() => submit('REJECTED')}>Tolak dengan alasan</button>
  </section>
}

function CustodyTaskList({ tasks, busy, confirm }) {
  if (!tasks.length) return <Empty text="Tidak ada tugas penitipan yang menunggu." />
  return <div className="claim-list">{tasks.map((task) => <CustodyTask key={task.id} task={task} busy={busy} confirm={confirm} />)}</div>
}

function CustodyTask({ task, busy, confirm }) {
  const submit = (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); confirm(task.id, { storage_location: form.get('storage_location'), catatan: form.get('catatan') || null }) }
  return <article className="custody-task"><div className="custody-task-info"><b>{task.item_no} · {task.nama_barang}</b><p>{task.kategori} · {task.lokasi}</p><Status value={task.status} /><p>{task.custody_mode === 'REPORTER_SECURED' ? 'Diamankan sementara pelapor; perlu dijemput.' : task.custody_mode === 'REPORTED_HANDED_TO_STAFF' ? `Pelapor menyatakan sudah menyerahkan kepada ${task.reported_staff_name} di ${task.reported_storage_location}; konfirmasi penerimaan diperlukan.` : 'Barang masih di lokasi penemuan; perlu diambil.'}</p><TaskPhoto itemId={task.id} /></div><form className="data-form compact" onSubmit={submit}><Field label="Lokasi penyimpanan resmi" required><input name="storage_location" maxLength="240" required /></Field><Field label="Catatan petugas"><input name="catatan" maxLength="10000" /></Field><button className="primary-btn" disabled={busy}>Konfirmasi barang diterima</button></form></article>
}

function TaskPhoto({ itemId }) {
  const [photo, setPhoto] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let objectUrl = ''
    setPhoto('')
    setFailed(false)
    api.get(`/lost-found/items/${itemId}/photo`, { responseType: 'blob' }).then(({ data }) => {
      if (!active) return
      objectUrl = URL.createObjectURL(data)
      setPhoto(objectUrl)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [itemId])
  if (photo && !failed) return <img className="task-photo" src={photo} alt="Foto barang temuan" onError={() => setFailed(true)} />
  return <div className="task-photo-fallback"><PackageSearch size={20} aria-hidden="true" /><span>Foto barang tidak tersedia.</span></div>
}

function PickupTaskList({ tasks }) {
  if (!tasks.length) return <Empty text="Belum ada tiket pengambilan yang ditugaskan kepada Anda." />
  return <div className="claim-list">{tasks.map((task) => <article key={task.id}><div><b>{task.claim_no} · {task.nama_barang}</b><p>{task.item_no} · {task.kategori}</p><Status value={task.status} /><small>Lokasi pengambilan: {task.pickup_location}</small></div></article>)}</div>
}

function PickupTicketForm({ busy, ticket, validate, handover }) {
  const submit = (event) => { event.preventDefault(); validate(new FormData(event.currentTarget).get('ticket_code')) }
  return <div>{!ticket ? <form className="inline-form" onSubmit={submit}><input name="ticket_code" required maxLength="96" placeholder="Pindai atau masukkan kode tiket" /><button className="primary-btn" disabled={busy}>Validasi tiket</button></form> : <section className="ticket-card"><h3>{ticket.claim_no} · {ticket.nama_barang}</h3><p>Pemilik: {ticket.claimant_nama} · {ticket.claimant_nim_nip}</p><p>Barang: {ticket.item_no} · {ticket.kategori}</p><p>Lokasi pengambilan: {ticket.pickup_location}</p><p>Petugas: {ticket.pickup_officer_nama}</p><label className="checkbox-field"><input type="checkbox" required form="handover-confirm" /> Saya telah mencocokkan identitas pemilik dengan data tiket.</label><form id="handover-confirm" onSubmit={(event) => { event.preventDefault(); handover() }}><button className="primary-btn" disabled={busy}>Konfirmasi penyerahan (sekali pakai)</button></form></section>}</div>
}

function ClaimEvidence({ claimId }) {
  const [image, setImage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => () => { if (image) URL.revokeObjectURL(image) }, [image])
  const toggle = async () => {
    if (image) { URL.revokeObjectURL(image); setImage(''); return }
    try { const { data } = await api.get(`/lost-found/claims/${claimId}/evidence`, { responseType: 'blob' }); setImage(URL.createObjectURL(data)); setError('') }
    catch (err) { setError(getErrorMessage(err)) }
  }
  return <div className="claim-evidence"><button className="text-button" onClick={toggle}>{image ? 'Sembunyikan bukti' : 'Lihat lampiran bukti'}</button>{error && <small className="inline-error">{error}</small>}{image && <img src={image} alt="Lampiran bukti klaim" />}</div>
}

function CategoryManagement({ categories, units, busy, create, remove }) {
  return <section className="panel category-management"><div className="panel-title"><div><h2>Kategori pengaduan</h2><p>Kelola pilihan kategori yang digunakan formulir MHS.</p></div></div><details><summary>Tambah kategori</summary><form className="field-row" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); create({ nama: form.get('nama'), prioritas_default: form.get('prioritas_default'), unit_default_id: form.get('unit_default_id') || null }) }}><Field label="Nama kategori" required><input name="nama" required maxLength="120" /></Field><Field label="Prioritas default" required><select name="prioritas_default" defaultValue="Normal"><option>Rendah</option><option>Normal</option><option>Tinggi</option><option>Darurat</option></select></Field><Field label="Unit default"><select name="unit_default_id" defaultValue=""><option value="">Belum ditentukan</option>{units.map((unit) => <option value={unit.id} key={unit.id}>{unit.nama}</option>)}</select></Field><button className="primary-btn" disabled={busy}>Simpan kategori</button></form></details><div className="category-list">{categories.map((category) => <div key={category.id}><span><b>{category.nama}</b><small>Prioritas default: {category.prioritas_default}</small></span><button className="secondary-btn" disabled={busy} onClick={() => remove(category.id)}>Hapus</button></div>)}{categories.length === 0 && <Empty text="Belum ada kategori. Tambahkan kategori untuk membuka formulir pengaduan." />}</div></section>
}

function UnitForm({ busy, onSubmit }) {
  return <details className="facility-create"><summary><Plus size={16} /> Tambah unit</summary><form className="data-form compact" onSubmit={async (event) => { event.preventDefault(); const form = event.currentTarget; const fields = Object.fromEntries(new FormData(form)); if (await onSubmit(fields)) form.reset() }}><div className="field-row"><Field label="Nama unit" required><input name="nama" required maxLength="160" /></Field><Field label="PIC"><input name="pic_nama" maxLength="160" /></Field></div><div className="field-row"><Field label="Email kontak"><input name="kontak_email" type="email" maxLength="254" /></Field><Field label="Nomor telepon"><input name="kontak_telp" maxLength="40" /></Field></div><button className="primary-btn" disabled={busy}>Simpan unit</button></form></details>
}

function FacilityForm({ units, buildings, faculties, programs, onSubmit, busy }) {
  const [facultyId, setFacultyId] = useState('')
  const [programId, setProgramId] = useState('')
  const submit = async (event) => { const form = event.currentTarget; if (await onSubmit(event)) { form.reset(); setFacultyId(''); setProgramId('') } }
  return <details className="facility-create"><summary><Plus size={16} /> Tambah fasilitas kampus</summary><form className="data-form compact" onSubmit={submit}>
    <div className="field-row"><Field label="Nama" required><input name="nama" required maxLength="180" /></Field><Field label="Kategori" required><input name="jenis" required maxLength="120" placeholder="Kesehatan, layanan mahasiswa, olahraga…" /></Field></div>
    <div className="field-row"><Field label="Lokasi / gedung" required><input name="gedung" required maxLength="120" /></Field><Field label="Lantai"><input name="lantai" maxLength="40" /></Field></div>
    <Field label="Deskripsi" required><textarea name="deskripsi_lokasi" required maxLength="10000" rows="2" /></Field>
    <div className="field-row"><Field label="Jam operasional"><input name="jam_operasional" maxLength="240" placeholder="Kosongkan bila belum diverifikasi" /></Field><Field label="Kontak"><input name="kontak" maxLength="500" /></Field></div>
    <div className="field-row"><Field label="Gedung terkait"><select name="building_id" defaultValue=""><option value="">Belum ditentukan</option>{buildings.map((row) => <option key={row.id} value={row.id}>{row.nama}</option>)}</select></Field><Field label="Fakultas terkait"><select name="faculty_id" value={facultyId} onChange={(event) => { setFacultyId(event.target.value); setProgramId('') }}><option value="">Tidak terkait</option>{faculties.map((row) => <option key={row.id} value={row.id}>{row.nama}</option>)}</select></Field><Field label="Program studi"><select name="study_program_id" value={programId} onChange={(event) => setProgramId(event.target.value)}><option value="">Tidak terkait</option>{programs.filter((row) => !facultyId || row.faculty_id === facultyId).map((row) => <option key={row.id} value={row.id}>{row.nama} ({row.jenjang})</option>)}</select></Field></div>
    <div className="field-row"><Field label="Foto URL resmi"><input name="foto_url" type="url" maxLength="2000" /></Field><Field label="Sumber data URL"><input name="source_url" type="url" maxLength="2000" required /></Field><Field label="Unit layanan"><select name="unit_id" defaultValue=""><option value="">Belum dikaitkan</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nama}</option>)}</select></Field></div>
    <button className="primary-btn" disabled={busy}>Simpan fasilitas</button>
  </form></details>
}

function FacilityCard({ facility, units = [], buildings = [], faculties = [], programs = [], isAdmin = false, busy = false, runAction = async () => false, reload = async () => {} }) {
  const [detail, setDetail] = useState(facility)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [error, setError] = useState('')
  const [imageFailed, setImageFailed] = useState(false)
  const image = detail?.foto_url !== undefined ? detail.foto_url : facility.foto_url

  useEffect(() => setImageFailed(false), [image])

  const loadDetail = async () => {
    if (detail?.guides) return detail
    setLoadingDetail(true)
    try {
      const { data } = await api.get(`/directory/facilities/${facility.id}`)
      setDetail(data)
      setError('')
      return data
    } catch (requestError) {
      setError(getErrorMessage(requestError))
      return null
    } finally {
      setLoadingDetail(false)
    }
  }

  const toggleDetails = async () => {
    if (detailsOpen) { setDetailsOpen(false); return }
    setDetailsOpen(true)
    await loadDetail()
  }

  const toggleEdit = async () => {
    if (editOpen) { setEditOpen(false); return }
    const loaded = await loadDetail()
    if (loaded) setEditOpen(true)
  }

  const saveFacility = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    for (const key of ['unit_id','building_id','faculty_id','study_program_id','foto_url','kontak','source_url','latitude','longitude']) if (values[key] === '') values[key] = null
    for (const key of ['latitude','longitude']) if (values[key] !== null) values[key] = Number(values[key])
    values.is_active = values.is_active === 'true'
    const saved = await runAction(() => api.patch(`/directory/facilities/${facility.id}`, values), 'Fasilitas diperbarui.', async () => {
      await reload()
      const { data } = await api.get(`/directory/facilities/${facility.id}`)
      setDetail(data)
    })
    if (saved) setEditOpen(false)
  }

  const addGuide = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = Object.fromEntries(new FormData(form))
    const saved = await runAction(() => api.post(`/directory/facilities/${facility.id}/guides`, values), 'Panduan ditambahkan.', async () => {
      const { data } = await api.get(`/directory/facilities/${facility.id}`)
      setDetail(data)
    })
    if (saved) form.reset()
  }

  const removeFacility = async () => {
    const removed = await runAction(() => api.delete(`/directory/facilities/${facility.id}`), 'Fasilitas dihapus.', reload)
    if (removed) { setEditOpen(false); setDetailsOpen(false) }
  }

  return <article className="facility-card" id={`directory-facility-${facility.id}`}>
    <div className="facility-main">
      <div className="facility-image">{image && !imageFailed ? <img src={image} alt={`Foto ${facility.nama}`} loading="lazy" onError={() => setImageFailed(true)} /> : <Building2 size={22} aria-hidden="true" />}</div>
      <div className="facility-info">
        <span>{facility.jenis}</span>
        <h3>{facility.nama}</h3>
        <p>{facility.building_nama || facility.gedung}{facility.lantai ? ` · Lantai ${facility.lantai}` : ''}</p>
        {(facility.faculty_nama || facility.program_nama) && <small>{[facility.faculty_nama, facility.program_nama].filter(Boolean).join(' · ')}</small>}
        <div className="catalog-relations">{facility.building_id && <a href={`#directory-buildings-${facility.building_id}`}>{facility.building_nama || 'Gedung terkait'}</a>}{facility.faculty_id && <a href={`#directory-faculties-${facility.faculty_id}`}>{facility.faculty_nama || 'Fakultas terkait'}</a>}{facility.study_program_id && <a href={`#directory-programs-${facility.study_program_id}`}>{facility.program_nama || 'Program studi terkait'}</a>}</div>
        {facility.unit_nama && <small>{facility.unit_nama}</small>}
        {facility.is_active === false && <small>Nonaktif (arsip)</small>}
        <VerificationBadge value={facility.verification_status} />
      </div>
    </div>
    <div className="facility-controls">
      <div className={`facility-actions ${isAdmin ? 'managed' : ''}`}>
        <button type="button" className="text-button" aria-expanded={detailsOpen} onClick={toggleDetails}>{detailsOpen ? 'Tutup detail' : 'Detail & panduan'}</button>
        {isAdmin && <button type="button" className="text-button" aria-expanded={editOpen} onClick={toggleEdit}>{editOpen ? 'Tutup pengelolaan' : 'Kelola fasilitas'}</button>}
      </div>
      {error && <small className="inline-error">{error}</small>}
      {loadingDetail && <p className="subtle">Memuat informasi fasilitas…</p>}
      {detailsOpen && detail?.guides && <FacilityReadView detail={detail} />}
      {editOpen && isAdmin && <section className="facility-management" aria-label={`Kelola ${facility.nama}`}>
        <div className="facility-management-heading"><h4>Edit informasi fasilitas</h4><button type="button" className="text-button" onClick={() => setEditOpen(false)}>Batalkan</button></div>
        <form className="data-form compact facility-edit-form" onSubmit={saveFacility}>
          <Field label="Nama"><input name="nama" defaultValue={detail.nama || facility.nama} maxLength="180" /></Field>
          <Field label="Jenis"><input name="jenis" defaultValue={detail.jenis || facility.jenis} maxLength="120" /></Field>
          <Field label="Gedung / lokasi"><input name="gedung" defaultValue={detail.gedung || facility.gedung} maxLength="120" /></Field>
          <Field label="Lantai"><input name="lantai" defaultValue={detail.lantai || ''} maxLength="40" /></Field>
          <Field label="Deskripsi"><textarea name="deskripsi_lokasi" defaultValue={detail.deskripsi_lokasi || ''} maxLength="10000" /></Field>
          <Field label="Jam operasional"><input name="jam_operasional" defaultValue={detail.jam_operasional || ''} maxLength="240" /></Field>
          <Field label="Kontak"><input name="kontak" defaultValue={detail.kontak || ''} maxLength="500" /></Field>
          <Field label="Unit"><select name="unit_id" defaultValue={detail.unit_id || ''}><option value="">Tidak terkait</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nama}</option>)}</select></Field>
          <Field label="Gedung terkait"><select name="building_id" defaultValue={detail.building_id || ''}><option value="">Belum ditentukan</option>{buildings.map((row) => <option key={row.id} value={row.id}>{row.nama}</option>)}</select></Field>
          <Field label="Fakultas"><select name="faculty_id" defaultValue={detail.faculty_id || ''}><option value="">Tidak terkait</option>{faculties.map((row) => <option key={row.id} value={row.id}>{row.nama}</option>)}</select></Field>
          <Field label="Program studi"><select name="study_program_id" defaultValue={detail.study_program_id || ''}><option value="">Tidak terkait</option>{programs.map((row) => <option key={row.id} value={row.id}>{row.nama} ({row.jenjang})</option>)}</select></Field>
          <Field label="Foto URL"><input name="foto_url" type="url" defaultValue={detail.foto_url || ''} maxLength="2000" /></Field>
          <Field label="Sumber URL"><input name="source_url" type="url" defaultValue={detail.source_url || ''} maxLength="2000" /></Field>
          <Field label="Status verifikasi"><select name="verification_status" defaultValue={detail.verification_status || 'NEEDS_REVIEW'}><option value="NEEDS_REVIEW">Perlu verifikasi</option><option value="VERIFIED">Terverifikasi</option></select></Field>
          <Field label="Status tayang"><select name="is_active" defaultValue={String(detail.is_active ?? true)}><option value="true">Aktif</option><option value="false">Nonaktif</option></select></Field>
          <Field label="Latitude"><input name="latitude" type="number" step="any" defaultValue={detail.latitude ?? ''} /></Field>
          <Field label="Longitude"><input name="longitude" type="number" step="any" defaultValue={detail.longitude ?? ''} /></Field>
          <button className="primary-btn" disabled={busy}>Simpan perubahan</button>
        </form>
        <form className="data-form compact facility-guide-form" onSubmit={addGuide}><h4>Tambah panduan</h4><Field label="Judul"><input name="judul" required maxLength="200" /></Field><Field label="Langkah"><textarea name="langkah" required maxLength="20000" /></Field><button className="secondary-btn" disabled={busy}>Simpan panduan</button></form>
        <button type="button" className="text-button danger-text facility-remove" disabled={busy} onClick={removeFacility}>Hapus fasilitas</button>
      </section>}
    </div>
  </article>
}

function FacilityReadView({ detail }) {
  const location = [detail.building_nama || detail.gedung, detail.lantai ? `Lantai ${detail.lantai}` : null].filter(Boolean).join(' · ')
  const fields = [
    ['Kategori', detail.jenis], ['Lokasi', location], ['Fakultas', detail.faculty_nama],
    ['Program studi', detail.program_nama], ['Unit layanan', detail.unit_nama],
    ['Deskripsi', detail.deskripsi_lokasi], ['Jam operasional', detail.jam_operasional],
    ['Kontak', detail.kontak], ['Status verifikasi', detail.verification_status === 'VERIFIED' ? 'Terverifikasi' : detail.verification_status === 'NEEDS_REVIEW' ? 'Perlu verifikasi' : detail.verification_status],
    ['Status tayang', detail.is_active === true ? 'Aktif' : detail.is_active === false ? 'Nonaktif' : null],
  ].filter(([, value]) => value !== null && value !== undefined && value !== '')
  return <section className="facility-detail" aria-label={`Detail ${detail.nama}`}>
    <h4>{detail.nama}</h4>
    <dl className="facility-detail-list">{fields.map(([label, value]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>
    {detail.foto_url && <a href={detail.foto_url} target="_blank" rel="noreferrer">Lihat foto fasilitas</a>}
    {detail.source_url && <a href={detail.source_url} target="_blank" rel="noreferrer">Sumber resmi</a>}
    {detail.latitude != null && detail.longitude != null && <a href={`https://www.openstreetmap.org/?mlat=${detail.latitude}&mlon=${detail.longitude}#map=18/${detail.latitude}/${detail.longitude}`} target="_blank" rel="noreferrer">Lihat peta</a>}
    <div className="facility-guides"><h4>Panduan</h4>{detail.guides?.length ? detail.guides.map((guide) => <details key={guide.id}><summary>{guide.judul}</summary><p>{guide.langkah}</p></details>) : <p className="subtle">Belum ada panduan tersedia.</p>}</div>
  </section>
}
function VerificationBadge({ value }) { return <small className={`verification-badge ${value === 'VERIFIED' ? 'verified' : ''}`}>{value === 'VERIFIED' ? 'Terverifikasi sumber' : 'Perlu verifikasi'}</small> }

function CatalogSection({ title, kind, entries, faculties = [], programs = [], buildings = [], laboratories = [], isAdmin, busy, runAction, reload }) {
  const route = `/directory/${kind}`
  const submit = async (event, id) => {
    event.preventDefault(); const form = event.currentTarget; const raw = Object.fromEntries(new FormData(form));
    for (const key of ['building_id','faculty_id','study_program_id','foto_url','source_url','nomor']) if (raw[key] === '') raw[key] = null
    for (const key of ['latitude','longitude']) raw[key] = raw[key] === '' || raw[key] === undefined ? null : Number(raw[key])
    if (raw.is_active !== undefined) raw.is_active = raw.is_active === 'true'
    raw.verification_status ||= 'NEEDS_REVIEW'
    const action = id ? api.patch(`${route}/${id}`, raw) : api.post(route, raw)
    const ok = await runAction(() => action, id ? 'Data direktori diperbarui.' : 'Data direktori ditambahkan.', reload); if (ok && !id) form.reset()
  }
  return <section className="panel directory-catalog" id={`directory-${kind}`}><div className="panel-title"><div><h2>{title}</h2><p>{entries.length} entri aktif/tersimpan</p></div></div>
    {isAdmin && <details className="facility-create"><summary><Plus size={16} /> Tambah {title.toLowerCase()}</summary><CatalogForm kind={kind} faculties={faculties} programs={programs} buildings={buildings} busy={busy} onSubmit={(event) => submit(event)} /> </details>}
    <div className="catalog-grid">{entries.map((entry) => <article className="catalog-card" id={`directory-${kind}-${entry.id}`} key={entry.id}>{entry.foto_url && <img src={entry.foto_url} alt={`Foto ${entry.nama}`} loading="lazy" />}<b>{kind === 'buildings' && entry.nomor ? `Gedung ${entry.nomor} · ` : ''}{entry.nama}</b><small>{entry.faculty_nama || entry.program_nama || entry.building_nama || entry.kode || entry.jenjang || entry.jenis || ''}</small><CatalogRelations kind={kind} entry={entry} programs={programs} faculties={faculties} buildings={buildings} laboratories={laboratories} />{entry.kontak && <small>Kontak: {entry.kontak}</small>}{entry.deskripsi && <small>{entry.deskripsi}</small>}<VerificationBadge value={entry.verification_status} />{entry.source_url && <a href={entry.source_url} target="_blank" rel="noreferrer">Sumber resmi</a>}{entry.latitude != null && entry.longitude != null && <a href={`https://www.openstreetmap.org/?mlat=${entry.latitude}&mlon=${entry.longitude}#map=18/${entry.latitude}/${entry.longitude}`} target="_blank" rel="noreferrer">Peta</a>}{entry.is_active === false && <small>Nonaktif</small>}{isAdmin && <><details><summary>Edit</summary><CatalogForm kind={kind} value={entry} faculties={faculties} programs={programs} buildings={buildings} busy={busy} onSubmit={(event) => submit(event, entry.id)} /></details><button className="text-button danger-text" disabled={busy} onClick={() => runAction(() => api.delete(`${route}/${entry.id}`), 'Entri direktori dihapus.', reload)}>Hapus</button></>}</article>)}{entries.length === 0 && <Empty text="Belum ada data." />}</div>
  </section>
}

function CatalogRelations({ kind, entry, programs, faculties, buildings, laboratories }) {
  let links = []
  if (kind === 'buildings') links = programs.filter((row) => row.building_id === entry.id).map((row) => ({ id: row.id, type: 'programs', name: `${row.nama} (${row.jenjang})` }))
  if (kind === 'faculties') links = programs.filter((row) => row.faculty_id === entry.id).map((row) => ({ id: row.id, type: 'programs', name: `${row.nama} (${row.jenjang})` }))
  if (kind === 'programs') links = [...(entry.building_id ? [{ id: entry.building_id, type: 'buildings', name: entry.building_nama || 'Gedung terkait' }] : []), ...laboratories.filter((row) => row.study_program_id === entry.id).map((row) => ({ id: row.id, type: 'laboratories', name: row.nama }))]
  if (kind === 'laboratories') links = [...(entry.study_program_id ? [{ id: entry.study_program_id, type: 'programs', name: entry.program_nama || 'Program terkait' }] : []), ...(entry.building_id ? [{ id: entry.building_id, type: 'buildings', name: entry.building_nama || 'Gedung terkait' }] : [])]
  if (!links.length) return null
  return <div className="catalog-relations"><small>Terkait:</small>{links.map((link) => <a key={`${link.type}-${link.id}`} href={`#directory-${link.type}-${link.id}`}>{link.name}</a>)}</div>
}

function CatalogForm({ kind, value = {}, faculties, programs, buildings, busy, onSubmit }) {
  const optional = Boolean(value.id)
  return <form className="data-form compact catalog-form" onSubmit={onSubmit}>
    {kind === 'faculties' && <Field label="Kode fakultas" required><input name="kode" defaultValue={value.kode || ''} required maxLength="20" /></Field>}
    <Field label="Nama" required><input name="nama" defaultValue={value.nama || ''} required maxLength="200" /></Field>
    {kind === 'buildings' && <Field label="Nomor gedung"><input name="nomor" defaultValue={value.nomor || ''} maxLength="40" /></Field>}
    {kind === 'programs' && <><Field label="Fakultas" required><select name="faculty_id" defaultValue={value.faculty_id || ''} required><option value="">Pilih fakultas</option>{faculties.map((row) => <option value={row.id} key={row.id}>{row.nama}</option>)}</select></Field><Field label="Jenjang" required><select name="jenjang" defaultValue={value.jenjang || 'S1'}><option>S1</option><option>S2</option><option>S3</option><option>OTHER</option></select></Field></>}
    {kind === 'laboratories' && <><Field label="Program studi"><select name="study_program_id" defaultValue={value.study_program_id || ''}><option value="">Belum ditentukan</option>{programs.map((row) => <option value={row.id} key={row.id}>{row.nama} ({row.jenjang})</option>)}</select></Field><Field label="Jenis" required><select name="jenis" defaultValue={value.jenis || 'LABORATORIUM'}><option>LABORATORIUM</option><option>STUDIO</option><option>WORKSHOP</option><option>LAINNYA</option></select></Field></>}
    {['programs','laboratories'].includes(kind) && <Field label="Gedung"><select name="building_id" defaultValue={value.building_id || ''}><option value="">Belum terverifikasi</option>{buildings.map((row) => <option value={row.id} key={row.id}>{row.nama}</option>)}</select></Field>}
    <Field label="Deskripsi"><textarea name="deskripsi" defaultValue={value.deskripsi || ''} maxLength="10000" /></Field><Field label="Kontak"><input name="kontak" defaultValue={value.kontak || ''} maxLength="500" /></Field><Field label="Foto URL"><input type="url" name="foto_url" defaultValue={value.foto_url || ''} maxLength="2000" /></Field><Field label="Sumber URL"><input type="url" name="source_url" defaultValue={value.source_url || ''} maxLength="2000" /></Field>
    {kind === 'buildings' && <><Field label="Latitude"><input type="number" step="any" name="latitude" defaultValue={value.latitude ?? ''} /></Field><Field label="Longitude"><input type="number" step="any" name="longitude" defaultValue={value.longitude ?? ''} /></Field></>}
    <Field label="Status verifikasi"><select name="verification_status" defaultValue={value.verification_status || 'NEEDS_REVIEW'}><option value="NEEDS_REVIEW">Perlu verifikasi</option><option value="VERIFIED">Terverifikasi</option></select></Field>{optional && <Field label="Status tayang"><select name="is_active" defaultValue={String(value.is_active ?? true)}><option value="true">Aktif</option><option value="false">Nonaktif</option></select></Field>}
    <button className="primary-btn" disabled={busy}>{optional ? 'Simpan perubahan' : 'Tambah entri'}</button>
  </form>
}

function UnitCard({ unit, isAdmin, busy, runAction, reload }) {
  const update = async (event) => { event.preventDefault(); const form = event.currentTarget; const values = Object.fromEntries(new FormData(form)); const result = await runAction(() => api.patch(`/directory/units/${unit.id}`, values), 'Unit diperbarui.', reload); if (result) form.reset() }
  return <article className="unit-card"><Building2 size={19} /><div><b>{unit.nama}</b><small>{unit.pic_nama || 'Unit layanan'}</small>{unit.kontak_email && <a href={`mailto:${unit.kontak_email}`}>{unit.kontak_email}</a>}{unit.kontak_telp && <a href={`tel:${unit.kontak_telp}`}>{unit.kontak_telp}</a>}{isAdmin && <details><summary>Kelola unit</summary><form className="data-form compact" onSubmit={update}><Field label="Nama"><input name="nama" defaultValue={unit.nama} maxLength="160" /></Field><Field label="PIC"><input name="pic_nama" defaultValue={unit.pic_nama || ''} maxLength="160" /></Field><Field label="Email"><input name="kontak_email" type="email" defaultValue={unit.kontak_email || ''} maxLength="254" /></Field><Field label="Telepon"><input name="kontak_telp" defaultValue={unit.kontak_telp || ''} maxLength="40" /></Field><button className="primary-btn" disabled={busy}>Simpan</button></form><button className="text-button danger-text" disabled={busy} onClick={() => runAction(() => api.delete(`/directory/units/${unit.id}`), 'Unit dihapus.', reload)}>Hapus unit</button></details>}</div></article>
}

function UserTable({ users, units = [], busy, update }) {
  if (!users.length) return <Empty text="Tidak ada akun pengguna." />
  return <div className="responsive-table"><table><thead><tr><th>NIM/NIP</th><th>Nama</th><th>Email</th><th>Peran</th><th>Unit petugas</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{users.map((account) => <tr key={account.id}><td>{account.nim_nip}</td><td>{account.nama}</td><td>{account.email}</td><td><select aria-label={`Peran ${account.nama}`} value={account.role} disabled={busy} onChange={(event) => update(account.id, { role: event.target.value })}>{['MHS', 'DSN', 'PTG', 'ADM'].map((role) => <option key={role}>{role}</option>)}</select></td><td><select aria-label={`Unit ${account.nama}`} value={account.unit_id || ''} disabled={busy || account.role !== 'PTG'} onChange={(event) => update(account.id, { unit_id: event.target.value || null })}><option value="">Tanpa unit</option>{units.map((unit) => <option key={unit.id} value={unit.id}>{unit.nama}</option>)}</select></td><td><Status value={account.status} /></td><td><button className="secondary-btn" disabled={busy} onClick={() => update(account.id, { status: account.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}>{account.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>)}</tbody></table></div>
}

export default App
