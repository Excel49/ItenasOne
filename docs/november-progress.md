# Progres November 2026 — ITENAS ONE

**Tanggal audit/dokumen:** 29 November 2026 (Asia/Jakarta). Proposal menetapkan M2 “Desain selesai” pada 27 November 2026 dengan sign-off dosen. Status di bawah mengikuti bukti di repository dan hasil pemeriksaan aktual, bukan asumsi dari laporan terdahulu.

## Ringkasan milestone

| Deliverable/pekerjaan | Status | Bukti / catatan |
| --- | --- | --- |
| Analisis kebutuhan FR/NFR dan ruang lingkup | Completed (artefak tersedia) | `docs/requirements-analysis.md`; persetujuan formal M1 tidak ditemukan |
| Fondasi PostgreSQL empat schema dan migration | Completed menurut catatan verifikasi Stage 2; belum dapat diperiksa ulang pada audit ini | `docs/database.md`, `infra/postgres/`, migration tiap service; Docker Engine akses ditolak |
| Source API Gateway dan empat service | In Progress | Source ada; dua build host sebelumnya berhasil, build keseluruhan Docker gagal `npm ETIMEDOUT`; runtime belum terverifikasi |
| Arsitektur final dan batas layanan | Completed sebagai dokumen desain baseline | `docs/design-architecture.md`; NestJS Gateway keputusan implementasi tercatat, perbedaan dari blueprint rinci Express dinyatakan |
| ERD empat schema | Completed sebagai ERD turunan migration aktual | `docs/erd.md` + `docs/database.md`; tidak mengubah schema |
| Wireframe halaman utama dan modul | Completed sebagai low-fidelity wireframe tekstual/responsif | `docs/ui-ux-design.md` |
| Spesifikasi mockup transferable ke Figma | Completed sebagai spesifikasi; file Figma belum ada | `docs/ui-ux-design.md`; tidak ada artefak/akses Figma ditemukan |
| Kontrak API / OpenAPI baseline | Completed sebagai rancangan terdokumentasi | `docs/api-contract.md`, `docs/openapi.yaml`; status tiap endpoint membedakan source ada vs pending |
| Matriks RBAC | Completed sebagai rancangan untuk review | `docs/rbac-matrix.md`; DSN, anonimitas Lost & Found dan batas PTG eksplisit pending |
| Review silang dan sign-off M2 | Pending | Proposal mensyaratkan review tugas 3.6 dan sign-off dosen; bukti tidak ditemukan |
| Aplikasi frontend dan UI aktual | Pending | `apps/web/` kosong |
| Verifikasi runtime Compose | Blocked | Saat audit, Docker CLI tidak dapat mengakses Docker Engine (`permission denied`); percobaan build terdahulu juga terdampak timeout registry npm |

## Deliverable M2 yang disediakan dalam repository

- Pemetaan kebutuhan → service → data → endpoint → halaman tersedia pada dokumen desain terkait.
- Arsitektur menunjukkan komponen proposal serta status aktual Compose/source, termasuk komunikasi antarlayanan yang belum diimplementasikan.
- ERD menggambarkan tabel/atribut/foreign key yang benar-benar ada pada migration; referensi lintas schema ditandai logical, bukan FK.
- Wireframe mencakup beranda, login/registrasi, direktori, pengaduan, form pengaduan, Lost & Found, detail/pelacakan, dashboard admin/petugas, serta halaman pengelolaan kedua modul.
- Spesifikasi mockup berisi design token sementara, breakpoint, komponen, dan prototype flow untuk pemindahan ke Figma. Nilai brand belum disetujui.
- API contract mencakup endpoint aktual dan target proposal yang belum diimplementasikan; OpenAPI menandai statusnya per operasi.
- RBAC tidak mengarang akses DSN/anonimitas; keputusan yang belum jelas menggunakan tanda pending.

## Ringkasan audit terhadap rancangan lain

Proposal juga mengandung use case/activity/DFD, sequence, state machine, sitemap, ERD, dan matriks cakupan pengujian. Analisis kebutuhan sebelumnya merangkum proses/state, tetapi file diagram editable terpisah belum ada. Diagram arsitektur, state, sitemap dan ERD kini ditambahkan sebagai Mermaid di dokumentasi desain. Belum ada persetujuan pemilik kebutuhan bahwa path API detail, design token, maupun RBAC usulan sudah final.

## Keputusan tertunda

1. Hak DSN (registrasi, create/view history, claims, notification, statistics).
2. Apakah pelaporan Lost & Found anonim atau wajib autentikasi; privasi listing/detail serta metode verifikasi claimant.
3. Peran dan batas kewenangan PTG per unit/assignment pada verifikasi, transisi, klaim, dan serah-terima.
4. Akses ADM ke PII/bukti serta audit administratif.
5. Unit/fasilitas/kategori kampus terverifikasi, SLA resmi (jika ada), data/brand guideline.
6. Strategi token refresh dan logout revocation; saat ini token stateless.
7. Pemilik persetujuan final desain serta sign-off formal M2.

## Fokus Desember 2026 yang direkomendasikan

1. Review/sign-off desain dan keputusan pending sebelum membuka endpoint tulis yang aksesnya belum pasti.
2. Pulihkan akses Docker Engine/registry, selesaikan build/start Compose dan uji isolasi runtime tanpa menghapus volume.
3. Implementasi backend sesuai kontrak: transisi dan assignment pengaduan, upload tervalidasi, create/claim Lost & Found dan notifikasi terintegrasi.
4. Mulai React setelah Figma/spec serta API contract/RBAC disetujui; implementasikan halaman sesuai sitemap, bukan data dummy.
5. Tambah pengujian integrasi/privasi/RBAC, lalu dokumentasikan hasil aktual.

