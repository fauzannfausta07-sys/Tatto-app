# CRUXONITY INK — Appointment

Website appointment tattoo studio berbasis React, Vite, dan Supabase. Redesign visual menggunakan nuansa American Traditional / Old School: palet charcoal, ivory, marun, tipografi vintage, panel bertekstur, serta ornamentasi CSS.

## Fitur yang dipertahankan
- Form booking lima langkah beserta validasi customer, jadwal, lokasi, detail tattoo, pemeriksaan kesehatan, dan pembayaran.
- Leaflet map, pemilihan titik, GPS, dan kalkulasi ongkos perjalanan melalui Supabase Edge Function.
- Upload desain tattoo, referensi tambahan, dan bukti pembayaran ke Supabase Storage.
- Riwayat appointment customer melalui RPC.
- Login admin, dashboard, pembukaan bukti pembayaran, dan pengelolaan status appointment.

## Menjalankan project
Butuh Node.js versi LTS.

```bash
npm install
npm run dev
```

Isi `.env` berdasarkan `.env.example` dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.

## Catatan
- Logika booking, skema database, Edge Function, dan integrasi Supabase dipertahankan; perubahan utama berada pada lapisan presentasi.
- Pastikan konfigurasi rekening BCA dan environment Supabase diisi sebelum produksi.
- TikTok @CruxonityInk masih perlu dikonfirmasi sebelum dipublikasikan.
- Sebelum live, uji ulang booking end-to-end, upload, Leaflet/GPS, riwayat, dan akses admin pada environment Supabase milikmu.
