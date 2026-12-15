# Matriks RBAC ITENAS ONE

Status: **Rancangan untuk review — bukan persetujuan hak akses final.** Proposal Bab III §3.6.4 menyebut PUB, MHS, DSN, PTG, ADM dan kategori operasi, tetapi tidak menguraikan matriks granular per operasi. `?` berarti menunggu keputusan pemilik kebutuhan; jangan menganggapnya diizinkan.

Legenda: **A** diizinkan oleh rancangan/akses publik proposal; **O** hanya objek milik sendiri; **T** hanya tiket yang unit dan petugas penugasannya cocok dengan sesi PTG; **—** tidak diberikan dalam rancangan ini; **?** pending decision.

| Operasi | PUB | MHS | DSN | PTG | ADM | Catatan / FR |
| --- | --- | --- | --- | --- | --- | --- |
| Lihat direktori dan panduan publik | A | A | A | A | A | FR-13 |
| Cari daftar Lost & Found yang dipublikasikan | A | A | A | A | A | Proposal menghendaki pencarian; data privat dibatasi |
| Lacak tiket/barang dengan kode | A | A | A | A | A | Hanya status/waktu, tanpa data pribadi; FR-14 |
| Registrasi akun | — | A | ? | — | — | Endpoint implementasi mendaftarkan default MHS; proses akun DSN tidak diputuskan |
| Lihat/ubah profil sendiri | — | O | ? | O | O | DSN sebagai pengguna potensial; detail kewenangan perlu validasi |
| Membuat pengaduan | — | A | ? | — | — | Source saat ini membatasi create ke MHS; proposal menyebut dosen/tenaga kependidikan potensial tanpa matriks detail |
| Lihat detail pengaduan | — | O | ? | T | A | PTG harus cocok dengan `assigned_unit_id` dan `assigned_officer_id`; nama assignee hanya untuk ADM/PTG |
| Review/verifikasi/tolak/minta data pengaduan | — | — | — | — | A | Implementasi menetapkan ADM untuk review awal; PTG menangani tiket yang sudah ditugaskan |
| Menugaskan unit/petugas | — | — | — | — | A | FR-06; unit dan identitas petugas diverifikasi melalui service terkait |
| Memperbarui status/tindak lanjut | — | — | — | T | A | Backend mengecek exact unit dan petugas match; transisi PTG dibatasi ke Ditugaskan→Diproses→Selesai |
| Melaporkan barang hilang/temuan | ? | A? | ? | — | A? | Proposal menyebut “pengguna”; login/anonimitas dan cakupan DSN belum diputuskan. Jangan buka endpoint tulis sebelum disetujui |
| Mengajukan klaim barang | — | A? | ? | — | — | Pemilik/claimant perlu akun atau verifikasi alternatif? Perlu keputusan |
| Verifikasi klaim/serah-terima | — | — | — | T? | A | Proposal menyebut admin memverifikasi; peran petugas/unit belum dirinci |
| Kelola direktori, unit, fasilitas, panduan | — | — | — | — | A | ADM only; FR-13 |
| Kelola akun dan role | — | — | — | — | A | ADM only; perubahan role sensitif perlu audit trail pada desain lanjut; FR-02 |
| Baca/tandai notifikasi sendiri | — | O | ? | O | O | Kepemilikan recipient wajib di service; role DSN menunggu keputusan |
| Statistik dan ekspor | — | — | ? | ? | A | Proposal menyebut dashboard pengelola; DSN/PTG tidak otomatis memperoleh akses data agregat |

## Aturan keamanan lintas-peran

1. Gateway memverifikasi JWT dan role; service tetap memverifikasi kepemilikan objek/recipient. Header identitas hanya dipercaya dari jaringan internal dengan `X-Internal-Key` valid.
2. PUB tidak menerima endpoint yang membuka identitas, email, NIM/NIP, bukti klaim, lampiran privat, atau catatan internal. Tracking publik menampilkan status/waktu minimum.
3. MHS tidak dapat membaca atau mengubah laporan pengguna lain. ADM memiliki antrean pengelolaan sesuai kebutuhan proposal. PTG hanya dapat melihat dan menangani tiket jika `assigned_unit_id` sama dengan unit aktif dan `assigned_officer_id` sama dengan ID PTG tersebut.
4. DSN adalah role proposal dan database, tetapi hak operasionalnya belum dinyatakan secara eksplisit; sementara diberi akses yang belum ditentukan, bukan hak MHS secara otomatis.
5. Perubahan status/role harus dicatat pada history/audit yang sesuai. Proposal secara eksplisit mensyaratkan history status append-only; audit perubahan role perlu dikunci pada desain implementasi.

## Pemetaan implementasi sekarang

- Gateway source membatasi pembuatan pengaduan dan `/complaints/mine` untuk MHS serta pengelolaan user/directory untuk ADM. Role lain tidak diberi hak otomatis.
- Auth controller menyediakan registrasi default MHS, profil, dan endpoint admin untuk list/ubah role/status.
- Directory router memberi CRUD direktori kepada ADM; notification router membatasi data pada identitas yang diteruskan.
- Source mengisi target tiket dari `categories.unit_default_id`, memvalidasi unit lewat Directory, memuat kandidat PTG aktif yang cocok unit melalui endpoint internal Auth, dan mengikat antrean/detail/history/transisi ke unit serta petugas yang ditugaskan. Penugasan ADM masuk ke histori status. Lost & Found write/claim oleh MHS serta keputusan/serah-terima/penutupan klaim oleh ADM; CRUD direktori hanya ADM. Keberadaan route atau guard bukan bukti seluruh cabang matriks telah diuji runtime; lihat `docs/qa-report.md`.

## Pending decisions sebelum implementasi akses final

- Apakah DSN dapat mendaftar sendiri, membuat pengaduan/laporan barang, melihat riwayatnya, serta mengakses statistik?
- Apakah laporan Lost & Found publik/anonim, wajib login, atau berbeda untuk barang hilang dan barang temuan? Apa yang boleh tampil di listing/detail?
- Apakah PTG boleh memverifikasi/menolak/menandai klaim atau hanya mengerjakan laporan yang ditugaskan? (Unit complaint dibatasi ke unit aktif; scope Lost & Found tetap pending.)
- Apakah ADM dapat melihat semua data identitas/lampiran secara penuh dan bagaimana akses itu diaudit?
- Apakah role pengelola kampus yang disebut sebagai calon konsumen ringkasan data dipetakan ke DSN/ADM atau tidak diberi akun pada prototipe?

