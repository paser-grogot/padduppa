# Catatan Fitur PADDUPPA Marketplace v4.4 (Kabupaten Soppeng)

## Penyesuaian untuk Kabupaten Soppeng
- Nama aplikasi: PADDUPPA, slogan "Semua Kebutuhan, Satu Aplikasi" (judul halaman, footer, ketentuan & kebijakan, pesan WhatsApp/email).
- Banner beranda dan logo pojok kiri atas memakai banner Padduppa.
- Warna disesuaikan dengan banner: hijau tua dan emas.
- Kecamatan (8): Lalabata, Marioriwawo, Liliriaja, Lilirilau, Marioriawa, Donri-Donri, Ganra, Citta.
- Kategori awal mengikuti banner: Fashion, Kuliner, Rumah Tangga, Elektronik, Pertanian, Lainnya.
- Nama fungsi pemasangan sekarang `setupPadduppa` (dulu `setupPasera`), menu sheet "PADDUPPA Admin".

## Login Admin (tambahan)
- Tombol **Admin** di bilah atas, **Login Admin** di footer, dan tautan **Masuk sebagai Admin** di form Masuk. Hanya akun berperan ADMIN yang bisa masuk lewat sini; setelah masuk, Panel Admin langsung terbuka.
- Membuat admin pertama: buka Google Sheet > menu **PADDUPPA Admin > Buat / jadikan admin** (muat ulang Sheet bila menu belum muncul). Isi nomor WhatsApp; bila nomor sudah terdaftar akan dijadikan admin, bila belum akan diminta nama dan kata sandi.

Jika menu tidak muncul di layar lebar, perkecil tampilan browser (Ctrl dan minus).

## Dua peran admin
- **Admin Utama** (menu: Buat / jadikan admin): akses penuh.
- **Staf Admin** (menu: Buat / jadikan staf admin): bisa Verifikasi Barang, Penilaian, Laporan, Reset Sandi (kecuali akun admin/staf), dan Pengguna. Tab 2 Pembayaran dan tab 3-7 (Harga, Promo Gratis, Promo Harga, Grosir, Perpanjangan) tidak muncul dan ditolak juga oleh server.
- Alur iklan berbayar: penjual unggah bukti bayar > **Admin Utama** verifikasi pembayaran > iklan masuk antrean **Verifikasi Barang** > Staf Admin atau Admin Utama menyetujui.
- **Titik merah**: muncul di tombol Panel Admin, tab Panel Admin, dan sub-tab (Verifikasi Barang, Pembayaran khusus Admin Utama, Laporan, Reset Sandi) bila ada yang menunggu tindakan. Diperbarui otomatis sekitar tiap 45 detik selama halaman terbuka.
- Keduanya masuk lewat tombol **Admin**. Akun staf tidak bisa mengubah atau mereset sandi akun admin/staf.

## Email untuk reset kata sandi
- Pendaftaran dan login tetap memakai nomor WhatsApp. **Email wajib diisi** saat daftar dan di Profil (admin dan staf juga).
- Lupa kata sandi: isi nomor WhatsApp + email terdaftar. Jika **cocok**, kode 6 angka dikirim otomatis ke email itu. Pesan di layar selalu sama, cocok atau tidak, supaya data akun tidak bocor.
- Mengisi atau mengganti email di Profil meminta **kata sandi saat ini**.
- Akun lama (termasuk admin/staf dari menu Sheet) yang belum punya email otomatis diarahkan ke Profil untuk mengisinya.
- Pilihan **WhatsApp (lewat admin)** tetap ada sebagai cadangan. Kuota email harian Apps Script terbatas (sekitar 100/hari untuk Gmail biasa); bila habis, pakai pilihan WhatsApp.

## Pasang baru (sheet baru)
1. Buat Google Sheet baru > Extensions > Apps Script.
2. Hapus isi Code.gs lalu tempel isi `apps_script/Code.gs`. Tambah file HTML bernama `Index`, tempel isi `apps_script/Index.html`. Isi `appsscript.json` bila perlu (Project Settings > Show manifest).
3. Jalankan fungsi `setupPadduppa` sekali dan izinkan akses.
4. Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
5. Buka Panel Admin > 3. Harga & Promo, isi harga, rekening/QRIS, dan WhatsApp admin.

Catatan: daftar kecamatan dan kategori hanya diisi otomatis saat sheet LOCATIONS / CATEGORIES masih kosong.

# PADDUPPA Marketplace v4.4

## Perubahan di v4.4
- **Perpanjangan berbayar:** tombol Perpanjang di Toko saya dibuka saat sisa masa tayang 7 hari atau kurang (atau sudah berakhir). Biaya masuk Tagihan iklan yang sama (ikut potongan grosir); iklan diperpanjang setelah admin memverifikasi pembayaran. Tambahan hari dihitung dari tanggal berakhir. Permintaan tak dibayar 7 hari dibatalkan otomatis; penjual bisa membatalkan sendiri.
- **Admin > 7. Perpanjangan:** atur harga perpanjangan (kosong = harga dasar) dan lama perpanjangan (kosong = masa tayang); jadwal **Promo Perpanjangan Gratis** (dengan batas per penjual); **Bonus Perpanjangan Massal** gratis untuk semua iklan.
- **Admin > Penilaian:** hapus penilaian melanggar dengan alasan wajib (terlihat pembeli di Akun > Penilaian), pilihan "Hapus & blokir kode".
- Ketentuan & Kebijakan versi 1.1 (perpanjangan, bonus massal, penghapusan penilaian).
- Kolom baru (dibuat otomatis oleh setupPadduppa): renew_status, renew_fee, renew_requested_at di PRODUCTS; note di CONTACT_CODES; setting RENEW_FEE dan RENEW_DAYS.

# PADDUPPA Marketplace v4.3

## Perubahan di v4.3
- **Penilaian boleh diperbarui:** satu pembeli = satu penilaian per produk, tetapi bintang/komentar bisa diubah kapan saja dengan kode yang sama (Akun > Penilaian > Ubah penilaian). Jumlah penilaian tidak bertambah; rata-rata mengikuti nilai terbaru; ulasan yang diubah diberi tanda "(diperbarui)". Kolom baru `updated_at` di sheet RATINGS (dibuat otomatis).
- **Ketentuan & Kebijakan** (12 bagian) bisa dibuka semua pengunjung dari tombol "Ketentuan" di bilah atas (desktop), tautan di bawah kolom cari (HP), footer, form Daftar, dan form Jual. Bagian Biaya & promo menampilkan angka yang berlaku saat ini (otomatis dari pengaturan admin). Teks ada di fungsi `policySections()` di Index.html; versi/tanggal di `POLICY_VERSION` dan `POLICY_DATE`.

# PADDUPPA Marketplace v4.2

## Perubahan di v4.2
- Logo di pojok kiri atas diganti dengan logo PADDUPPA terbaru (tinggi 48 px, 40 px di HP kecil), menggantikan kotak "P" + teks lama.

# PADDUPPA Marketplace v4.1

## Perubahan di v4.1
- **Bintang lima terisi sebagian** di kartu dan detail barang: warna oranye mengisi sesuai rata-rata (mis. 4,3 = 4 bintang penuh + 30% bintang kelima). Barang tanpa penilaian menampilkan lima bintang abu-abu dan tulisan "Belum ada penilaian".
- **Profil singkat penjual** di halaman barang: inisial/avatar, nama toko, anggota sejak, kecamatan, jumlah iklan aktif, dan rating penjual (rata-rata seluruh penilaian pada semua produknya, plus jumlah penilaian dan jumlah produk).

# PADDUPPA Marketplace v4.0

## Perubahan di v4.0
- **Banner beranda** (gambar PADDUPPA) menggantikan hero lama; hanya tampil di beranda tanpa pencarian/filter. Klik banner = mulai jual.
- **Layar login tertutup dengan benar** saat menekan "Masuk untuk menghubungi penjual"; setelah masuk, kembali ke barang tadi.
- **Rating bintang dengan kode unik:** kode (mis. RT-7K3M9Q) muncul saat pembeli menekan "Hubungi penjual via WhatsApp", dipakai di Akun > Penilaian untuk memberi 1-5 bintang (1x per kode). Rating tampil di kartu, detail barang, dan profil penjual; tetap tersimpan walau iklan sudah terhapus.
- **doGet** boleh disematkan di bingkai (untuk PWA). Folder `pwa/` terpisah berisi pembungkus GitHub Pages.
- Pengaturan baru di SETTINGS: `PWA_URL` (opsional).

# PADDUPPA Marketplace v3.9

## Perubahan di v3.9
- **Warna:** semua warna kini ditulis langsung (bukan variabel CSS) dan halaman menolak mode gelap otomatis browser, supaya menu terpilih & tombol Simpan selalu terlihat. Palet warna tidak diubah.
- **Stok barang:** form pasang/edit iklan punya kolom *Jumlah stok* (tidak memengaruhi biaya). Penjual bisa Ubah stok, Terjual 1 (stok -1), atau Semua terjual. Stok 0 = iklan terhapus permanen. Stok tampil di kartu dan detail barang.
- **Jatah promo:** teks biaya di form Jual menampilkan jumlah postingan promo, mis. "Biaya Rp500 (harga promo) per iklan sebanyak 10 postingan untuk masa tayang 30 hari", plus sisa jatah penjual.
- **Ikon mata** di semua kolom kata sandi.
- **Lupa kata sandi:** tombol dibuat jelas di form Masuk; label saluran WhatsApp menyesuaikan (otomatis / dikirim admin).

# PADDUPPA Marketplace v3.8

## Perubahan di v3.8
1. **Lebih cepat & tidak tampak error saat jeda.** Data publik (katalog, kategori, promo) di-cache di server 2 menit dan otomatis dibuang saat ada perubahan; browser menampilkan katalog terakhir langsung lalu menyegarkannya; foto dikompres lebih kecil (unggah lebih cepat); penghapusan foto di Drive paralel; sinkron tagihan tidak menulis ulang sheet bila tidak berubah. Saat menunggu muncul garis progres + tulisan "Sedang memproses, mohon tunggu...". Gagal muat otomatis dicoba ulang 2x sebelum menampilkan pesan error.
2. **Pembaruan otomatis.** Browser memeriksa nomor versi data (`getDataVersion`, sangat ringan) tiap N detik (default 45, atur di Panel Admin > 3. Harga). Jika ada perubahan, katalog (dan Toko saya / antrean admin yang sedang terbuka) diperbarui sendiri. Berhenti bila halaman tersembunyi atau tidak ada aktivitas 10 menit.
3. **Promo harga & grosir.** Panel Admin: *4. Promo Gratis*, *5. Promo Harga* (harga per iklan sementara), *6. Grosir* (potongan bertingkat berdasarkan jumlah iklan dalam satu tagihan).
4. **Hapus iklan = hapus permanen** (baris sheet + semua foto di Drive). Iklan REMOVED lama ikut dibersihkan. Iklan yang diturunkan admin karena laporan kini berstatus REJECTED dengan alasan, agar penjual tahu.
5. **Login 24 jam.** Sesi lama (30 hari) otomatis tidak berlaku; halaman otomatis meminta login ulang saat 24 jam habis.

## Cara update v3.8
Timpa `Code.gs` + `Index.html`, jalankan `setupPadduppa` sekali (menambah sheet WHOLESALE, kolom baru, membersihkan iklan REMOVED & sesi lama), lalu Deploy versi baru.

# PADDUPPA Marketplace v3.7

## Perubahan di v3.7
1. **Verifikasi barang diperbaiki.** Penyebabnya: urutan kolom sheet `PRODUCTS` tidak sama dengan urutan di kode, jadi data tersimpan bergeser dan `status` tidak pernah `PENDING_REVIEW`. Sekarang data ditulis sesuai urutan kolom sheet yang sebenarnya, dan baris lama yang bergeser dirapikan otomatis.
2. **Verifikasi akun dihapus.** Akun langsung aktif. Ditambah **Lupa kata sandi** lewat WhatsApp atau Email untuk semua akun (user dan admin).
3. **Harga & promo iklan dari Panel Admin** (tab *3. Harga & Promo*): harga per iklan, masa tayang, kuota gratis, info rekening/QRIS, dan jadwal promo iklan gratis.
   Penjual melihat total tagihan semua iklan yang belum dibayar, unggah satu bukti bayar, lalu admin verifikasi (tab *2. Pembayaran*) dan setujui barang (tab *1. Verifikasi Barang*).

## Alur iklan
- Promo gratis sedang berjalan -> gratis -> antre *Verifikasi Barang*.
- Kuota gratis per akun masih ada -> gratis -> antre *Verifikasi Barang*.
- Selain itu -> berbayar (status `PENDING_PAYMENT`) -> masuk tagihan penjual -> bukti bayar -> admin verifikasi pembayaran -> *Verifikasi Barang* (atau langsung tayang lewat tombol "Verifikasi & tayangkan").

## Lupa kata sandi
- **Email**: otomatis, butuh email di profil penjual (kolom opsional saat daftar / di tab Profil).
- **WhatsApp**: jika `WA_GATEWAY_TOKEN` di sheet `SETTINGS` diisi (layanan gateway Fonnte), kode terkirim otomatis. Jika kosong, permintaan masuk ke Panel Admin > *Reset Sandi*; admin menekan "Buat kode & kirim via WA" lalu mengirim kode ke nomor pengguna.
- Kode 6 angka, berlaku 15 menit (60 menit untuk kode dari admin), maksimal 5 kali salah, sekali pakai. Setelah reset, semua sesi lama akun keluar.

## Cara Update
1. Salin `apps_script/Code.gs` dan `apps_script/Index.html` ke project Apps Script PADDUPPA (timpa).
2. Jalankan **`setupPadduppa`** sekali dari editor. Izinkan akses baru (kirim email). Ini akan: menambah sheet `PROMOS`, `INVOICES`, `PASSWORD_RESETS`; menambah kolom `email`, `promo_id`, `invoice_id`; mengaktifkan akun yang masih menunggu verifikasi; mengubah mode `FREE_TRIAL` lama menjadi satu promo tanpa tanggal akhir; dan merapikan baris `PRODUCTS` yang bergeser.
3. **Deploy > Manage deployments > Edit > Version: New version > Deploy**.
4. Buka Panel Admin > *3. Harga & Promo*, isi harga, info rekening, dan WhatsApp admin.
