# Aplikasi Ujian Anti-Curang — Sumatif Akhir Semester (SAS) Bahasa Lampung Kelas 7

Aplikasi ujian berbasis web untuk pelaksanaan **Sumatif Akhir Semester (SAS) Bahasa Lampung Kelas 7 SMP/MTs** yang dilengkapi fitur pengawasan kamera, alarm alami otomatis saat keluar aplikasi, dan pengiriman jawaban otomatis pada pelanggaran ke-3.

## Fitur Utama

1. **Halaman Login Siswa (`index.html`)**
   - Input **Nama Lengkap**, **Kelas** (`7A`–`7H`), dan **Kode Masuk** (default: `SASLAMPUNG7`).
   - Cek **Kamera Pengawas** dan tombol **Tes Alarm Alami** sebelum ujian dimulai.
2. **50 Soal Pilihan Ganda Lengkap (`js/questions.js`)**
   - **Nomor 1–25**: Bab 1 – *Bebalahan* (termasuk kotak teks dialog Dika & Rini untuk soal 11–14 sesuai file Word).
   - **Nomor 26–50**: Bab 2 – *Warahan Olah Kata: Teteduhan dan Teka-Teki Silang (TTS)*.
   - Seluruh soal disajikan sebagai teks murni sesuai naskah Word (tanpa gambar ilustrasi tambahan).
   - Penilaian otomatis: 2 poin per jawaban benar (skor maksimal 100).
3. **Kamera Pengawas Anti-Curang (`js/proctor.js`)**
   - Menampilkan video kamera siswa secara *live* di pojok kanan selama ujian.
   - Mendeteksi jika kamera ditutup / gelap total.
   - Mengambil foto snapshot otomatis pada awal ujian, secara berkala, saat terjadi pelanggaran keluar aplikasi, dan saat pengiriman jawaban.
4. **Suara Alarm Alami Otomatis (`js/alarm.js`)**
   - Menggunakan Web Audio API (nada lonceng akustik harmonik alami) + peringatan suara Bahasa Indonesia (*Speech Synthesis*) yang berbunyi otomatis ketika siswa berpindah tab, meminimalkan jendela, membuka aplikasi lain, atau keluar dari mode layar penuh (*fullscreen*).
5. **Aturan 3x Keluar = Auto-Submit**
   - Pelanggaran 1/3: Alarm alami berbunyi + modal peringatan.
   - Pelanggaran 2/3: Alarm alami berbunyi + modal peringatan terakhir.
   - **Pelanggaran 3/3**: Alarm berbunyi + **jawaban otomatis terkirim** dan ujian terkunci.
6. **Panel Pengawas / Guru (`pengawas.html`) & Google Spreadsheet**
   - Dilindungi PIN pengawas.
   - Mengubah **Kode Masuk**, **Durasi Ujian**, visibilitas skor siswa, dan **URL Web App Google Spreadsheet**.
   - Auto-sinkronisasi setiap 15 detik dari penyimpanan lokal, server lokal, dan **Google Spreadsheet** (`google-apps-script/Code.gs`).
   - Melihat rekap nilai, rincian 50 jawaban siswa, status pelanggaran, riwayat waktu kejadian, dan galeri **bukti foto kamera siswa** yang dikirim langsung ke Portal Pengawas (`js/camera-bridge.js` & `/api/snapshots`, terpisah dari Google Spreadsheet).
   - Ekspor hasil ke **CSV (Excel)** lengkap dengan jawaban nomor 1–50 dan pratinjau seluruh 50 soal beserta kunci jawaban & pembahasan.
   - Panduan lengkap menyambungkan Google Spreadsheet tersedia di [TUTORIAL_SPREADSHEET.md](TUTORIAL_SPREADSHEET.md) dan di tombol **Tutorial Spreadsheet** dalam Panel Pengawas.

## Cara Menjalankan

Jalankan server lokal dengan Python 3 (agar akses kamera di browser berjalan lancar dan data tersimpan di `data/submissions.json`):

```bash
python3 server.py 8070
```

Kemudian buka di browser:
- **Halaman Ujian Siswa**: `http://localhost:8070/index.html`
- **Panel Pengawas / Guru**: `http://localhost:8070/pengawas.html`

> **Catatan**: Jika suatu saat ingin menambahkan gambar pada nomor soal tertentu, simpan file gambar di `assets/images/` dan isi properti `image: "assets/images/nama-file.png"` pada soal tersebut di `js/questions.js`.
