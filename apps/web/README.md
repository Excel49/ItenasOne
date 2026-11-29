# ITENAS ONE — Frontend

Frontend prototype ITENAS ONE menggunakan React JS + Vite + JavaScript.

## Teknologi
- React JS
- JavaScript
- Vite
- Tailwind CSS (v4 import tersedia melalui CSS)
- Lucide React
- Axios

## Menjalankan aplikasi
Pastikan Node.js dan npm sudah terpasang.

```bash
npm install
```

Salin `.env.example` menjadi `.env` bila ingin mengubah alamat API.

```bash
npm run dev
```

Buka `http://localhost:5173`.

## Build
```bash
npm run build
```

## API
Default API Gateway: `http://localhost:3000/api/v1`

Login terhubung ke:
- `POST /auth/login` dengan body `{ "nim_nip": "...", "password": "..." }`
- `GET /auth/profile`
- `POST /auth/logout`

Token disimpan sementara di `sessionStorage`.

## Status implementasi
UI ini merupakan frontend prototype. Halaman ringkasan, pengaduan, form pengaduan, Lost & Found, dan direktori menggunakan data contoh/local state. Modul pengaduan, Lost & Found, direktori, notifikasi, dan admin belum terhubung ke API backend. Jangan gunakan data contoh sebagai data operasional.

## Catatan integrasi
- Base URL dapat diatur melalui `VITE_API_BASE_URL`.
- Sesuaikan mapping respons login dengan DTO/response backend bila berbeda.
- Registrasi, lupa password, upload bukti, detail tiket, dan dashboard petugas/admin belum diimplementasikan.
