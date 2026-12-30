# KuesionerAuto SIAKADU UNILA

![Lazy Student](https://img.shields.io/badge/made%20for-lazy%20students-0B3B8C)

Extension browser (Chrome, Edge, Brave, Opera) dan script console untuk membantu pengisian kuesioner perkuliahan (`list_angket`) serta simulasi IPS/IPK dan export CSV KHS (`list_khs`) di SIAKADU Universitas Lampung (UNILA).

## Disclaimer

Gunakan tool ini seperlunya saja untuk membantu pengisian kuesioner pada akun SIAKADU milik sendiri, serta untuk kebutuhan belajar dan otomasi pribadi. Jangan gunakan tool ini untuk tindakan yang merugikan pihak lain, penyalahgunaan akun, manipulasi sistem, atau hal lain yang melanggar aturan kampus maupun hukum yang berlaku. Segala risiko dan tanggung jawab penggunaan sepenuhnya berada di tangan pengguna.

## Fitur Utama

- Deteksi NPM otomatis dari halaman `list_angket`, tanpa perlu edit kode manual.
- Melewati baris kuesioner yang kolom Valid-nya sudah tercentang.
- Pilihan nilai tetap (`1` sampai `4`) atau acak per pertanyaan (`3 s.d. 4`, `2 s.d. 4`, `1 s.d. 4`, serta rentang custom `Min s.d. Max`).
- Membaca form `#form_data` secara dinamis sebelum submit sehingga tetap aman jika jumlah pertanyaan berubah.
- Verifikasi respons server untuk mendeteksi halaman Error SIAKADU (yang tetap mengembalikan HTTP 200) atau sesi login yang habis agar tidak menampilkan status sukses palsu.
- Panel Shadow DOM dengan konfirmasi inline, tombol perkecil (dock), dan tombol hentikan proses saat berjalan.
- **Auto-deteksi SIAKADU (`/siakad/*`):** Saat membuka halaman SIAKADU mana pun (misalnya Dashboard `/siakad/home`), kartu menu cepat langsung muncul otomatis di pojok kanan bawah untuk pindah 1-klik ke Kuesioner atau Simulasi KHS.
- **Simulasi KHS (`list_khs`):** Hitung simulasi IPS secara langsung dengan mengubah target nilai tiap mata kuliah (termasuk tombol cepat ubah semua nilai `T` menjadi `A` atau `B+`), proyeksi IPK kumulatif (dengan input SKS lulus sebelumnya), dan export tabel KHS asli maupun hasil simulasi ke file CSV.

## Cara 1: Pasang sebagai Extension (Disarankan)

Berlaku untuk Chrome, Edge, Brave, Opera, Vivaldi, dan browser berbasis Chromium lainnya.

### Instalasi
1. Siapkan folder proyek ini (`KuesionerAuto`) yang berisi `manifest.json`, `fill.js`, `popup.html`, dan folder `icons/`.
2. Buka halaman ekstensi browser:
   - Chrome / Brave / Opera: ketik `chrome://extensions` di address bar.
   - Microsoft Edge: ketik `edge://extensions` di address bar.
3. Aktifkan **Developer mode** (Mode Pengembang) di pojok kanan atas.
4. Klik **Load unpacked** (Muat yang belum dibuka), lalu pilih folder `KuesionerAuto`.

### Pemakaian
1. Login ke SIAKADU UNILA, lalu buka `https://siakadu.unila.ac.id/siakad/list_angket` (atau klik ikon extension di toolbar lalu klik **Buka Halaman Kuesioner**).
2. Panel **KuesionerAuto** akan muncul otomatis di pojok kanan atas.
3. Pastikan NPM dan status jumlah kuesioner pada periode aktif sudah sesuai.
4. Pilih nilai pada dropdown **Pilihan Nilai**:
   - Angka tetap (`4`, `3`, `2`, atau `1`),
   - Preset acak per soal (`Acak per soal: 3 s.d. 4`, `2 s.d. 4`, atau `1 s.d. 4`), atau
   - `Acak rentang custom (Min s.d. Max)` lalu atur batas Min dan Max.
5. Klik **Uji 1** untuk mencoba satu kuesioner terlebih dahulu, atau klik **Isi Semua** untuk memproses seluruh kuesioner yang belum valid, lalu konfirmasi dengan tombol **Lanjutkan**.
6. Setelah selesai, muat ulang halaman `list_angket` untuk memastikan kolom Diisi dan Valid sudah tercatat di server.

Catatan saat memperbarui file: buka kembali `chrome://extensions`, klik tombol **Reload** pada kartu **KuesionerAuto SIAKADU UNILA**, lalu muat ulang halaman `list_angket`.

## Cara 2: Jalankan via DevTools Console (Tanpa Extension)

1. Login ke SIAKADU UNILA dan buka `https://siakadu.unila.ac.id/siakad/list_angket`.
2. Tekan `F12` (atau `Ctrl + Shift + I`) lalu buka tab **Console**.
3. Salin seluruh isi `fill.js`, tempel ke Console, lalu tekan `Enter`.
4. Gunakan panel **KuesionerAuto** yang muncul di pojok kanan atas.

## Fungsi Console Opsional

Saat dijalankan lewat DevTools Console, helper berikut juga tersedia:

- `autoQuestionnaire.detectNpm()`: memeriksa NPM yang terdeteksi.
- `autoQuestionnaire.getPendingButtons()`: melihat daftar tombol kuesioner yang belum valid.
- `autoQuestionnaire.testFirst()`: menguji pengisian satu kuesioner pertama yang belum valid.
- `autoQuestionnaire.processAll()`: mengisi seluruh kuesioner yang belum valid.

## Troubleshooting Singkat

- Panel tidak muncul: pastikan URL halaman benar-benar `https://siakadu.unila.ac.id/siakad/list_angket` dan tabel kuesioner sudah tampil.
- NPM tidak terdeteksi: muat ulang halaman `list_angket`. Jika masih gagal, isi manual `NPM_OVERRIDE` pada objek `CONFIG` di `fill.js`.
- Muncul pesan sesi login habis: login ulang ke SIAKADU lalu buka kembali `list_angket`.
- Ingin memeriksa nilai acak yang dikirim: buka tab Console (`F12`), setiap kuesioner yang dikirim mencetak log `ratings=[...]`.

## Struktur File

- `manifest.json`: konfigurasi Chrome/Edge Extension (Manifest V3).
- `fill.js`: script pengisi kuesioner dan panel UI untuk `/siakad/list_angket`.
- `khs.js`: script simulasi kalkulator IPS/IPK dan export CSV untuk `/siakad/list_khs`.
- `launcher.js`: kartu menu cepat otomatis untuk halaman `/siakad/*` lainnya (misalnya `/siakad/home`).
- `popup.html`: tampilan popup saat ikon extension di toolbar diklik.
- `icons/`: logo extension (`icon.svg`, `icon16.png`, `icon48.png`, `icon128.png`).

## Kredit dan Sumber Awal

Proyek ini merupakan pengembangan dan pembaruan dari repo asli [dafahan/AutoKuesioner](https://github.com/dafahan/AutoKuesioner) (MIT License), diperbarui agar kompatibel dengan alur SIAKADU UNILA terbaru, mendukung Extension Manifest V3, deteksi NPM otomatis, dan pengacakan nilai per pertanyaan.
