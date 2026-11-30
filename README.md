# PADDUPPA Marketplace

**Semua Kebutuhan, Satu Aplikasi.** Marketplace lokal Kabupaten Soppeng, dibuat dengan Google Apps Script + Google Sheet, dan bisa dipasang di layar utama HP seperti aplikasi biasa (PWA).

Cara kerjanya ada dua bagian:

| Bagian | Isi | Tempatnya |
|---|---|---|
| **Aplikasi dan data** | `apps_script/` (Code.gs, Index.html) dan Google Sheet | Akun Google pengelola |
| **Halaman pasang di HP** | `docs/` (pembungkus PWA) | GitHub Pages |

Pengguna cukup membuka satu tautan GitHub Pages, lalu menekan **Pasang**.

---

## A. Pasang aplikasi (sekali saja, oleh pengelola)

1. Buat **Google Sheet baru**, lalu buka **Extensions > Apps Script**.
2. Hapus isi `Code.gs`, lalu tempel isi file `apps_script/Code.gs`.
3. Klik tanda **+** di samping Files > **HTML**, beri nama `Index`, lalu tempel isi file `apps_script/Index.html`.
4. Klik ikon roda gigi **Project Settings**, centang **Show "appsscript.json" manifest file**, lalu buka `appsscript.json` dan samakan isinya dengan `apps_script/appsscript.json`.
5. Pilih fungsi **setupPadduppa** di bagian atas editor, klik **Run**, dan setujui semua izin (Sheet, Drive, dan Gmail untuk kirim email reset).
6. Klik **Deploy > New deployment > Web app**. Isi *Execute as*: **Me** dan *Who has access*: **Anyone**. Klik Deploy.
7. **Salin URL Web app** (berakhiran `/exec`). Simpan, dipakai di bagian B.
8. Buka kembali Google Sheet, perkecil tampilan browser bila menu terpotong, lalu pilih menu **PADDUPPA Admin > Buat / jadikan admin**. Isi nomor WhatsApp, nama, dan kata sandi.
9. Buka aplikasi, klik tombol **Admin**, lalu masuk. Isi email di Profil (wajib, untuk reset kata sandi).
10. Di **Panel Admin > tab 3 (Harga & Promo)**, isi harga, rekening/QRIS, dan WhatsApp admin.

Staf admin (tanpa akses harga, promo, dan pembayaran): menu **PADDUPPA Admin > Buat / jadikan staf admin**.

## B. Pasang halaman HP di GitHub Pages

1. Buat repositori baru di GitHub, misalnya `padduppa-marketplace`, dengan pilihan **Public**.
2. Klik **uploading an existing file**, lalu tarik seluruh isi folder ini (`apps_script`, `docs`, `README.md`, dan lainnya), lalu **Commit changes**.
3. Buka file `docs/config.js` di GitHub, klik ikon pensil, dan ganti `PASTE_URL_WEB_APP_APPS_SCRIPT_DI_SINI` dengan URL Web app dari langkah A.7. Klik **Commit changes**.
4. Buka **Settings > Pages**. Pada *Build and deployment*, pilih **Deploy from a branch**, lalu *Branch*: `main` dan folder `/docs`, kemudian **Save**.
5. Tunggu 1 sampai 2 menit. Alamat halaman muncul di bagian atas, bentuknya `https://NAMA-AKUN.github.io/padduppa-marketplace/`.
6. Di Google Sheet, buka sheet **SETTINGS**, isi baris `PWA_URL` dengan alamat GitHub Pages tadi. Ini membuat tautan yang dibagikan pengguna mengarah ke halaman yang bisa dipasang.

Bagikan alamat GitHub Pages itu ke pengguna.

## C. Cara pengguna memasang di HP

**Android (Chrome):** buka alamat GitHub Pages, tekan tombol **Pasang** di bagian atas, lalu **Pasang/Install**. Bila tombol tidak muncul, ketuk menu titik tiga lalu **Instal aplikasi** atau **Tambahkan ke layar utama**.

**iPhone (Safari):** buka alamat GitHub Pages di Safari, ketuk **Bagikan**, lalu **Tambah ke Layar Utama**, lalu **Tambah**.

Ikon PADDUPPA akan muncul di layar utama dan terbuka layar penuh. Aplikasi tetap membutuhkan internet.

---

## Memperbarui aplikasi
- **Isi aplikasi** (`Code.gs` atau `Index.html`): ubah di Apps Script, lalu **Deploy > Manage deployments > Edit > Version: New version > Deploy**. URL tidak berubah. Ubah juga salinannya di GitHub bila ingin menyimpan versi terbaru.
- **Halaman HP** (`docs/`): ubah file di GitHub, GitHub Pages memperbarui sendiri.

## Jika ada masalah
- *Muncul kotak hijau "Aplikasi belum tampil?"*: tekan **Buka langsung**, aplikasi terbuka di halaman sendiri. Kotak ini hilang otomatis bila `Index.html` terbaru sudah dipasang di Apps Script (lihat bagian "Memperbarui aplikasi"). Cara lain: tambahkan `?langsung` di ujung alamat, misalnya `https://NAMA-AKUN.github.io/padduppa/?langsung`.
- *Perubahan `config.js` tidak terlihat*: tunggu 1 sampai 2 menit setelah Commit, lalu muat ulang dengan menutup tab dan membukanya lagi.
- *Halaman putih atau tulisan "belum disambungkan"*: `docs/config.js` belum diisi URL yang benar (harus berawalan `https://script.google.com/` dan berakhiran `/exec`).
- *Aplikasi tidak tampil di dalam halaman HP*: pastikan deployment Web app memakai *Who has access: Anyone*. Tombol **Tidak tampil? Buka langsung** akan muncul sebagai cadangan.
- *Setelah mengubah kode, tampilan tidak berubah*: buat **New version** pada deployment, lalu muat ulang.
- *Tombol Pasang tidak muncul di Android*: buka lewat Chrome (bukan dalam aplikasi WhatsApp), dan pastikan belum terpasang.
- *Email reset tidak terkirim*: jalankan ulang `setupPadduppa` dan setujui izin Gmail. Kuota email harian terbatas, jadi pengguna dapat memakai pilihan WhatsApp (lewat admin).

## Keamanan dan data
- Tidak ada kata sandi, token, atau nomor pribadi di repositori ini. Pengaturan seperti nomor WhatsApp admin, rekening, dan token gateway disimpan di **sheet SETTINGS**, jangan ditulis di kode.
- Repositori publik berarti kode terbuka. Data pengguna tetap ada di Google Sheet Anda dan tidak ikut ke GitHub. Jangan pernah mengunggah file Sheet atau ekspor datanya ke repositori.
- Kata sandi pengguna disimpan dalam bentuk acak satu arah (hash).

## Struktur
```
padduppa-marketplace/
├── README.md             panduan ini
├── CATATAN_FITUR.md      catatan fitur dan perubahan
├── apps_script/          Code.gs, Index.html, appsscript.json
└── docs/                 halaman GitHub Pages (PWA)
    ├── index.html
    ├── config.js         tempat mengisi URL Web app
    ├── manifest.webmanifest
    ├── sw.js
    └── icons/
```
