<div align="center">

# 🧠 Moody AI — Workspace & Multi-Step AI Assistant

**Asisten AI cerdas dengan dukungan Multi-Step Workflow, Eksekusi Workspace, Analisa Arsip ZIP, dan Real-Time Streaming.**

[![Live Demo](https://img.shields.io/badge/🌐_Live_Demo-chat.junofficial.biz.id-10B981?style=for-the-badge)](https://chat.junofficial.biz.id)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express.js-Backend-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Join Channel](https://img.shields.io/badge/📢_Join_Saluran-Update_&_Komunitas-0088CC?style=for-the-badge)](https://whatsapp.com/channel/0029VbBnIVuCMY0POm5gqO1P)

</div>

---

## ✨ Fitur Utama

| Fitur | Deskripsi |
| :--- | :--- |
| ⚡ **Real-Time SSE Streaming** | Jawaban AI mengalir kata demi kata secara instan dengan latensi rendah tanpa menunggu seluruh respons selesai. |
| 🔄 **Multi-Step Activity Flow** | Tugas kompleks otomatis dipecah menjadi beberapa langkah terstruktur lengkap dengan indikator progres langsung di UI. |
| 📦 **Analisa Proyek & Arsip ZIP** | Unggah file `.zip` atau dokumen proyek; sistem otomatis mengekstrak, mengindeks struktur folder, dan menganalisanya. |
| 💻 **Sandboxed Terminal & Coding Mode** | Eksekusi perintah shell di `/workspace` terisolasi serta verifikasi sintaks otomatis (`node --check`, `py_compile`, `bash -n`, dll). |
| 🎭 **Multi-Persona & Multi-Model** | Mendukung berbagai gaya respons (*Default*, *Programmer*, *Creative*, *Savage*) serta pilihan tier model (*Lite*, *Flash*, *Pro*). |
| 🪙 **Sistem Kuota Token & Auth** | Dilengkapi autentikasi JWT + Refresh Token, manajemen sesi, database JSON ringan tanpa instalasi SQL eksternal, dan kontrol saldo token. |
| 🎨 **Zero-Dependency ANSI Terminal Logger** | Log proses server dan aktivitas AI real-time berwarna di terminal tanpa library eksternal (`chalk`-free). |

---

## 🛠️ Teknologi yang Digunakan

- **Runtime:** Node.js (ES Modules)
- **Framework:** Express.js
- **Keamanan & Sesi:** JSON Web Token (`jsonwebtoken`), `cookie-parser`, `crypto` (`scrypt`)
- **Penyimpanan:** File-based Atomic JSON Database (`database/moody.json`)
- **Streaming:** Server-Sent Events (SSE)

---

## 🚀 Panduan Instalasi & Menjalankan Proyek

### 1️⃣ Clone Repository

```bash
git clone [https://github.com/JunHosting/Moody-AI](https://github.com/JunHosting/Moody-AI.git)
cd moody-ai
```

### 2️⃣ Install Dependencies

```bash
npm install
```

### 3️⃣ Konfigurasi Environment Variables

Buat file `.env` di folder utama proyek dan isi konfigurasi berikut:

```env
# Konfigurasi Server
PORT=3210
NODE_ENV=development
MOODY_DEFAULT_TIME_ZONE=Asia/Jakarta

# Keamanan Sesi (Wajib diganti di Production)
JWT_SECRET=ganti_dengan_secret_key_panjang_dan_acak

# Konfigurasi Upstream AI
UPSTREAM_BASE_URL=[https://server.junofficial.biz.id/v1](https://server.junofficial.biz.id/v1)
UPSTREAM_API_KEY=masukkan_api_key_utama_kamu

# Konfigurasi Rute Cadangan / Fallback (Opsional)
XEMZZ_BASE_URL=[https://ai.xemzz.web.id/v1](https://ai.xemzz.web.id/v1)
XEMZZ_API_KEY=masukkan_api_key_cadangan_kamu

# Pengaturan Kuota & Admin
DEFAULT_TOKEN_ALLOCATION=10000000
DAILY_LIMIT=200
ADMIN_EMAILS=admin@domainkamu.com
```

### 4️⃣ Jalankan Server

```bash
# Mode standar
node server.js

# Atau menggunakan npm script (jika tersedia di package.json)
npm start
```

Buka browser dan akses: **`http://localhost:3210`**

> **Akun Demo Bawaan:**  
> 📧 Email: `demo@moody.ai`  
> 🔑 Password: `moody123`

---

## 📁 Struktur Proyek

```text
moody-ai/
├── server.js                  # Entry point server Express, SSE router, & ANSI logger
├── attachment-parser.js       # Ekstraktor dokumen, gambar, dan arsip ZIP
├── task-gate.js               # Parser rencana kerja multi-langkah (Task Router)
├── action-protocol.js         # Protokol aksi tool & terminal agent
├── terminal-command.js        # Validasi keamanan perintah shell workspace
├── skill-loader.js            # Manajemen & injeksi skill tambahan
├── web-search.js              # Integrasi pencarian web real-time
├── serial-queue.js            # Antrean mutasi ledger token aman
├── scripts/
│   └── moody-terminal-sandbox.sh
├── public/                    # Aset frontend (HTML, CSS, JS)
├── database/                  # Penyimpanan database JSON (otomatis dibuat)
├── .env                       # Konfigurasi rahasia (jangan di-commit!)
└── README.md
```

---

## 🔒 Catatan Keamanan Sebelum Push ke GitHub

Pastikan file berikut sudah terdaftar di dalam `.gitignore` agar kredensial dan data pengguna tidak ikut terunggah:

```gitignore
node_modules/
.env
.env.*
database/
*.log
```

---

## 📢 Komunitas, Update & Dukungan

Suka dengan proyek **Moody AI**? Jangan lupa kasih **⭐ Star** di repository ini dan bergabung ke saluran resmi untuk mendapatkan update fitur terbaru, demo langsung, serta akses versi lengkap!

- 🌐 **Coba Langsung (Live Web):** [chat.junofficial.biz.id](https://chat.junofficial.biz.id)
- 📢 **Saluran Update & Komunitas:** [Klik untuk Join Saluran](https://whatsapp.com/channel/0029VbBnIVuCMY0POm5gqO1P)

<div align="center">
  <sub>Dibuat dengan ❤️ oleh <b>Jun Official</b></sub>
</div>
