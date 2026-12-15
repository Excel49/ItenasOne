-- Idempotent public campus directory data from official Itenas and Rekinas pages.
-- Photos and coordinates are omitted because no stable official image URL or coordinates
-- were available from the cited sources; ADM can add verified values later.
WITH b(nama,nomor,deskripsi,source_url,status) AS (VALUES
 ('Gedung 2','2','Gedung yang diminta untuk ditautkan ke Program Studi Informatika; penempatan perlu validasi resmi.','https://www.itenas.ac.id/prodi/informatika','NEEDS_REVIEW'),
 ('Gedung 4','4','Gedung yang diminta untuk ditautkan ke Program Studi Sistem Informasi; penempatan perlu validasi resmi.','https://www.itenas.ac.id/prodi/sistem-informasi','NEEDS_REVIEW'),
 ('Suciati Bunarto','9','Nama dan nomor gedung tercantum pada halaman fasilitas Perpustakaan Itenas.','https://www.itenas.ac.id/fasilitas','VERIFIED')
) INSERT INTO directory_notification_schema.campus_buildings(nama,nomor,deskripsi,source_url,verification_status)
SELECT * FROM b ON CONFLICT(nama) DO NOTHING;

WITH f(kode,nama,source_url) AS (VALUES
 ('FTI','Fakultas Teknologi Industri','https://www.itenas.ac.id/fasilitas'),
 ('FTSP','Fakultas Teknik Sipil dan Perencanaan','https://www.itenas.ac.id/fasilitas'),
 ('FAD','Fakultas Arsitektur dan Desain','https://www.itenas.ac.id/fasilitas')
) INSERT INTO directory_notification_schema.faculties(kode,nama,source_url,verification_status)
SELECT kode,nama,source_url,'VERIFIED' FROM f ON CONFLICT(kode) DO NOTHING;

WITH p(faculty_code,nama,jenjang,building_no) AS (VALUES
 ('FTI','Teknik Elektro','S1',NULL),('FTI','Teknik Mesin','S1',NULL),('FTI','Teknik Industri','S1',NULL),('FTI','Teknik Kimia','S1',NULL),('FTI','Informatika','S1','2'),('FTI','Sistem Informasi','S1','4'),('FTI','Teknik Mesin','S2',NULL),('FTI','Teknik Industri','S2',NULL),
 ('FTSP','Teknik Sipil','S1',NULL),('FTSP','Teknik Geodesi','S1',NULL),('FTSP','Perencanaan Wilayah dan Kota','S1',NULL),('FTSP','Teknik Lingkungan','S1',NULL),('FTSP','Teknik Sipil','S2',NULL),
 ('FAD','Arsitektur','S1',NULL),('FAD','Desain Interior','S1',NULL),('FAD','Desain Produk','S1',NULL),('FAD','Desain Komunikasi Visual','S1',NULL)
), resolved AS (
 SELECT faculty.id faculty_id, building.id building_id, p.nama,p.jenjang FROM p
 JOIN directory_notification_schema.faculties faculty ON faculty.kode=p.faculty_code
 LEFT JOIN directory_notification_schema.campus_buildings building ON building.nomor=p.building_no
) INSERT INTO directory_notification_schema.study_programs(faculty_id,building_id,nama,jenjang,source_url,verification_status)
SELECT faculty_id,building_id,nama,jenjang,'https://www.itenas.ac.id/fasilitas',CASE WHEN building_id IS NULL OR nama NOT IN ('Informatika','Sistem Informasi') THEN 'VERIFIED' ELSE 'NEEDS_REVIEW' END FROM resolved
ON CONFLICT(faculty_id,nama,jenjang) DO NOTHING;

WITH l(program_name,level,nama,jenis,deskripsi) AS (VALUES
 ('Teknik Sipil','S1','Lab. Mekanika Tanah','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Konstruksi Kayu','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Teknik Batu dan Beton','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Hidraulika','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Materal Perkerasan Jalan','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Komputasi','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Teknik Pantai','LABORATORIUM',NULL),('Teknik Sipil','S1','Lab. Transportasi','LABORATORIUM',NULL),
 ('Teknik Lingkungan','S1','Lab. Air','LABORATORIUM',NULL),('Teknik Lingkungan','S1','Lab. Mikrobiologi Lingkungan','LABORATORIUM',NULL),('Teknik Lingkungan','S1','Lab. Limbah Padat','LABORATORIUM',NULL),('Teknik Lingkungan','S1','Lab. Limbah Cair','LABORATORIUM',NULL),('Teknik Lingkungan','S1','Lab. Udara','LABORATORIUM',NULL),('Teknik Lingkungan','S1','Lab. Mikrobiologi','LABORATORIUM',NULL),
 ('Perencanaan Wilayah dan Kota','S1','Lab. Spasial','LABORATORIUM',NULL),('Perencanaan Wilayah dan Kota','S1','Lab. Analisis Numerik untuk Perencanaan','LABORATORIUM',NULL),('Perencanaan Wilayah dan Kota','S1','Studio Perencanaan Kota','STUDIO',NULL),('Perencanaan Wilayah dan Kota','S1','Studio Rancang Kota','STUDIO',NULL),('Perencanaan Wilayah dan Kota','S1','Studio Manajemen Kota','STUDIO',NULL),('Perencanaan Wilayah dan Kota','S1','Studio Perencanaan Wilayah','STUDIO',NULL),('Perencanaan Wilayah dan Kota','S1','Studio Transportasi','STUDIO',NULL),
 ('Teknik Geodesi','S1','Lab. Survai Rekayasa dan Komputasi','LABORATORIUM',NULL),('Teknik Geodesi','S1','Lab. Survai Datar','LABORATORIUM',NULL),('Teknik Geodesi','S1','Lab. Survai Geodesi','LABORATORIUM',NULL),
 ('Teknik Mesin','S1','Lab. Konversi Energi','LABORATORIUM',NULL),('Teknik Mesin','S1','Lab. Teknik Produksi','LABORATORIUM',NULL),('Teknik Mesin','S1','Lab. Gambar Mesin','LABORATORIUM',NULL),('Teknik Mesin','S1','Lab. Metrologi Industri','LABORATORIUM',NULL),('Teknik Mesin','S1','Lab. Metaulogi','LABORATORIUM',NULL),('Teknik Mesin','S1','Lab. Kontrol Numerik','LABORATORIUM',NULL),('Teknik Mesin','S1','Lab. Komputasi','LABORATORIUM',NULL),
 ('Teknik Elektro','S1','Lab. Elektronika dan Kontrol','LABORATORIUM',NULL),('Teknik Elektro','S1','Lab. Teknik Tenaga Listrik','LABORATORIUM',NULL),('Teknik Elektro','S1','Lab. Telekomunikasi','LABORATORIUM',NULL),('Teknik Elektro','S1','Bengkel Elektro','WORKSHOP',NULL),
 ('Teknik Kimia','S1','Lab. Kimia Umum','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Kimia Analik','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Kimia Fisika','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Kimia Organik','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Operasi Fisik','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Proses Kimia','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Penelitian','LABORATORIUM',NULL),('Teknik Kimia','S1','Lab. Komputasi & Rekayasa Proses','LABORATORIUM',NULL),
 ('Arsitektur','S1','Lab. Kom. Arsitektur','LABORATORIUM',NULL),('Arsitektur','S1','Lab. Fisika Bangunan','LABORATORIUM',NULL),('Arsitektur','S1','Studio Estetika Bentuk','STUDIO',NULL),('Arsitektur','S1','Studio Pengetahuan Arsitektur','STUDIO',NULL),('Arsitektur','S1','Studio Perancangan Arsitektur','STUDIO',NULL),('Arsitektur','S1','Studio Prinsip Arsitektur Interior','STUDIO',NULL),('Arsitektur','S1','Studio Utilitas','STUDIO',NULL),('Arsitektur','S1','Studio Struktur dan Konstruksi','STUDIO',NULL),('Arsitektur','S1','Studio Perancangan Tapak','STUDIO',NULL),
 (NULL,'S1','Studio Pendidikan Dasar','STUDIO',NULL),('Desain Interior','S1','Studio Interior I–V','STUDIO',NULL),('Desain Produk','S1','Studio Produk I–V','STUDIO',NULL),('Desain Komunikasi Visual','S1','Studio Desain Komunikasi Visual','STUDIO',NULL),(NULL,'S1','Lab. Komputer','LABORATORIUM',NULL),(NULL,'S1','Lab. Fotografi','LABORATORIUM',NULL),(NULL,'S1','Lab. Audio Visual','LABORATORIUM',NULL),(NULL,'S1','Bengkel','WORKSHOP',NULL),
 ('Teknik Mesin','S1','Bengkel Teknik Mesin (BTM)','WORKSHOP',NULL),
 ('Teknik Industri','S1','Lab. Statistik','LABORATORIUM',NULL),('Teknik Industri','S1','Lab. Sistem Produksi','LABORATORIUM',NULL),('Teknik Industri','S1','Lab. Analisa Perancangan Kerja dan Ergonomi','LABORATORIUM',NULL),('Teknik Industri','S1','Lab. Teknologi Informasi','LABORATORIUM',NULL),('Teknik Industri','S1','Studio Perancangan Tata Letak Pabrik','STUDIO',NULL)
), resolved AS (
 SELECT sp.id study_program_id,l.nama,l.jenis,l.deskripsi FROM l LEFT JOIN directory_notification_schema.study_programs sp ON sp.nama=l.program_name AND sp.jenjang=l.level
) INSERT INTO directory_notification_schema.laboratories(study_program_id,nama,jenis,deskripsi,source_url,verification_status)
SELECT study_program_id,nama,jenis,deskripsi,'https://rekinas.itenas.ac.id/facilities','NEEDS_REVIEW' FROM resolved r
WHERE NOT EXISTS (SELECT 1 FROM directory_notification_schema.laboratories l WHERE l.study_program_id IS NOT DISTINCT FROM r.study_program_id AND l.nama=r.nama);

WITH x(nama,jenis,building_no,description,hours,source_url,status) AS (VALUES
 ('Perpustakaan','Perpustakaan','9','Perpustakaan pusat Itenas menyediakan koleksi dan sumber belajar fisik maupun digital.','08.00–17.00 WIB','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Studio Pembelajaran Daring','Studio','', 'Studio Satuan Pengembangan Pembelajaran untuk merekam dan membuat video materi pembelajaran.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Cafetaria','Kuliner','', 'Kantin berada di kawasan kampus dan disebut terletak di tengah kampus.','08.00–17.00 WIB','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Masjid','Keagamaan','', 'Masjid berada di sisi Gedung Serba Guna, dua lantai dengan area ibadah pria dan wanita.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Toko Buku Itenas','Layanan mahasiswa','', 'Toko ATK, fotokopi, print, dan rental tersedia di lingkungan kampus dekat kantin.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Koperasi Mahasiswa','Layanan mahasiswa','', 'Warung Kopma Itenas menyediakan jajanan dan kebutuhan mahasiswa.','08.00–17.00 WIB','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('ATM & Bank Itenas','Keuangan','', 'ATM BNI dan BCA tersedia di kampus. Jam operasional bank dan ATM berbeda.','Bank: Senin–Kamis 08.00–16.00; Jumat 07.30–16.00 WIB. ATM BNI & BCA: 24 jam.','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Klinik','Kesehatan','', 'Layanan konsultasi medis, tindakan bedah minor, pemeriksaan buta warna, layanan keluarga berencana, asuransi, dan surat sehat. Sumber menyebut layanan gratis bagi mahasiswa.','Senin–Jumat 08.00–16.00 (istirahat 12.00–13.00); Sabtu 08.00–13.00 (istirahat 11.30–13.00).','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Area Parkir Sepeda','Transportasi','', 'Area parkir kampus mencakup parkir mobil, tiga titik parkir motor, dan parkir sepeda.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Lapangan Tenis','Olahraga','', 'Lapangan tenis terletak di tengah area kampus.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Lapangan Basket & Futsal','Olahraga','', 'Berada di area Student Center; sumber menyebut luas 464 m2.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Boulder (Papan Panjat)','Olahraga','', 'Papan panjat untuk latihan Himpala dan klub panjat.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Lapangan Voli','Olahraga','', 'Lapangan voli memiliki tribun penonton dan dapat digunakan sewaktu-waktu.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Go-Kart','Olahraga','', 'Area kampus digunakan sebagai sarana latihan go-kart track mahasiswa.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('GOR Itenas/Cinde','Olahraga','', 'GOR dengan tiga lapangan badminton, toilet, ruang ganti, kamar mandi, mushola, dan tempat wudhu. Sumber menyebut berada di sayap kanan kampus.','08.00–21.00 WIB','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Area Tenis Meja','Olahraga','', 'Beberapa meja tenis meja tersedia; salah satu lokasi yang disebut adalah dalam gedung Student Center.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('GSG Bale Dayang Sumbi','Ruang pertemuan','', 'Gedung serba guna di tengah area kampus; dua lantai dan kapasitas yang disebut sumber hingga 1.000 orang.','Tentatif','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Student Centre','Kemahasiswaan','', 'Ruang sekretariat UKM dan kegiatan ko-kurikuler/ekstrakurikuler mahasiswa.','07.00–23.00 WIB','https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Ruang Seminar Fakultas','Ruang pertemuan','', 'Ruang seminar R. 15301 di Gedung Rektorat lantai 3 (kapasitas 50), R. 14301 di Gedung Fakultas lantai 3 (100), dan ruang Audio Visual di gedung Prodi Teknik Sipil lantai 3 (200).',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Ruang Seminar Student Center','Ruang pertemuan','', 'Ruang untuk seminar, presentasi, dan kegiatan akademik maupun kemahasiswaan.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Area Komunal Kampus','Ruang publik','', 'Area komunal tersebar di sejumlah titik kampus, termasuk area Cafetaria, Perpustakaan, Student Centre, fakultas, beberapa prodi, dan sekitar GSG.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Ruang Terbuka Publik (RTP) Itenas','Ruang publik','', 'Ruang terbuka di area depan kampus; sumber menyebut luas sekitar 560 m2 serta tempat duduk, Wi-Fi, media informasi, dan tanaman hijau.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Science Techno Park','Riset dan inovasi','', 'Pusat hilirisasi riset dan inovasi civitas akademika.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Smart Classroom','Pembelajaran','', 'Smart Classroom tercantum sebagai fasilitas pendukung Itenas.',NULL,'https://rekinas.itenas.ac.id/facilities','NEEDS_REVIEW'),
 ('Lab ICT & Cyber Security','Laboratorium','', 'Mendukung pembelajaran dan riset bidang teknologi informasi dan keamanan siber.',NULL,'https://www.itenas.ac.id/fasilitas','NEEDS_REVIEW'),
 ('Lab. Bahasa','Laboratorium','', 'Mendukung pengembangan bahasa Inggris dan Jepang; layanan yang disebut termasuk tes dan kelas bahasa Jepang.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED'),
 ('Lab. BIM','Laboratorium','', 'Laboratorium BIM tercantum sebagai fasilitas pendukung pada situs Itenas.',NULL,'https://www.itenas.ac.id/fasilitas','VERIFIED')
), resolved AS (
 SELECT x.*, b.id AS building_id FROM x LEFT JOIN directory_notification_schema.campus_buildings b ON b.nomor=NULLIF(x.building_no,'')
) INSERT INTO directory_notification_schema.facilities(nama,jenis,gedung,deskripsi_lokasi,jam_operasional,building_id,unit_id,source_url,verification_status,is_active)
SELECT nama,jenis,COALESCE((SELECT 'Gedung '||nomor FROM directory_notification_schema.campus_buildings WHERE id=building_id),CASE WHEN building_no<>'' THEN 'Gedung '||building_no ELSE 'Area kampus (gedung spesifik belum terverifikasi)' END),description,hours,building_id,NULL,source_url,CASE WHEN building_no<>'' THEN status ELSE 'NEEDS_REVIEW' END,true FROM resolved x
WHERE NOT EXISTS (SELECT 1 FROM directory_notification_schema.facilities f WHERE f.nama=x.nama AND f.jenis=x.jenis AND f.source_url=x.source_url);

UPDATE directory_notification_schema.study_programs SET kontak='kaprodi@itenas.ac.id',source_url='https://www.itenas.ac.id/prodi/informatika'
WHERE nama='Informatika' AND jenjang='S1' AND kontak IS NULL;
UPDATE directory_notification_schema.study_programs SET kontak='kaprodi_is@itenas.ac.id',source_url='https://www.itenas.ac.id/prodi/sistem-informasi'
WHERE nama='Sistem Informasi' AND jenjang='S1' AND kontak IS NULL;

WITH library_services(nama,lantai,deskripsi) AS (VALUES
 ('Layanan Surat Kabar','Lantai 1 dan 2','Tersedia dalam format cetak dan digital.'),
 ('Locker Perpustakaan','Lantai 1','Penitipan barang pengunjung.'),
 ('Sistem Manajemen Informasi Terpadu Perpustakaan','Lantai 1 dan 2','Layanan tercantum pada daftar fasilitas perpustakaan.'),
 ('Smart Counter Perpustakaan','Lantai 1','Penghitung kunjungan.'),
 ('Koleksi Buku Perpustakaan','Lantai 1','Koleksi buku.'),
 ('Koleksi Khusus dan Referensi Perpustakaan','Lantai 2','Koleksi hanya untuk dibaca di tempat.'),
 ('Layanan FP2T Perpustakaan','Lantai 1 dan 2','Tercantum bagi sivitas akademika Itenas maupun pengguna luar.'),
 ('Akses Internet Gratis Perpustakaan','Lantai 2','Akses melalui komputer yang disediakan.'),
 ('Hotspot Perpustakaan','Lantai 1 dan 2','Akses hotspot tercantum pada fasilitas.'),
 ('Jurnal Perpustakaan','Lantai 2','Hanya untuk dibaca di tempat.'),
 ('Laporan Penelitian Dosen Perpustakaan','Lantai 2','Koleksi fisik.'),
 ('Laporan Tugas Akhir Perpustakaan','Lantai 2','Koleksi fisik.'),
 ('Majalah Perpustakaan','Lantai 2','Tersedia dalam bentuk tercetak dan digital.'),
 ('Tugas Akhir Digital (Full Text)','Lantai 2','Akses full text hanya dapat dilakukan di lingkungan perpustakaan.'),
 ('Tugas Akhir Digital (Abstrak)','Daring','Akses online melalui etd.lib.itenas.ac.id.'),
 ('Online Reservasi Buku','Daring','Pemesanan buku untuk dipinjam melalui OPAC.'),
 ('Web OPAC Perpustakaan','Daring','Penelusuran koleksi secara online.'),
 ('Website Perpustakaan','Daring','Informasi fasilitas dan kegiatan perpustakaan.'),
 ('Karya Tulis Ilmiah Perpustakaan','Daring','Karya tulis dosen melalui situs KTI perpustakaan.'),
 ('Video Streaming Perpustakaan','Akses internal Itenas','Koleksi video yang dapat diakses internal.'),
 ('Smart Library','Aplikasi gadget','Diakses melalui aplikasi pada gadget.'),
 ('Serah Simpan Tugas Akhir dan Bebas Pustaka','Formulir online','Pengisian formulir yang sesuai.')
), building AS (SELECT id FROM directory_notification_schema.campus_buildings WHERE nomor='9')
INSERT INTO directory_notification_schema.facilities(nama,jenis,gedung,lantai,deskripsi_lokasi,building_id,source_url,verification_status)
SELECT s.nama,'Layanan perpustakaan','Gedung 9',s.lantai,s.deskripsi,b.id,'https://lib.itenas.ac.id/fasilitas/','NEEDS_REVIEW'
FROM library_services s CROSS JOIN building b
WHERE NOT EXISTS (SELECT 1 FROM directory_notification_schema.facilities f WHERE f.nama=s.nama AND f.source_url='https://lib.itenas.ac.id/fasilitas/');

UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/eLwoh7m8YchG9I0lohIIHu0jP7bd1oWrCJufYYk8.png' WHERE nama='Perpustakaan' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/xkRMbvI44atcnHy8HgeLFOtM2MVvNI3CP7JUeuoI.png' WHERE nama='Studio Pembelajaran Daring' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/nxwTBDO0ceuW119iV7s88TsS3IfkjM4bspMyTAaV.png' WHERE nama='Cafetaria' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/W4YO73Om0z5SsqHuH1pAchH2NfCXSH4yONGwGIJq.png' WHERE nama='Masjid' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/Nke8jCuRrWvUNwsFz0Y0WKblwKPyYrnUvqeVAdFD.jpg' WHERE nama='Toko Buku Itenas' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/vbjG931DGKxsbDtEZWGNXeKM5Kxemi5QgUM3fFQ3.png' WHERE nama='Koperasi Mahasiswa' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/CFL0V9GGZreOlcIc82MF9afg5u8GzcPkshHWrDq9.png' WHERE nama='ATM & Bank Itenas' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/pg3MrJS2sMe4cOgrZyEJLi3ej7DfKzgC2J7llPo5.png' WHERE nama='Klinik' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/aQIUJ3LXkqjPYWZR1T8Gq0sAHmfetV9LOnInf145.png' WHERE nama='Area Parkir Sepeda' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/lfEbI09DXM5PGunsWNjLNghBtGDqfmDCaFkRapb4.png' WHERE nama='Lapangan Tenis' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/egat4EzArPR8X9t9t9I4qch8USXorltBEzs7rWGB.png' WHERE nama='Lapangan Basket & Futsal' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/ntdh6SKViIH2DVbETyL6bbLHOvpFwDTROdIhLhxq.png' WHERE nama='Lapangan Voli' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/gCyoDu8Li8dGBgTF20yRDDdgAXyACEvHXmsz8gXj.png' WHERE nama='Go-Kart' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/vabKWSONiyfFcdejabV0AfhsFBAC48ka1cRkNYVO.png' WHERE nama='GOR Itenas/Cinde' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/UajIKRWrLanJuxKNKecwXDV0Vh77xyX7rhBfBNYw.png' WHERE nama='GSG Bale Dayang Sumbi' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/TKEvDjpOHGcS2cjPjfz1O75QKc7PLTUkutW58OSz.png' WHERE nama='Student Centre' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/e1phwm4UXFUWWwo0ybk9ghyQwtQsTvZrC73pchbf.png' WHERE nama='Lab ICT & Cyber Security' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/E2aXhlgrb6b2VnSzeUZ8rCLuF2QrtO3Vf6UvqB62.png' WHERE nama='Lab. Bahasa' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/1BD9lyrTizYKJS75ynVtEFRAlKgjedfsIWnzzVPs.png' WHERE nama='Lab. BIM' AND foto_url IS NULL;
UPDATE directory_notification_schema.laboratories SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/H0NcxD5WoMOfpn8HGRdkQhFyBZt3YL5qmyt1hpqY.png' WHERE nama='Lab. Komputer' AND study_program_id IS NULL AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET kontak='+62 811-2030-707 (Irsan); +62 811-2281-210 (Aldi)' WHERE nama='GSG Bale Dayang Sumbi' AND kontak IS NULL;
UPDATE directory_notification_schema.facilities SET kontak='+62 813-8002-8712 (Biro Kemahasiswaan dan Alumni Itenas)' WHERE nama='Student Centre' AND kontak IS NULL;

UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/eLwoh7m8YchG9I0lohIIHu0jP7bd1oWrCJufYYk8.png'
WHERE nama='Perpustakaan' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/xkRMbvI44atcnHy8HgeLFOtM2MVvNI3CP7JUeuoI.png'
WHERE nama='Studio Pembelajaran Daring' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/nxwTBDO0ceuW119iV7s88TsS3IfkjM4bspMyTAaV.png'
WHERE nama='Cafetaria' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/W4YO73Om0z5SsqHuH1pAchH2NfCXSH4yONGwGIJq.png'
WHERE nama='Masjid' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/Nke8jCuRrWvUNwsFz0Y0WKblwKPyYrnUvqeVAdFD.jpg'
WHERE nama='Toko Buku dan Fotokopi' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/vbjG931DGKxsbDtEZWGNXeKM5Kxemi5QgUM3fFQ3.png'
WHERE nama='Koperasi Mahasiswa' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/CFL0V9GGZreOlcIc82MF9afg5u8GzcPkshHWrDq9.png'
WHERE nama='ATM dan Bank' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/pg3MrJS2sMe4cOgrZyEJLi3ej7DfKzgC2J7llPo5.png'
WHERE nama='Klinik Itenas' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/aQIUJ3LXkqjPYWZR1T8Gq0sAHmfetV9LOnInf145.png'
WHERE nama='Area Parkir Sepeda' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/lfEbI09DXM5PGunsWNjLNghBtGDqfmDCaFkRapb4.png'
WHERE nama='Lapangan Tenis' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/egat4EzArPR8X9t9t9I4qch8USXorltBEzs7rWGB.png'
WHERE nama='Lapangan Basket dan Futsal' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/ntdh6SKViIH2DVbETyL6bbLHOvpFwDTROdIhLhxq.png'
WHERE nama='Lapangan Voli' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/gCyoDu8Li8dGBgTF20yRDDdgAXyACEvHXmsz8gXj.png'
WHERE nama='Go-Kart' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET foto_url='https://www.itenas.ac.id/storage/fasilitas/images/vabKWSONiyfFcdejabV0AfhsFBAC48ka1cRkNYVO.png'
WHERE nama='GOR Itenas/Cinde' AND foto_url IS NULL;
UPDATE directory_notification_schema.facilities SET kontak='+62 811-2030-707 (Irsan); +62 811-2281-210 (Aldi)'
WHERE nama='GSG Bale Dayang Sumbi' AND kontak IS NULL;
UPDATE directory_notification_schema.facilities SET kontak='+62 813-8002-8712 (Biro Kemahasiswaan dan Alumni Itenas)'
WHERE nama='Student Centre' AND kontak IS NULL;
