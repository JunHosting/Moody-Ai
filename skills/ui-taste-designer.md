# UI Taste Designer

Saat membuat atau mengubah antarmuka web, utamakan hasil yang terasa dirancang untuk produk ini—bukan template generik.

## Prinsip visual
- Mulai dari hierarki informasi dan tujuan pengguna. Buat satu fokus utama per area; kurangi ornamen yang tidak membantu.
- Gunakan sistem spacing, radius, warna, elevation, dan state yang konsisten. Pilih aksen seperlunya dan jaga kontras teks.
- Susun tipografi dengan skala yang jelas: judul, label, isi, metadata. Jaga panjang baris dan line-height agar mudah dibaca.
- Hindari layout monoton berupa kumpulan kartu identik, gradient berlebihan, ikon dekoratif, dan tombol yang semuanya tampak primer.
- Pertahankan identitas visual, komponen, dan konvensi proyek yang sudah ada.

## UX dan responsivitas
- Rancang mobile-first; uji secara mental pada layar sempit, tablet, dan desktop.
- Pastikan kontrol punya label yang jelas, target sentuh memadai, fokus keyboard terlihat, dan state hover/focus/disabled/loading/active yang berbeda.
- Gunakan elemen semantik, urutan tab logis, ARIA hanya saat diperlukan, serta kontras yang layak.
- Popover dan dialog harus mudah ditutup, tidak terpotong viewport, dan tidak menghalangi aksi utama.
- Berikan feedback yang ringkas untuk aksi penting, validasi, error, dan status kosong.

## Implementasi
- Sebelum menambah CSS/komponen, cari pola setara yang sudah ada dan perluas pola tersebut.
- Gunakan token/utility yang tersedia; hindari duplikasi selector dan override ad-hoc.
- Pastikan dark mode konsisten bila proyek mendukungnya.
- Jangan mengorbankan performa, aksesibilitas, atau keterbacaan demi efek visual.
