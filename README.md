# nntoys.id — Aplikasi Web Katalog, Stok & Invoice PDF Hot Wheels

Aplikasi web gratis untuk berjualan diecast Hot Wheels (**nntoys.id**) dengan:
- **Halaman Katalog Publik** (filter default: **Ready Stock**, pencarian, filter seri/kondisi, keranjang order via WhatsApp).
- **Dashboard Admin** (terproteksi login Supabase Auth):
  - Manajemen stok mobil (harga modal, harga jual, seri, kondisi, upload foto).
  - Pencatatan order / barang keluar (stok otomatis berkurang, batal order otomatis mengembalikan stok).
  - Riwayat mutasi stok (masuk, keluar, retur batal).
  - **Generator Invoice PDF** siap kirim ke WhatsApp lengkap dengan logo **nntoys.id** + tombol salin teks WA.

---

## 1. Setup Supabase (Gratis)

1. Buat akun & project baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor → New Query**, salin seluruh isi file `supabase/schema.sql`, lalu klik **Run**.
3. Buat akun admin untuk login ke dashboard:
   - Buka **Authentication → Users → Add user → Create new user**.
   - Masukkan email & password kamu, centang **Auto Confirm User**.
4. Ambil API key di **Project Settings → API**:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon / public` key → `VITE_SUPABASE_ANON_KEY`

---

## 2. Jalankan di Komputer Lokal

```bash
cp .env.example .env
# Edit .env dan masukkan VITE_SUPABASE_URL serta VITE_SUPABASE_ANON_KEY

npm install
npm run dev
```

---

## 3. Pasang Logo nntoys.id (Web & Invoice PDF)

Ada 2 cara (pilih salah satu):
1. **Lewat Admin Dashboard (Paling Mudah):** Login ke `/#/admin` → menu **Pengaturan & Logo** → klik **Upload Logo (PNG / JPG)** lalu **Simpan Pengaturan**.
2. **Langsung di Folder Project:** Simpan file logo kamu sebagai `public/logo.png`.

Logo tersebut otomatis tampil di navbar web maupun di kop **Invoice PDF**.

---

## 4. Hosting Gratis di GitHub Pages (`github.io`)

1. Push project ini ke repository GitHub (branch `main`).
2. Di GitHub repository, buka **Settings → Secrets and variables → Actions → New repository secret**, lalu tambahkan 2 secret:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Buka **Settings → Pages → Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap kali kamu push ke `main` (atau klik **Run workflow** di tab Actions), web otomatis ter-deploy ke `https://<username>.github.io/<nama-repo>/` (dan bisa disambungkan ke domain custom `nntoys.id` secara gratis!).
