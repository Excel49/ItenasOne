import React, { useMemo, useState } from 'react'
import {
  LayoutDashboard, ClipboardList, PackageSearch, MapPin, Bell, Settings,
  Search, Plus, ArrowUpRight, ArrowRight, Clock3, CheckCircle2, CircleAlert,
  Menu, X, ChevronDown, LogOut, UserRound, Building2, FileText, Filter,
  MoreHorizontal, CalendarDays, MessageSquareText, ShieldCheck, Sparkles,
  TrendingUp, CircleHelp, Headphones, Landmark, Mail, LockKeyhole, Eye,
  EyeOff, UploadCloud, MapPinned, Check, ChevronRight, Home, SearchCheck
} from 'lucide-react'
import { loginUser } from './api'

const initialTickets = [
  { id: 'CMP-2026-0142', title: 'Lampu koridor Gedung A mati', category: 'Fasilitas', date: '28 Nov 2026', status: 'Diproses', place: 'Gedung A · Lantai 2' },
  { id: 'CMP-2026-0138', title: 'Kebocoran keran toilet', category: 'Sanitasi', date: '26 Nov 2026', status: 'Selesai', place: 'Gedung C · Lantai 1' },
  { id: 'CMP-2026-0129', title: 'Kursi ruang kelas rusak', category: 'Fasilitas', date: '22 Nov 2026', status: 'Menunggu', place: 'Ruang 301' }
]
const navItems = [
  { label: 'Ringkasan', icon: LayoutDashboard },
  { label: 'Pengaduan', icon: ClipboardList },
  { label: 'Lost & Found', icon: PackageSearch },
  { label: 'Direktori', icon: MapPin }
]
const statusClass = (s) => s === 'Selesai' ? 'success' : s === 'Diproses' ? 'info' : 'warning'

function Brand({ small = false }) {
  return <div className="brand"><div className="brand-mark"><span>I</span><i /></div>{!small && <div className="brand-copy"><b>ITENAS <em>ONE</em></b><small>Campus Service Platform</small></div>}</div>
}

function Sidebar({ active, setActive, open, close, items }) {
  return <><div className={`sidebar-scrim ${open ? 'show' : ''}`} onClick={close} /><aside className={`sidebar ${open ? 'opened' : ''}`}>
    <div className="sidebar-top"><Brand /><button className="icon-btn mobile-close" onClick={close}><X size={19}/></button></div>
    <div className="workspace-label">MENU UTAMA</div>
    <nav>{items.map(({ label, icon: Icon }) => <button key={label} className={`nav-link ${active === label ? 'active' : ''}`} onClick={() => {setActive(label); close()}}><Icon size={18}/><span>{label}</span>{label === 'Pengaduan' && <span className="nav-count">3</span>}</button>)}</nav>
    <div className="sidebar-divider" />
    <div className="workspace-label">LAINNYA</div>
    <button className="nav-link" onClick={() => setActive('Bantuan')}><CircleHelp size={18}/><span>Pusat Bantuan</span></button>
    <button className="nav-link" onClick={() => setActive('Pengaturan')}><Settings size={18}/><span>Pengaturan</span></button>
    <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><Headphones size={17}/></div><b>Butuh bantuan?</b><p>Tim layanan siap membantu kebutuhanmu.</p><button onClick={() => setActive('Bantuan')}>Hubungi kami <ArrowRight size={14}/></button></div><div className="sidebar-foot">© 2026 ITENAS ONE <span>v1.0.0</span></div></div>
  </aside></>
}

function Header({ onMenu, page, user, onLogout }) {
  return <header className="topbar"><div className="topbar-left"><button className="icon-btn menu-toggle" onClick={onMenu}><Menu size={20}/></button><div className="breadcrumb"><span>Workspace</span><ChevronRight size={14}/><b>{page}</b></div></div><div className="topbar-right"><div className="search-box"><Search size={16}/><input placeholder="Cari layanan atau laporan..." /></div><button className="icon-btn notification-btn" aria-label="Notifikasi"><Bell size={19}/><i /></button><div className="top-divider"/><button className="profile-trigger"><div className="avatar">CM</div><div className="profile-meta"><b>{user?.nama || 'Pengguna'}</b><small>{user?.roleLabel || user?.role || 'Pengguna'}</small></div><ChevronDown size={15}/></button><button className="icon-btn" title="Keluar" onClick={onLogout}><LogOut size={17}/></button></div></header>
}

function StatCard({ icon: Icon, label, value, note, tone, trend }) {
  return <div className="stat-card"><div className="stat-head"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><span className="stat-period">30 hari terakhir</span></div><div className="stat-value">{value}</div><div className="stat-label">{label}</div><div className="stat-foot"><span className={trend ? 'trend' : 'muted'}>{trend && <TrendingUp size={13}/>} {note}</span></div></div>
}

function Dashboard({ tickets, setActive }) {
  return <div className="page-content">
    <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> KAMPUS DALAM SATU GENGGAMAN</div><h1>Selamat siang, Cepin!</h1><p>Kelola kebutuhan layanan kampusmu dengan lebih mudah melalui ITENAS ONE.</p></div><button className="primary-btn" onClick={() => setActive('Buat Pengaduan')}><Plus size={17}/> Buat Pengaduan</button></div>
    <div className="hero-banner"><div className="hero-copy"><span className="hero-tag">ITENAS ONE · CAMPUS SERVICES</span><h2>Semua layanan kampus,<br/><em>lebih dekat dan mudah.</em></h2><p>Sampaikan laporan, temukan informasi, dan pantau proses layanan dalam satu platform.</p><button className="hero-btn" onClick={() => setActive('Direktori')}>Jelajahi layanan <ArrowUpRight size={16}/></button></div><div className="hero-art"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-building"><Landmark size={88} strokeWidth={1.15}/></div><div className="floating-chip chip-one"><CheckCircle2 size={15}/> Layanan terhubung</div><div className="floating-chip chip-two"><Bell size={15}/> Update laporan</div><div className="art-dot dot-one"/><div className="art-dot dot-two"/></div></div>
    <div className="section-heading"><div><h3>Aktivitas layanan</h3><p>Pantau ringkasan laporan dan aktivitasmu.</p></div><button className="text-btn" onClick={() => setActive('Pengaduan')}>Lihat semua <ArrowRight size={15}/></button></div>
    <div className="stats-grid"><StatCard icon={FileText} label="Total Pengaduan" value="08" note="+2 laporan bulan ini" trend tone="blue"/><StatCard icon={Clock3} label="Sedang Diproses" value="03" note="Dalam penanganan" tone="orange"/><StatCard icon={CheckCircle2} label="Selesai Ditangani" value="05" note="Tuntas ditangani" tone="green"/><StatCard icon={PackageSearch} label="Aktivitas Lost & Found" value="02" note="1 barang ditemukan" tone="purple"/></div>
    <div className="content-grid"><section className="panel tickets-panel"><div className="panel-heading"><div><h3>Pengaduan terbaru</h3><p>Perkembangan laporan yang kamu kirimkan.</p></div><button className="icon-btn" aria-label="Lainnya"><MoreHorizontal size={19}/></button></div><div className="ticket-list">{tickets.slice(0,3).map(t => <div className="ticket-row" key={t.id}><div className="ticket-symbol"><ClipboardList size={18}/></div><div className="ticket-main"><b>{t.title}</b><small>{t.id} <span>·</span> {t.date}</small></div><span className={`status-pill ${statusClass(t.status)}`}>{t.status}</span><button className="row-arrow" aria-label="Detail"><ChevronRight size={17}/></button></div>)}</div><button className="panel-link" onClick={() => setActive('Pengaduan')}>Lihat seluruh pengaduan <ArrowRight size={15}/></button></section>
    <section className="panel quick-panel"><div className="panel-heading"><div><h3>Akses cepat</h3><p>Layanan yang sering digunakan.</p></div></div><div className="quick-list"><button onClick={() => setActive('Buat Pengaduan')}><span className="quick-icon qi-blue"><MessageSquareText size={18}/></span><span><b>Buat pengaduan</b><small>Laporkan kendala fasilitas</small></span><ChevronRight size={17}/></button><button onClick={() => setActive('Lost & Found')}><span className="quick-icon qi-orange"><PackageSearch size={18}/></span><span><b>Lost & Found</b><small>Barang hilang dan temuan</small></span><ChevronRight size={17}/></button><button onClick={() => setActive('Direktori')}><span className="quick-icon qi-green"><MapPinned size={18}/></span><span><b>Direktori kampus</b><small>Temukan fasilitas kampus</small></span><ChevronRight size={17}/></button></div></section></div>
    <div className="bottom-note"><ShieldCheck size={17}/><span><b>Informasi akun terlindungi.</b> Gunakan ITENAS ONE sesuai kebutuhan layanan kampus.</span><ArrowUpRight size={15}/></div>
  </div>
}

function Complaints({ tickets, setTickets, setActive }) {
  const [query, setQuery] = useState('')
  const filtered = tickets.filter(t => `${t.id} ${t.title} ${t.status}`.toLowerCase().includes(query.toLowerCase()))
  return <div className="page-content"><div className="page-title-row"><div><div className="eyebrow">LAYANAN PENGADUAN</div><h1>Pengaduan Saya</h1><p>Kelola dan pantau seluruh laporan fasilitas kampusmu.</p></div><button className="primary-btn" onClick={() => setActive('Buat Pengaduan')}><Plus size={17}/> Buat Pengaduan</button></div><div className="mini-stats"><div><b>{tickets.length.toString().padStart(2,'0')}</b><span>Total laporan</span></div><div><b>{tickets.filter(t=>t.status==='Diproses').length.toString().padStart(2,'0')}</b><span>Diproses</span></div><div><b>{tickets.filter(t=>t.status==='Selesai').length.toString().padStart(2,'0')}</b><span>Selesai</span></div></div><section className="panel table-panel"><div className="table-toolbar"><div className="search-box table-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari nomor tiket atau judul..." /></div><button className="secondary-btn"><Filter size={15}/> Filter</button></div><div className="table-wrap"><table><thead><tr><th>Nomor tiket</th><th>Judul laporan</th><th>Lokasi</th><th>Tanggal</th><th>Status</th><th></th></tr></thead><tbody>{filtered.map(t=><tr key={t.id}><td className="ticket-id">{t.id}</td><td><b>{t.title}</b><small>{t.category}</small></td><td>{t.place}</td><td>{t.date}</td><td><span className={`status-pill ${statusClass(t.status)}`}>{t.status}</span></td><td><button className="row-arrow"><ChevronRight size={17}/></button></td></tr>)}</tbody></table>{filtered.length===0&&<div className="empty-state">Tidak ada laporan yang cocok dengan pencarian.</div>}</div></section></div>
}

function CreateComplaint({ onBack, onSubmit }) {
  const [form, setForm] = useState({ title:'', category:'Fasilitas', location:'', description:'' })
  const update = (key,value)=>setForm({...form,[key]:value})
  return <div className="page-content form-page"><button className="back-link" onClick={onBack}>‹ Kembali ke pengaduan</button><div className="page-title-row"><div><div className="eyebrow">FORMULIR LAYANAN</div><h1>Buat Pengaduan</h1><p>Sampaikan kendala yang kamu temukan di lingkungan kampus.</p></div></div><div className="form-layout"><section className="panel form-panel"><div className="form-section-title"><div className="step-number">01</div><div><b>Informasi pengaduan</b><small>Lengkapi informasi laporan dengan jelas.</small></div></div><label>Judul laporan <span>*</span><input value={form.title} onChange={e=>update('title',e.target.value)} placeholder="Contoh: Lampu ruang kelas tidak menyala"/></label><label>Kategori laporan <span>*</span><select value={form.category} onChange={e=>update('category',e.target.value)}><option>Fasilitas</option><option>Kebersihan</option><option>Sanitasi</option><option>Keamanan</option><option>Lainnya</option></select></label><label>Lokasi kejadian <span>*</span><input value={form.location} onChange={e=>update('location',e.target.value)} placeholder="Contoh: Gedung A, lantai 2, ruang 201"/></label><label>Deskripsi <span>*</span><textarea rows="5" value={form.description} onChange={e=>update('description',e.target.value)} placeholder="Jelaskan kondisi atau kendala yang kamu temukan..."/></label><div className="upload-box"><UploadCloud size={22}/><b>Tambahkan foto pendukung</b><small>Fitur unggah akan dihubungkan pada integrasi backend.</small></div><div className="form-actions"><button className="secondary-btn" onClick={onBack}>Batal</button><button className="primary-btn" onClick={()=>onSubmit(form)} disabled={!form.title||!form.location||!form.description}>Kirim Pengaduan <ArrowRight size={16}/></button></div></section><aside className="form-aside"><div className="aside-info"><div className="aside-icon"><ShieldCheck size={20}/></div><b>Data laporan yang baik</b><p>Berikan lokasi yang spesifik dan deskripsi yang jelas agar petugas dapat memahami kendala.</p></div><div className="aside-info pale"><div className="aside-icon"><Clock3 size={20}/></div><b>Pantau perkembangan</b><p>Setelah laporan dikirim, nomor tiket digunakan untuk memantau status penanganan.</p></div></aside></div></div>
}

function LostFound() {
  const [tab,setTab]=useState('Semua')
  const items=[{name:'Botol minum hitam',type:'Ditemukan',place:'Perpustakaan',date:'28 Nov 2026',color:'dark',symbol:'B'},{name:'Kartu mahasiswa',type:'Ditemukan',place:'Area parkir timur',date:'27 Nov 2026',color:'blue',symbol:'K'},{name:'Earbuds putih',type:'Kehilangan',place:'Gedung C',date:'26 Nov 2026',color:'light',symbol:'E'}]
  const list=items.filter(x=>tab==='Semua'||x.type===tab)
  return <div className="page-content"><div className="page-title-row"><div><div className="eyebrow">LAYANAN BARANG</div><h1>Lost & Found</h1><p>Temukan barang yang hilang atau bantu kembalikan barang temuan.</p></div><button className="primary-btn"><Plus size={17}/> Buat Laporan</button></div><div className="lost-hero"><div><span className="hero-tag">SALING BANTU DI LINGKUNGAN KAMPUS</span><h2>Barang hilang? <em>Mari temukan kembali.</em></h2><p>Lihat daftar barang temuan atau sampaikan informasi barang yang kamu cari.</p></div><div className="lost-illustration"><PackageSearch size={74} strokeWidth={1.2}/></div></div><div className="section-heading"><div><h3>Daftar barang</h3><p>Informasi barang hilang dan temuan.</p></div><div className="tabs">{['Semua','Ditemukan','Kehilangan'].map(t=><button className={tab===t?'selected':''} onClick={()=>setTab(t)} key={t}>{t}</button>)}</div></div><div className="lost-grid">{list.map((x,i)=><div className="lost-card" key={i}><div className={`lost-image ${x.color}`}><span>{x.symbol}</span><small>{x.type}</small></div><div className="lost-card-body"><b>{x.name}</b><span><MapPin size={13}/>{x.place}</span><small><CalendarDays size={13}/>{x.date}</small><button className="text-btn">Lihat detail <ArrowRight size={14}/></button></div></div>)}</div></div>
}

function Directory() {
  const [query,setQuery]=useState('')
  const entries=[['Perpustakaan','Akademik & Pembelajaran','Gedung A · Lantai 1','BookOpen'],['Biro Administrasi Akademik','Administrasi','Gedung Rektorat','Building2'],['Klinik ITENAS','Kesehatan','Area kampus utama','HeartPulse'],['Pusat Teknologi Informasi','Teknologi Informasi','Gedung C · Lantai 2','Monitor'],['Masjid','Fasilitas Umum','Area tengah kampus','Landmark'],['Student Center','Kemahasiswaan','Gedung Student Center','Users']]
  const filtered=entries.filter(x=>x.join(' ').toLowerCase().includes(query.toLowerCase()))
  return <div className="page-content"><div className="page-title-row"><div><div className="eyebrow">INFORMASI KAMPUS</div><h1>Direktori Kampus</h1><p>Temukan fasilitas dan layanan yang tersedia di lingkungan ITENAS.</p></div></div><div className="directory-search"><Search size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari fasilitas, unit, atau layanan..."/><span>⌘ K</span></div><div className="directory-cats"><button className="selected">Semua layanan</button><button>Akademik</button><button>Fasilitas umum</button><button>Kesehatan</button><button>Administrasi</button></div><div className="directory-grid">{filtered.map((x,i)=><div className="directory-card" key={i}><div className="directory-icon"><Building2 size={21}/></div><div className="directory-card-content"><span>{x[1]}</span><b>{x[0]}</b><small><MapPin size={13}/>{x[2]}</small></div><button className="row-arrow"><ArrowUpRight size={17}/></button></div>)}</div>{filtered.length===0&&<div className="empty-state">Fasilitas tidak ditemukan.</div>}</div>
}

const roleMenus = {
  MHS: navItems,
  DSN: [
    { label: 'Ringkasan', icon: LayoutDashboard },
    { label: 'Pemantauan Laporan', icon: ClipboardList },
    { label: 'Lost & Found', icon: PackageSearch },
    { label: 'Direktori', icon: MapPin },
  ],
  PTG: [
    { label: 'Ringkasan', icon: LayoutDashboard },
    { label: 'Antrean Pengaduan', icon: ClipboardList },
    { label: 'Lost & Found', icon: PackageSearch },
    { label: 'Direktori', icon: MapPin },
  ],
  ADM: [
    { label: 'Ringkasan', icon: LayoutDashboard },
    { label: 'Manajemen Pengaduan', icon: ClipboardList },
    { label: 'Lost & Found', icon: PackageSearch },
    { label: 'Direktori', icon: MapPin },
    { label: 'Manajemen Pengguna', icon: UserRound },
  ],
}

const roleConfig = {
  DSN: {
    label: 'Dosen', title: 'Pemantauan layanan kampus', subtitle: 'Pantau perkembangan layanan dan laporan yang relevan dengan unit Anda.',
    cards: [['Laporan dipantau','12','Laporan dalam pemantauan'],['Menunggu tindak lanjut','04','Perlu perhatian'],['Sedang diproses','06','Dalam penanganan'],['Selesai','02','Telah ditangani']],
    tasks: ['Lihat perkembangan laporan','Tinjau informasi layanan kampus','Akses direktori unit dan fasilitas'],
    rows: [['CMP-2026-0142','Lampu koridor Gedung A','Diproses'],['CMP-2026-0138','Kebocoran keran toilet','Selesai'],['CMP-2026-0129','Kursi ruang kelas rusak','Menunggu']],
  },
  PTG: {
    label: 'Petugas', title: 'Pusat penanganan layanan', subtitle: 'Kelola antrean laporan dan perbarui perkembangan penanganan.',
    cards: [['Antrean masuk','08','Laporan menunggu'],['Sedang ditangani','05','Dalam penanganan'],['Perlu verifikasi','03','Menunggu pemeriksaan'],['Selesai hari ini','04','Laporan dituntaskan']],
    tasks: ['Periksa antrean pengaduan','Perbarui status penanganan','Kelola informasi barang temuan'],
    rows: [['CMP-2026-0142','Lampu koridor Gedung A','Diproses'],['CMP-2026-0145','AC ruang kelas tidak dingin','Menunggu'],['CMP-2026-0146','Kerusakan fasilitas toilet','Menunggu']],
  },
  ADM: {
    label: 'Administrator', title: 'Administrasi ITENAS ONE', subtitle: 'Pantau aktivitas platform dan kelola data layanan sesuai kewenangan administrator.',
    cards: [['Total pengguna','128','Data akun terdaftar'],['Total pengaduan','46','Seluruh laporan demo'],['Menunggu verifikasi','07','Perlu ditinjau'],['Selesai','31','Laporan selesai']],
    tasks: ['Kelola akun dan role pengguna','Pantau seluruh pengaduan','Tinjau data Lost & Found'],
    rows: [['CMP-2026-0142','Lampu koridor Gedung A','Diproses'],['CMP-2026-0145','AC ruang kelas tidak dingin','Menunggu'],['CMP-2026-0138','Kebocoran keran toilet','Selesai']],
  },
}

function RoleDashboard({ user, role, setActive }) {
  const cfg = roleConfig[role]
  if (!cfg) return <Dashboard tickets={initialTickets} setActive={setActive}/>
  return <div className="page-content">
    <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> WORKSPACE {cfg.label.toUpperCase()}</div><h1>Selamat datang, {user?.nama || cfg.label}!</h1><p>{cfg.subtitle}</p></div></div>
    <div className="role-banner"><div><span className="hero-tag">ITENAS ONE · {cfg.label.toUpperCase()}</span><h2>{cfg.title}</h2><p>Informasi pada dashboard ini merupakan data demonstrasi untuk pengujian antarmuka.</p></div><div className="role-banner-icon"><ShieldCheck size={62}/></div></div>
    <div className="stats-grid">{cfg.cards.map((c,i)=><div className="stat-card" key={c[0]}><div className="stat-head"><div className={`stat-icon ${['blue','orange','green','purple'][i]}`}><FileText size={19}/></div><span className="stat-period">Data demo</span></div><div className="stat-value">{c[1]}</div><div className="stat-label">{c[0]}</div><div className="stat-foot"><span className="muted">{c[2]}</span></div></div>)}</div>
    <div className="content-grid"><section className="panel"><div className="panel-heading"><div><h3>Aktivitas laporan</h3><p>Contoh data untuk pratinjau dashboard.</p></div><button className="text-btn" onClick={()=>setActive(role==='PTG'?'Antrean Pengaduan':role==='ADM'?'Manajemen Pengaduan':'Pemantauan Laporan')}>Buka daftar <ArrowRight size={14}/></button></div>{cfg.rows.map((r,i)=><div className="ticket-row" key={r[0]}><div className="ticket-symbol"><ClipboardList size={18}/></div><div className="ticket-main"><b>{r[1]}</b><small>{r[0]}</small></div><span className={`status-pill ${statusClass(r[2])}`}>{r[2]}</span></div>)}</section>
    <section className="panel"><div className="panel-heading"><div><h3>Akses cepat</h3><p>Menu sesuai peran {cfg.label.toLowerCase()}.</p></div></div><div className="quick-list">{cfg.tasks.map((t,i)=><button key={t} onClick={()=>setActive(role==='PTG'?(i===0?'Antrean Pengaduan':'Lost & Found'):role==='ADM'?(i===0?'Manajemen Pengguna':i===1?'Manajemen Pengaduan':'Lost & Found'):(i===0?'Pemantauan Laporan':i===1?'Direktori':'Direktori'))}><span className="quick-icon qi-blue">{i===0?<ClipboardList size={18}/>:i===1?<FileText size={18}/>:<MapPin size={18}/>}</span><span><b>{t}</b><small>Buka halaman layanan</small></span><ChevronRight size={17}/></button>)}</div></section></div>
    <div className="bottom-note"><ShieldCheck size={17}/><span><b>Akses berbasis peran.</b> Data dan tindakan aktual mengikuti kebijakan hak akses ITENAS ONE.</span></div>
  </div>
}

function RoleListPage({ role, active }) {
  const [query,setQuery] = useState('')
  const title = active
  const rows = role === 'ADM' && active === 'Manajemen Pengguna'
    ? [['USR-001','Aulia Rahma','MHS','Aktif'],['USR-002','Dimas Pratama','DSN','Aktif'],['USR-003','Rizky Saputra','PTG','Aktif']]
    : [['CMP-2026-0142','Lampu koridor Gedung A','Fasilitas','Diproses'],['CMP-2026-0145','AC ruang kelas tidak dingin','Fasilitas','Menunggu'],['CMP-2026-0138','Kebocoran keran toilet','Sanitasi','Selesai']]
  const filtered = rows.filter(row=>row.join(' ').toLowerCase().includes(query.toLowerCase()))
  return <div className="page-content"><div className="page-title-row"><div><div className="eyebrow">WORKSPACE {role}</div><h1>{title}</h1><p>Daftar demonstrasi untuk pratinjau antarmuka. Data belum terhubung ke API layanan.</p></div></div><section className="panel table-panel"><div className="table-toolbar"><div className="search-box table-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari data..."/></div></div><div className="table-wrap"><table><thead><tr>{role==='ADM'&&active==='Manajemen Pengguna'?<><th>ID Pengguna</th><th>Nama</th><th>Role</th><th>Status</th></>:<><th>Nomor tiket</th><th>Judul laporan</th><th>Kategori</th><th>Status</th></>}</tr></thead><tbody>{filtered.map(row=><tr key={row[0]}>{row.map((cell,i)=><td key={i}>{i===3&&role!=='ADM'?<span className={`status-pill ${statusClass(cell)}`}>{cell}</span>:cell}</td>)}</tr>)}</tbody></table>{filtered.length===0&&<div className="empty-state">Data tidak ditemukan.</div>}</div></section></div>
}

function Login({ onLogin, loading, error }) {
  const [nim,setNim]=useState('')
  const [password,setPassword]=useState('')
  const [show,setShow]=useState(false)
  return <div className="login-screen"><div className="login-left"><div className="login-brand"><Brand/></div><div className="login-promo"><div className="eyebrow light"><Sparkles size={14}/> ONE CAMPUS, CONNECTED SERVICES</div><h1>Layanan kampus<br/>dalam <em>satu tempat.</em></h1><p>ITENAS ONE menghubungkanmu dengan layanan nonakademik kampus secara lebih mudah, cepat, dan terarah.</p><div className="login-feature"><span><Check size={15}/></span> Pengaduan fasilitas terintegrasi</div><div className="login-feature"><span><Check size={15}/></span> Informasi barang hilang dan temuan</div><div className="login-feature"><span><Check size={15}/></span> Direktori layanan kampus</div></div><div className="login-left-foot">© 2026 Institut Teknologi Nasional Bandung</div></div><div className="login-right"><div className="login-form-wrap"><div className="login-mobile-brand"><Brand/></div><div className="login-heading"><span>SELAMAT DATANG</span><h2>Masuk ke ITENAS ONE</h2><p>Gunakan akun yang telah terdaftar untuk melanjutkan.</p></div><form onSubmit={e=>{e.preventDefault();onLogin(nim,password)}}><label>NIM / NIP<input value={nim} onChange={e=>setNim(e.target.value)} placeholder="Masukkan NIM atau NIP" autoComplete="username"/></label><label>Kata sandi<div className="password-field"><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Masukkan kata sandi" autoComplete="current-password"/><button type="button" onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label><div className="login-options"><label className="remember"><input type="checkbox"/> Ingat saya</label><button type="button" className="text-btn">Lupa kata sandi?</button></div>{error&&<div className="error-message">{error}</div>}<button className="primary-btn login-submit" disabled={loading||!nim||!password}>{loading?'Memproses...':'Masuk'} <ArrowRight size={16}/></button></form><div className="login-divider"><span>AKSES LAYANAN</span></div><div className="login-help"><ShieldCheck size={16}/> Akun dan informasi pengguna dilindungi sesuai hak akses.</div><p className="login-foot">Belum memiliki akun? <button onClick={()=>alert('Pendaftaran akun akan mengikuti kebijakan dan alur registrasi ITENAS ONE.')}>Hubungi administrator</button></p></div></div></div>
}

export default function App() {
  const [active,setActive]=useState('Ringkasan')
  const [mobileOpen,setMobileOpen]=useState(false)
  const [tickets,setTickets]=useState(initialTickets)
  const [loggedIn,setLoggedIn]=useState(false)
  const [loading,setLoading]=useState(false)
  const [loginError,setLoginError]=useState('')
  const [user,setUser]=useState({nama:'Pengguna',role:'MHS',roleLabel:'Mahasiswa'})
  const role = String(user?.role || 'MHS').toUpperCase()
  const menuItems = roleMenus[role] || roleMenus.MHS
  const [toast,setToast]=useState('')
  const page=active==='Buat Pengaduan'?'Buat Pengaduan':active
  const showToast=(msg)=>{setToast(msg);setTimeout(()=>setToast(''),3200)}
  const handleLogin=async(nim,password)=>{
    setLoading(true);setLoginError('')
    try{
      const data=await loginUser(nim,password)
      const u = data?.user || data?.data?.user || data?.profile || data
      const rawRole = String(u?.role || u?.role_code || u?.kode_role || 'MHS').toUpperCase()
      const labels = {MHS:'Mahasiswa',DSN:'Dosen',PTG:'Petugas',ADM:'Administrator'}
      setUser({nama:u?.nama||u?.name||u?.full_name||'Pengguna ITENAS',role:rawRole,roleLabel:labels[rawRole]||rawRole})
      setLoggedIn(true)
    }catch(err){
      setLoginError(err?.response?.data?.message||'Login gagal. Periksa NIM/NIP dan kata sandi, atau pastikan API Gateway berjalan.')
    }finally{setLoading(false)}
  }
  const handleLogout=()=>{sessionStorage.removeItem('itenas_access_token');sessionStorage.removeItem('itenas_refresh_token');setLoggedIn(false);setActive('Ringkasan')}
  const submitComplaint=(form)=>{
    const next={id:`CMP-2026-${String(143+tickets.length).padStart(4,'0')}`,title:form.title,category:form.category,date:'29 Nov 2026',status:'Menunggu',place:form.location}
    setTickets([next,...tickets]);setActive('Pengaduan');showToast('Laporan ditambahkan ke tampilan demo. API pengaduan belum dihubungkan.')
  }
  if(!loggedIn) return <Login onLogin={handleLogin} loading={loading} error={loginError}/>
  return <div className="app-shell"><Sidebar active={active} setActive={setActive} open={mobileOpen} close={()=>setMobileOpen(false)} items={menuItems}/><main className="main-area"><Header onMenu={()=>setMobileOpen(true)} page={page} user={user} onLogout={handleLogout}/>{active==='Ringkasan'&&<RoleDashboard user={user} role={role} setActive={setActive}/ >}{active==='Pengaduan'&&<Complaints tickets={tickets} setTickets={setTickets} setActive={setActive}/ >}{active==='Buat Pengaduan'&&<CreateComplaint onBack={()=>setActive('Pengaduan')} onSubmit={submitComplaint}/ >}{active==='Lost & Found'&&<LostFound/>}{active==='Direktori'&&<Directory/>}{menuItems.some(item=>item.label===active)&&!['Ringkasan','Pengaduan','Lost & Found','Direktori'].includes(active)&&<RoleListPage role={role} active={active}/ >}{!['Ringkasan','Pengaduan','Buat Pengaduan','Lost & Found','Direktori',...menuItems.map(item=>item.label)].includes(active)&&<div className="page-content"><div className="empty-page"><div className="empty-icon"><Sparkles size={25}/></div><h2>{active}</h2><p>Halaman ini akan dikembangkan pada tahap berikutnya.</p><button className="secondary-btn" onClick={()=>setActive('Ringkasan')}>Kembali ke ringkasan</button></div></div>}</main>{toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}</div>
}