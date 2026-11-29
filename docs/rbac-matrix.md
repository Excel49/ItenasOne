# Matriks RBAC ITENAS ONE

Status: **Rancangan untuk review — bukan persetujuan hak akses final.** Proposal Bab III §3.6.4 menyebut PUB, MHS, DSN, PTG, ADM dan kategori operasi, tetapi tidak menguraikan matriks granular per operasi. `?` berarti menunggu keputusan pemilik kebutuhan; jangan menganggapnya diizinkan.

Legenda: **A** diizinkan oleh rancangan/akses publik proposal; **O** hanya objek milik sendiri; **T** hanya objek yang ditugaskan pada unit/petugas (assignment/unit enforcement masih harus dikonfirmasi); **—** tidak diberikan dalam rancangan ini; **?** pending decision.

| Operasi | PUB | MHS | DSN | PTG | ADM | Catatan / FR |
| --- | --- | --- | --- | --- | --- | --- |
| Lihat direktori dan panduan publik | A | A | A | A | A | FR-13 |
| Cari daftar Lost & Found yang dipublikasikan | A | A | A | A | A | Proposal menghendaki pencarian; data privat dibatasi |
| Lacak tiket/barang dengan kode | A | A | A | A | A | Hanya status/waktu, tanpa data pribadi; FR-14 |
| Registrasi akun | — | A | ? | — | — | Endpoint implementasi mendaftarkan default MHS; proses akun DSN tidak diputuskan |
| Lihat/ubah profil sendiri | — | O | ? | O | O | DSN sebagai pengguna potensial; detail kewenangan perlu validasi |
| Membuat pengaduan | — | A | ? | — | — | Source saat ini membatasi create ke MHS; proposal menyebut dosen/tenaga kependidikan potensial tanpa matriks detail |
| Lihat pengaduan sendiri | — | O | ? | — | A | ADM perlu akses antrean; masking data sensitif dan audit akses perlu disepakati |
| Review/verifikasi/tolak/minta data pengaduan | — | — | — | T? | A | Proposal menetapkan admin verifikasi; apakah PTG dapat melakukan review perlu konfirmasi |
| Menugaskan unit/petugas | — | — | — | — | A | FR-06; validasi unit melalui service directory (integrasi belum ada) |
| Memperbarui status/tindak lanjut | — | — | — | T? | A | Status PTG harus dibatasi objek/unit yang ditugaskan; assignment policy belum final |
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
3. MHS tidak dapat membaca atau mengubah laporan pengguna lain. ADM memiliki antrean pengelolaan sesuai kebutuhan proposal. PTG dibatasi ke penugasan/unit setelah kebijakan unit disepakati.
4. DSN adalah role proposal dan database, tetapi hak operasionalnya belum dinyatakan secara eksplisit; sementara diberi akses yang belum ditentukan, bukan hak MHS secara otomatis.
5. Perubahan status/role harus dicatat pada history/audit yang sesuai. Proposal secara eksplisit mensyaratkan history status append-only; audit perubahan role perlu dikunci pada desain implementasi.

## Pemetaan implementasi sekarang

- Gateway source membatasi pembuatan pengaduan dan `/complaints/mine` untuk MHS serta pengelolaan user/directory untuk ADM. Role lain tidak diberi hak otomatis.
- Auth controller menyediakan registrasi default MHS, profil, dan endpoint admin untuk list/ubah role/status.
- Directory router memberi CRUD direktori kepada ADM; notification router membatasi data pada identitas yang diteruskan.
- Source yang ada belum mencakup alur complaint admin/PTG atau operasi tulis/claim Lost & Found. Keberadaan role guard bukan bukti bahwa seluruh matriks telah diuji runtime.

## Pending decisions sebelum implementasi akses final

- Apakah DSN dapat mendaftar sendiri, membuat pengaduan/laporan barang, melihat riwayatnya, serta mengakses statistik?
- Apakah laporan Lost & Found publik/anonim, wajib login, atau berbeda untuk barang hilang dan barang temuan? Apa yang boleh tampil di listing/detail?
- Apakah PTG boleh memverifikasi/menolak/menandai klaim atau hanya mengerjakan laporan yang ditugaskan? Bagaimana unit assignment dan pergantian petugas dibatasi?
- Apakah ADM dapat melihat semua data identitas/lampiran secara penuh dan bagaimana akses itu diaudit?
- Apakah role pengelola kampus yang disebut sebagai calon konsumen ringkasan data dipetakan ke DSN/ADM atau tidak diberi akun pada prototipe?

