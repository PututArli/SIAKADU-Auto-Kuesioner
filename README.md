# KuesionerAuto SIAKADU UNILA

![Lazy Student](https://img.shields.io/badge/made%20for-lazy%20students-blueviolet)

Tool otomatis untuk mengisi kuesioner perkuliahan mahasiswa Universitas Lampung (UNILA) di halaman `https://siakadu.unila.ac.id/siakad/list_angket`. Bisa dipasang sebagai **Extension browser (Chrome / Edge / Brave / Opera)** atau dijalankan langsung lewat **DevTools Console**.

> **Disclaimer:** Tool ini dibuat untuk kebutuhan otomasi pribadi dan pembelajaran. Pastikan penggunaan tetap sesuai aturan dan kebijakan kampus.

---

## Fitur Utama

- **Auto-detect NPM:** NPM terbaca otomatis dari halaman `list_angket`, tidak perlu edit kode manual.
- **Auto-skip yang sudah selesai:** Hanya memproses kuesioner yang kolom **Valid**-nya belum tercentang.
- **Pilihan nilai tetap atau acak per pertanyaan:**
  - Nilai tetap: `4` (Sangat Baik), `3` (Baik), `2` (Cukup), atau `1` (Kurang).
  - Preset acak: `Acak 3 – 4`, `Acak 2 – 4`, atau `Acak 1 – 4`.
  - **Acak Rentang Custom (Min – Max):** bebas atur batas bawah dan atas (`1`–`4`); tiap soal diacak terpisah.
- **Dynamic form parsing:** Membaca form `#form_data` secara dinamis sebelum submit sehingga tetap aman jika jumlah pertanyaan berubah.
- **Verifikasi respons server:** Mendeteksi halaman Error SIAKADU (yang tetap mengembalikan HTTP 200) atau sesi login habis agar tidak muncul status sukses palsu.

---

## Cara 1: Pasang sebagai Extension (Disarankan)

Berlaku untuk Chrome, Edge, Brave, Opera, Vivaldi, dan browser berbasis Chromium lainnya.

### Instalasi
1. Download atau siapkan folder proyek ini (`KuesionerAuto`) yang berisi `manifest.json`, `fill.js`, dan `popup.html`.
2. Buka halaman ekstensi di browser:
   - **Chrome / Brave / Opera:** ketik `chrome://extensions` di address bar.
   - **Microsoft Edge:** ketik `edge://extensions` di address bar.
3. Aktifkan **Developer mode** (Mode Pengembang) di pojok kanan atas.
4. Klik **Load unpacked** (Muat yang belum dibuka).
5. Pilih folder `KuesionerAuto`.

### Pemakaian
1. Login ke SIAKADU UNILA, lalu buka `https://siakadu.unila.ac.id/siakad/list_angket` (atau klik ikon extension di toolbar lalu klik **Buka Halaman Kuesioner**).
2. Panel **KuesionerAuto SIAKADU** akan muncul otomatis di pojok kanan atas.
3. Pastikan **NPM** dan jumlah **Belum diisi** sudah sesuai.
4. Pilih mode di dropdown **Pilihan Nilai**:
   - Pilih angka tetap (`4` / `3` / `2` / `1`), atau
   - Pilih mode **🎲 Acak** (`Acak 3 – 4`, `Acak 2 – 4`, `Acak 1 – 4`), atau
   - Pilih **🎲 Acak Rentang Custom (Min – Max)** lalu atur nilai **Min** dan **Max**.
5. Klik **🧪 Test 1** untuk mencoba 1 kuesioner dulu (disarankan), atau langsung klik **🚀 Isi Semua** untuk mengisi seluruh kuesioner yang belum valid.
6. Setelah selesai, **refresh** halaman `list_angket` untuk memastikan kolom **Diisi** dan **Valid** sudah tercentang semua.

> **Catatan saat update kode:** Jika kamu mengedit file di folder ini, buka lagi `chrome://extensions` lalu klik tombol **Reload (↻)** pada kartu **KuesionerAuto SIAKADU UNILA**, kemudian refresh halaman `list_angket`.

---

## Cara 2: Jalankan via DevTools Console (Tanpa Extension)

1. Login ke SIAKADU UNILA dan buka `https://siakadu.unila.ac.id/siakad/list_angket`.
2. Tekan `F12` (atau `Ctrl + Shift + I`) lalu buka tab **Console**.
3. Salin seluruh isi file `fill.js`, tempel di Console, lalu tekan `Enter`.
4. Gunakan panel **KuesionerAuto SIAKADU** di pojok kanan atas sama seperti langkah pemakaian di atas.

---

## Fungsi Console Opsional

Khusus jika dijalankan lewat DevTools Console, kamu juga bisa memanggil helper berikut:

- `autoQuestionnaire.detectNpm()` — cek NPM yang terdeteksi.
- `autoQuestionnaire.getPendingButtons()` — lihat daftar tombol kuesioner yang belum valid.
- `autoQuestionnaire.testFirst()` — tes isi 1 kuesioner pertama yang belum valid.
- `autoQuestionnaire.processAll()` — isi semua kuesioner yang belum valid.

---

## Troubleshooting Singkat

- **Panel tidak muncul:** Pastikan URL halaman benar-benar `https://siakadu.unila.ac.id/siakad/list_angket` (bukan halaman dashboard/login) dan tabel kuesioner sudah tampil.
- **NPM tidak terdeteksi:** Refresh halaman `list_angket`. Jika tetap tidak terbaca, isi manual `NPM_OVERRIDE` di bagian `CONFIG` pada `fill.js`.
- **Gagal dengan pesan "Session expired":** Sesi login SIAKADU habis; login ulang lalu buka `list_angket` kembali.
- **Ingin cek nilai acak yang terkirim:** Buka tab **Console** (`F12`), tiap kuesioner yang dikirim akan mencetak log `ratings=[...]`.

---

## Struktur File

- `manifest.json` - konfigurasi Chrome/Edge Extension (Manifest V3).
- `fill.js` - script utama pengisi kuesioner dan panel UI.
- `popup.html` - tampilan popup saat ikon extension di toolbar diklik.
- `icons/` - logo extension (`icon.svg`, `icon16.png`, `icon48.png`, `icon128.png`).

## Kredit & Sumber Awal

Proyek ini merupakan pengembangan dan pembaruan dari repo asli [dafahan/AutoKuesioner](https://github.com/dafahan/AutoKuesioner) (MIT License), diperbarui agar kompatibel dengan alur SIAKADU UNILA terbaru, mendukung mode Extension Manifest V3, deteksi NPM otomatis, dan acak rating per pertanyaan.

## Lisensi

Proyek ini dilisensikan di bawah [MIT License](LICENSE).
