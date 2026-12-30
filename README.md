# KuesionerAuto SIAKADU UNILA

![Lazy Student](https://img.shields.io/badge/made%20for-lazy%20students-0B3B8C)

Extension browser (Chrome, Edge, Brave, Opera) dan script console untuk membantu pengisian kuesioner perkuliahan (`list_angket`) serta simulasi kalkulator IPS/IPK dan export Excel/CSV KHS (`list_khs`) di SIAKADU Universitas Lampung (UNILA).

## Disclaimer

Gunakan tool ini seperlunya saja untuk membantu pengisian kuesioner pada akun SIAKADU milik sendiri, serta untuk kebutuhan belajar dan otomasi pribadi. Jangan gunakan tool ini untuk tindakan yang merugikan pihak lain, penyalahgunaan akun, manipulasi sistem, atau hal lain yang melanggar aturan kampus maupun hukum yang berlaku. Segala risiko dan tanggung jawab penggunaan sepenuhnya berada di tangan pengguna.

## Fitur Utama

- Deteksi NPM otomatis dari halaman `list_angket`, tanpa perlu edit kode manual.
- Melewati baris kuesioner yang kolom Valid-nya sudah tercentang.
- Pilihan nilai tetap (`1` sampai `4`) atau acak per pertanyaan (`3 s.d. 4`, `2 s.d. 4`, `1 s.d. 4`, serta rentang custom `Min s.d. Max`).
- Membaca form `#form_data` secara dinamis sebelum submit sehingga tetap aman jika jumlah pertanyaan berubah.
- Verifikasi respons server untuk mendeteksi halaman Error SIAKADU (yang tetap mengembalikan HTTP 200) atau sesi login yang habis agar tidak menampilkan status sukses palsu.
- Panel Shadow DOM bergaya biru-putih SIAKADU dengan konfirmasi inline, tombol perkecil (dock), tombol hentikan proses, serta bar navigasi cepat (`Beranda`, `Kuesioner`, `Simulasi KHS`).
- Auto-deteksi SIAKADU (`/siakad/*`): saat membuka halaman SIAKADU mana pun (misalnya Dashboard `/siakad/home`), kartu menu cepat muncul otomatis di pojok kanan bawah untuk pindah 1-klik ke Kuesioner atau Simulasi KHS.
- Simulasi KHS (`list_khs`): hitung simulasi IPS secara langsung dengan mengubah target nilai tiap mata kuliah (termasuk tombol cepat ubah semua nilai `T` menjadi `A` atau `B+`), proyeksi IPK kumulatif (dengan input SKS lulus sebelumnya), serta export tabel ke **Excel (.xls)** berformat rapi maupun **CSV** (`sep=,`).

## Cara 1: Pasang sebagai Extension (Disarankan)

Berlaku untuk Chrome, Edge, Brave, Opera, Vivaldi, dan browser berbasis Chromium lainnya.

### Instalasi
1. Download paket ZIP terbaru dari halaman [GitHub Releases](https://github.com/PututArli/SIAKADU-Auto-Kuesioner/releases/latest), lalu ekstrak ke sebuah folder (berisi `manifest.json`, `fill.js`, `khs.js`, `launcher.js`, `popup.html`, dan folder `icons/`).
2. Buka halaman ekstensi browser:
   - Chrome / Brave / Opera: ketik `chrome://extensions` di address bar.
   - Microsoft Edge: ketik `edge://extensions` di address bar.
3. Aktifkan **Developer mode** (Mode Pengembang) di pojok kanan atas.
4. Klik **Load unpacked** (Muat yang belum dibuka), lalu pilih folder `KuesionerAuto`.

### Pemakaian di SIAKADU
1. Login ke SIAKADU UNILA. Begitu masuk ke halaman `/siakad/*` (misalnya Dashboard `/siakad/home`), kartu menu cepat **KuesionerAuto** akan muncul otomatis di pojok kanan bawah (atau klik ikon extension di toolbar browser).
2. **Untuk mengisi Kuesioner (`/siakad/list_angket`):**
   - Pastikan NPM dan status jumlah kuesioner pada periode aktif sudah sesuai.
   - Pilih nilai pada dropdown **Pilihan Nilai**: angka tetap (`4`, `3`, `2`, atau `1`), preset acak per soal (`3 s.d. 4`, `2 s.d. 4`, `1 s.d. 4`), atau `Acak rentang custom (Min s.d. Max)`.
   - Klik **Uji 1** untuk mencoba satu kuesioner dulu atau **Isi Semua** untuk seluruh kuesioner yang belum valid, lalu klik **Lanjutkan**.
   - Setelah selesai, muat ulang halaman `list_angket` untuk memastikan kolom Diisi dan Valid sudah tercatat di server.
3. **Untuk Simulasi KHS & Export (`/siakad/list_khs`):**
   - Panel **Simulasi KHS** langsung membaca seluruh mata kuliah pada periode yang sedang aktif.
   - Ubah target nilai tiap mata kuliah (atau pakai tombol cepat **Isi T jadi A**, **Isi T jadi B+**, dan **Reset Asli**).
   - Isi **SKS Lulus Sebelumnya** jika ingin melihat **Proyeksi IPK Kumulatif**.
   - Klik **Export Excel (.xls)** untuk mengunduh tabel ber-border rapi siap buka di Excel, atau **Export CSV** untuk format CSV standar (`sep=,`).
4. Gunakan bar navigasi di bawah header panel (**Beranda**, **Kuesioner**, **Simulasi KHS**) untuk berpindah halaman dengan cepat.

Catatan saat memperbarui file: buka kembali `chrome://extensions`, klik tombol **Reload** pada kartu **KuesionerAuto SIAKADU UNILA**, lalu muat ulang halaman SIAKADU.

## Cara 2: Jalankan via DevTools Console (Tanpa Extension)

1. Login ke SIAKADU UNILA dan buka `https://siakadu.unila.ac.id/siakad/list_angket` (atau `/siakad/list_khs` untuk simulasi KHS).
2. Tekan `F12` (atau `Ctrl + Shift + I`) lalu buka tab **Console**.
3. Salin seluruh isi `fill.js` (atau `khs.js`), tempel ke Console, lalu tekan `Enter`.
4. Gunakan panel yang muncul di pojok kanan atas.

## Fungsi Console Opsional

Saat `fill.js` dijalankan lewat DevTools Console, helper berikut juga tersedia:

- `autoQuestionnaire.detectNpm()`: memeriksa NPM yang terdeteksi.
- `autoQuestionnaire.getPendingButtons()`: melihat daftar tombol kuesioner yang belum valid.
- `autoQuestionnaire.testFirst()`: menguji pengisian satu kuesioner pertama yang belum valid.
- `autoQuestionnaire.processAll()`: mengisi seluruh kuesioner yang belum valid.

## Troubleshooting Singkat

- Panel tidak muncul: pastikan kamu sudah login dan berada di halaman `https://siakadu.unila.ac.id/siakad/*` serta extension sudah aktif di `chrome://extensions`.
- NPM tidak terdeteksi: muat ulang halaman `list_angket`. Jika masih gagal, isi manual `NPM_OVERRIDE` pada objek `CONFIG` di `fill.js`.
- Muncul pesan sesi login habis: login ulang ke SIAKADU lalu buka kembali `list_angket`.
- Ingin memeriksa nilai acak yang dikirim: buka tab Console (`F12`), setiap kuesioner yang dikirim mencetak log `ratings=[...]`.

## Struktur File

- `manifest.json`: konfigurasi Chrome/Edge Extension (Manifest V3).
- `fill.js`: script pengisi kuesioner dan panel UI untuk `/siakad/list_angket`.
- `khs.js`: script simulasi kalkulator IPS/IPK dan export Excel/CSV untuk `/siakad/list_khs`.
- `launcher.js`: kartu menu cepat otomatis untuk halaman `/siakad/*` lainnya (misalnya `/siakad/home`).
- `popup.html`: tampilan popup saat ikon extension di toolbar diklik.
- `icons/`: logo extension (`icon.svg`, `icon16.png`, `icon48.png`, `icon128.png`).

## Kredit dan Sumber Awal

Proyek ini merupakan pengembangan dan pembaruan dari repo asli [dafahan/AutoKuesioner](https://github.com/dafahan/AutoKuesioner) (MIT License), diperbarui agar kompatibel dengan alur SIAKADU UNILA terbaru, mendukung Extension Manifest V3, deteksi NPM otomatis, pengacakan nilai per pertanyaan, simulasi KHS, dan export Excel/CSV.

## Lisensi

Proyek ini dilisensikan di bawah MIT License.
