# Aplikasi Kas Sederhana (Dengan Login Admin & User)

Aplikasi pencatatan arus kas berbasis web (HTML, CSS, JavaScript) dengan sistem **Login** berbasis hak akses (**Admin** untuk mengelola data dan **User** hanya untuk melihat data), penyimpanan lokal (`localStorage`), serta perhitungan saldo berjalan secara otomatis.

## Hak Akses & Akun Demo

| Role | Username | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | Melihat tabel kas, **Tambah Transaksi** (`Simpan`/`Batal`), dan **Hapus Transaksi** (`Hapus`/`Batal`) |
| **User** | `user` | `user123` | **Hanya melihat** daftar transaksi kas dan saldo akhir (*read-only*) |

## Fitur Utama

1. **Menu Login & Kontrol Akses (Role-Based)**
   - Pengguna wajib login terlebih dahulu sebelum mengakses data kas.
   - **Menu Admin:** Menampilkan tombol aksi **+ Tambah Transaksi** dan **Hapus Transaksi**, serta mengizinkan pemilihan baris pada tabel.
   - **Menu User:** Menyembunyikan seluruh tombol manipulasi data sehingga pengguna hanya dapat melihat laporan kas.
   - Tombol **Keluar** untuk mengakhiri sesi atau berganti peran antara Admin dan User.
2. **Tabel Kas Utama**
   Menampilkan daftar transaksi dengan kolom:
   `No | Tanggal | Keterangan | Debit | Kredit | Saldo`
3. **Tambah Transaksi (Khusus Admin)**
   - Membuka form input transaksi (`Tanggal`, `Keterangan`, `Debit`, `Kredit`).
   - Tombol **Simpan**: menyimpan transaksi baru dan menghitung ulang saldo secara otomatis.
   - Tombol **Batal**: menutup form tanpa menyimpan perubahan.
4. **Hapus Transaksi (Khusus Admin)**
   - Dapat memilih transaksi langsung dari baris tabel maupun melalui dropdown pada dialog konfirmasi.
   - Tombol **Hapus**: menghapus transaksi terpilih dan memperbarui nomor urut serta saldo.
   - Tombol **Batal**: membatalkan penghapusan dan kembali ke halaman utama.

## Struktur Folder

```text
aplikasi-kas/
├── index.html      # Halaman Login, Tabel Kas Utama & Modal Tambah/Hapus
├── style.css       # Tampilan antarmuka responsif untuk Login & Dashboard
├── script.js       # Logika autentikasi role, saldo berjalan, tambah & hapus
├── .gitignore      # Konfigurasi file yang diabaikan Git
└── README.md       # Dokumentasi proyek
```

## Cara Menjalankan & Publish ke GitHub Pages

1. Ekstrak folder `aplikasi-kas` dan unggah seluruh isinya ke repository GitHub Anda.
2. Buka menu **Settings** > **Pages** di repository GitHub.
3. Pada bagian **Branch**, pilih `main` dan folder `/ (root)`, lalu klik **Save**.
4. Buka URL GitHub Pages Anda dan uji login menggunakan akun `admin` maupun `user`.
