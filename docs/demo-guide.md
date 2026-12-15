# Panduan Demo ITENAS ONE

Panduan ini menjalankan prototipe lokal pada Docker Compose. Gunakan hanya akun dan data simulasi yang diizinkan. Jangan menyimpan nilai rahasia di repository atau membagikan `.env`.

## Persiapan dan startup

1. Salin `.env.example` ke `.env`, isi placeholder dengan kredensial lokal yang kuat, lalu pastikan variabel bootstrap ADM diisi bersama-sama bila demo memerlukan administrator. Nilai environment tidak boleh dicatat dalam tiket, screenshot, atau dokumentasi.
2. Siapkan database dan migration tanpa menghapus volume yang ada:

   ```powershell
   docker compose up -d postgres
   python infra/postgres/migrate.py apply
   docker compose up -d --build
   docker compose ps
   ```

   Tunggu sampai service berstatus `healthy`. Jangan menjalankan `docker compose down -v` atau reset database.

3. Buka web di `http://localhost:5173`; API berada di `http://localhost:3000/api/v1`, Swagger di `http://localhost:3000/api-docs`. Auth, Complaint, Lost & Found, dan Directory hanya diakses melalui network Compose.

## Akun demo

- ADM lokal dapat dibuat melalui konfigurasi `BOOTSTRAP_ADMIN_*`; seluruh variabel bootstrap harus disiapkan sebelum Auth Service dibuat. Bila akun bootstrap sudah pernah dibuat, atur role akun MHS uji menjadi ADM melalui halaman Pengguna.
- Buat akun MHS melalui registrasi aplikasi menggunakan identitas simulasi dan password lokal yang kuat.
- ADM dapat mengubah role akun uji menjadi PTG atau DSN dari halaman Pengguna. Setelah perubahan role, keluar lalu masuk kembali agar sesi baru mencerminkan role aktual.
- Hak DSN di luar dashboard, profil, dan direktori masih menunggu keputusan pemilik kebutuhan. Demo tidak boleh menganggap DSN sebagai petugas atau administrator.
- Jangan gunakan identitas, alamat email, tiket, atau barang milik orang sungguhan.

### Seed demo idempotent

Setelah Compose sehat, jalankan `./scripts/seed-demo.ps1 -Mhs2Only` dari PowerShell untuk hanya membuat/verifikasi akun MHS kedua; mode ini hanya meminta password akun baru secara secure, tidak memerlukan kredensial ADM, dan tidak memproses akun/data demo lain. Untuk seluruh seed demo gunakan `./scripts/seed-demo.ps1`; mode penuh memerlukan bootstrap ADM dan password akun demo. Kedua mode tidak membaca atau mengubah `.env` dan tidak mencetak password. Akun kedua memakai NIM `DEMO-MHS-002`, nama `Demo Mahasiswa 2`, dan email `demo-mhs2@example.invalid`.

Seed membuat akun yang belum ada melalui registrasi publik (default MHS), lalu ADM menetapkan role akun demo umum. Mode `-Mhs2Only` hanya memeriksa akun NIM/email tersebut; bila belum ada, akun dibuat sebagai MHS aktif. Jika akun itu sudah ada, mode ini tidak mengubah role, status, atau password dan akan berhenti jika identitas/role/status tidak cocok. Password diverifikasi melalui login; pendaftaran duplikat berakhir dengan login verifikasi, bukan pembaruan akun. Seed umum juga menghubungkan PTG ke unit demo dan secara additive memastikan unit, fasilitas, panduan, serta dua kategori demo. Seed tidak membuat atau menghapus tiket/barang. Bila proses Auth belum memiliki bootstrap ADM, konfigurasikan bootstrap secara lokal terlebih dahulu dan jalankan ulang service Auth; jangan menghapus volume untuk mengulang bootstrap.

## Urutan demo yang disarankan

1. **Publik/direktori:** tampilkan fasilitas, detail, jam operasional, panduan, dan unit layanan. Jika database lokal kosong, ADM dapat membuat unit terlebih dahulu, lalu fasilitas dan panduannya.
2. **ADM menyiapkan kategori:** pada Pengaduan, buat kategori dan pilih unit default bila tersedia.
3. **MHS membuat pengaduan:** isi kategori, gedung, judul, deskripsi, dan foto PNG/JPEG opsional (maksimum 5 MiB). Catat nomor tiket dan kode pelacakan yang ditampilkan.
4. **ADM memproses tiket:** buka detail, verifikasi laporan, lalu tugaskan unit dan ID akun PTG yang sudah dibuat sebagai data simulasi.
5. **PTG menindaklanjuti:** masuk dengan akun PTG yang ditugaskan, buka tiket tersebut, dan ubah status mengikuti transisi yang tersedia. MHS dapat memantau status dan histori; kode tracking publik menampilkan status/waktu tanpa identitas pelapor.
6. **Lost & Found:** MHS membuat laporan hilang/temuan. Untuk menunjukkan pencocokan, buat laporan lawan dengan kategori, lokasi, tanggal yang sama dan kata kunci deskripsi yang beririsan; aturan matching saat ini memerlukan atribut tersebut cocok. Buka detail. Foto dan histori hanya ditampilkan bagi pelapor dan ADM.
7. **Klaim:** akun MHS lain mengajukan klaim pada laporan yang cocok dengan uraian bukti dan lampiran opsional. MHS melihat status klaimnya; ADM memeriksa deskripsi/lampiran bukti, memverifikasi/menolak, mencatat serah terima, lalu menutup laporan setelah serah terima.
8. **Notifikasi:** tunjukkan notifikasi status pada penerima dan tandai satu notifikasi sudah dibaca.
9. **RBAC:** tunjukkan bahwa ADM/PTG/MHS mendapatkan navigasi dan tindakan berbeda. DSN hanya diperlihatkan pada bagian yang saat ini disetujui/tersedia.

## Data awal dan privasi

Database tidak diisi data kampus contoh secara otomatis. Data direktori, kategori, akun uji, dan laporan perlu dibuat selama demo. Buat akun PTG sebelum assignment; field petugas mengacu ke UUID user service. Jangan menampilkan lampiran privat kepada pengguna selain pelapor/ADM. Keputusan anonimitas Lost & Found serta cakupan DSN/PTG yang belum ditetapkan tetap pending.

## Troubleshooting

- Service belum sehat: jalankan `docker compose ps` dan `docker compose logs --tail 100 <nama-service>`; jangan menyalin nilai environment dari log ke laporan.
- Auth gagal siap karena tabel sesi belum ada: jalankan `python infra/postgres/migrate.py apply`, lalu `docker compose up -d --build auth-user api-gateway`.
- API tidak dapat dijangkau: cek Gateway di port 3000 dan web di 5173; backend internal tidak mempunyai port host.
- Login gagal sesudah perubahan role: keluar, masuk kembali, dan pastikan akun aktif.
- Upload ditolak: gunakan PNG/JPEG yang valid, deklarasi MIME dan ekstensi harus konsisten, ukuran tidak melebihi 5 MiB.
- ADM tidak tersedia: periksa konfigurasi bootstrap secara lokal tanpa membagikan nilainya; jika akun telah ter-bootstrap, jangan menghapus volume untuk mengulangnya.
- Data demo tertinggal: hapus hanya melalui tindakan aplikasi yang memang disediakan dan sesuai hak akses. Jangan menghapus volume/database untuk membersihkan demo.

## Checklist manual browser

Browser automation belum diverifikasi dalam lingkungan ini. Sebelum presentasi, periksa manual desktop dan viewport mobile: login/registrasi, navigasi role, validasi form, upload, detail/history, error jaringan, tombol busy, direktori admin, klaim, notifikasi, logout, dan akses langsung URL/API tanpa izin.
