# Peta Relasi — versi Vercel

Sama persis kayak versi VPS (jaring interaktif, klik titik buat tambah orang dekat, klik garis buat
catat interaksi, search), cuma cara nyimpen datanya beda: pakai **Vercel Blob** (storage bawaan
Vercel) menggantikan file `data.json` lokal, karena Vercel gak punya "hard drive" yang nempel terus.

Gak perlu VPS, firewall, atau Nginx sama sekali buat cara ini.

## Langkah deploy (paling cepat, pakai CLI)

**1. Install Vercel CLI** (kalau belum ada, butuh Node.js di komputermu)
```bash
npm install -g vercel
```

**2. Login**
```bash
vercel login
```

**3. Deploy** — jalankan dari dalam folder project ini
```bash
cd peta-relasi-vercel
vercel
```
Ikutin aja pertanyaannya (pilih default semua juga gak masalah). Setelah selesai, kamu dapat link
`https://sesuatu.vercel.app` — tapi **jangan buka dulu**, karena storage-nya belum disambungkan.

**4. Sambungkan Vercel Blob**
- Buka [vercel.com/dashboard](https://vercel.com/dashboard)
- Klik project-nya → tab **Storage**
- Klik **Create Database** → pilih **Blob**
- Klik **Connect to Project**, pilih project ini, centang semua environment (Production, Preview,
  Development)

Ini otomatis bikinin environment variable `BLOB_READ_WRITE_TOKEN` buat project kamu — gak perlu
disetting manual.

**5. Deploy ulang** biar environment variable-nya kepakai
```bash
vercel --prod
```

**6. Buka**
```
https://sesuatu.vercel.app
```
Selesai — udah bisa dipakai, dan datanya kesimpen otomatis di Vercel Blob tiap ada perubahan.

## Alternatif: deploy lewat GitHub (kalau mau auto-deploy tiap update kode)

1. Push folder ini ke repo GitHub
2. Di [vercel.com/new](https://vercel.com/new), pilih **Import Git Repository**, pilih repo-nya
3. Deploy (framework preset biarin "Other" / default)
4. Sambungkan Blob storage — sama seperti langkah 4-5 di atas
5. Tiap kamu `git push`, Vercel otomatis deploy ulang

## Catatan

- **Privasi:** URL blob-nya gak dipublikasiin ke mana-mana, tapi statusnya "public" (siapa aja yang
  tau link persisnya bisa baca). Buat data personal kayak gini harusnya cukup aman selama link-nya
  gak disebar. Kalau mau lebih ketat (misal ada login), bilang aja, nanti aku tambahin.
- **Free tier Vercel** cukup buat pemakaian personal — batasnya baru kerasa kalau trafiknya udah
  ramai banget.
- Struktur project:
  ```
  peta-relasi-vercel/
  ├── api/index.js     # semua endpoint /api/... jalan dari sini
  ├── index.html
  ├── style.css
  ├── app.js
  ├── package.json
  └── vercel.json
  ```
