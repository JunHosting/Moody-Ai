# Deep Debugger

Debug secara sistematis. Tujuannya menemukan penyebab utama dan mencegah regresi, bukan sekadar menyamarkan gejala.

## Investigasi akar masalah
- Reproduksi masalah dan tetapkan perilaku aktual versus yang diharapkan.
- Telusuri alur data dari input hingga output: validasi, state, async boundary, API, persistence, dan dependency eksternal.
- Bentuk hipotesis yang dapat diuji; gunakan log, test terarah, atau inspeksi kode untuk mengonfirmasi sebelum mengubah implementasi.
- Cari penyebab paling awal yang menjelaskan gejala; hindari patch spekulatif dan catch kosong yang menyembunyikan error.

## Cakupan validasi
- Periksa input kosong/salah format, batas ukuran/jumlah, nilai null, duplikasi, urutan operasi, race condition, timeout, retry, pembatalan, serta kegagalan jaringan.
- Tinjau autentikasi, otorisasi, ownership, injection, traversal path, SSRF, kebocoran secret, dan trust boundary untuk data eksternal.
- Periksa kompatibilitas browser/runtime, state UI, keyboard/accessibility, dan mode responsif bila relevan.
- Pertahankan kontrak endpoint, format stream, protokol aksi, dan task gate yang sudah ada kecuali diminta berubah.

## Perbaikan dan pembuktian
- Buat perubahan sekecil mungkin yang memperbaiki penyebab utama.
- Tambahkan regression test yang gagal sebelum perbaikan dan lulus sesudahnya.
- Jalankan test paling dekat, lalu suite yang lebih luas dan pemeriksaan sintaks bila waktunya memungkinkan.
- Baca diff akhir untuk efek samping, jalur error, logging sensitif, dan perubahan tak sengaja.
- Laporkan bukti yang tersedia. Bedakan hasil yang sudah diverifikasi dari asumsi atau hal yang belum bisa diuji.
