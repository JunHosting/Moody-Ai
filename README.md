<div align="center">

<h1>
  <img src="https://api.iconify.design/line-md/lightbulb-twotone.svg?color=%236366F1&height=32" width="32" height="32" align="center" />
  Moody AI — Workspace & Multi-Step AI Assistant
</h1>

**Asisten AI cerdas dengan dukungan Multi-Step Workflow, Eksekusi Workspace, Analisa Arsip ZIP, dan Real-Time Streaming.**

[![Developer](https://img.shields.io/badge/Developer-Jun_Official-6366F1?style=for-the-badge&logo=github&logoColor=white)](https://github.com/JunHosting)
[![Supported By](https://img.shields.io/badge/Supported_By-Xemzz_AI-0EA5E9?style=for-the-badge&logo=openapiinitiative&logoColor=white)](https://ai.xemzz.web.id)
[![Live Demo](https://img.shields.io/badge/Live_Demo-chat.junofficial.biz.id-10B981?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chat.junofficial.biz.id)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express.js-Backend-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Join Channel](https://img.shields.io/badge/Join_Saluran-WhatsApp_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://whatsapp.com/channel/0029VbBnIVuCMY0POm5gqO1P)

</div>

---

<h2>
  <img src="https://api.iconify.design/line-md/star-pulsating-twotone-loop.svg?color=%23F59E0B&height=22" width="22" height="22" align="center" />
  Fitur Utama
</h2>

| Fitur | Deskripsi |
| :--- | :--- |
| <img src="https://api.iconify.design/line-md/speedometer-loop.svg?color=%2310B981&height=18" width="18" height="18" align="center" /> **Real-Time SSE Streaming** | Jawaban AI mengalir kata demi kata secara instan dengan latensi rendah tanpa menunggu seluruh respons selesai. |
| <img src="https://api.iconify.design/line-md/list-3-filled.svg?color=%236366F1&height=18" width="18" height="18" align="center" /> **Multi-Step Activity Flow** | Tugas kompleks otomatis dipecah menjadi beberapa langkah terstruktur lengkap dengan indikator progres langsung di UI. |
| <img src="https://api.iconify.design/line-md/folder-twotone.svg?color=%23F59E0B&height=18" width="18" height="18" align="center" /> **Analisa Proyek & Arsip ZIP** | Unggah file `.zip` atau dokumen proyek; sistem otomatis mengekstrak, mengindeks struktur folder, dan menganalisanya. |
| <img src="https://api.iconify.design/line-md/laptop-twotone.svg?color=%230EA5E9&height=18" width="18" height="18" align="center" /> **Sandboxed Terminal & Coding** | Eksekusi perintah shell di `/workspace` terisolasi serta verifikasi sintaks otomatis (`node --check`, `py_compile`, `bash -n`, dll). |
| <img src="https://api.iconify.design/line-md/account.svg?color=%238B5CF6&height=18" width="18" height="18" align="center" /> **Multi-Persona & Multi-Model** | Mendukung berbagai gaya respons (*Default*, *Programmer*, *Creative*, *Savage*) serta pilihan tier model (*Lite*, *Flash*, *Pro*). |
| <img src="https://api.iconify.design/line-md/security-twotone.svg?color=%23EC4899&height=18" width="18" height="18" align="center" /> **Sistem Kuota Token & Auth** | Dilengkapi autentikasi JWT + Refresh Token, manajemen sesi, database JSON ringan tanpa instalasi SQL eksternal, dan kontrol saldo token. |
| <img src="https://api.iconify.design/line-md/text-box-twotone.svg?color=%2314B8A6&height=18" width="18" height="18" align="center" /> **Zero-Dependency ANSI Logger** | Log proses server dan aktivitas AI real-time berwarna di terminal tanpa library eksternal (`chalk`-free). |

---

<h2>
  <img src="https://api.iconify.design/line-md/cog-loop.svg?color=%236366F1&height=22" width="22" height="22" align="center" />
  Teknologi yang Digunakan
</h2>

- **Runtime:** Node.js 20+ (ES Modules)
- **Framework:** Express.js
- **Keamanan & Sesi:** JSON Web Token (`jsonwebtoken`), `cookie-parser`, `crypto` (`scrypt`)
- **Penyimpanan:** File-based Atomic JSON Database (`database/moody.json`)
- **Streaming:** Server-Sent Events (SSE)

---

<h2>
  <img src="https://api.iconify.design/line-md/heart-twotone.svg?color=%23EF4444&height=22" width="22" height="22" align="center" />
  Kredit & Dukungan API
</h2>

Proyek ini dikembangkan oleh **Jun Official** dan didukung penuh oleh **Xemzz** yang telah membantu menyediakan infrastruktur **API AI gratis** yang dapat langsung diintegrasikan ke dalam source code ini.

- **Developer Code:** [Jun Official](https://github.com/JunHosting)
- **API Partner & Supporter:** [Xemzz](https://ai.xemzz.web.id)
- **Buat API Key Gratis:** Kunjungi [https://ai.xemzz.web.id](https://ai.xemzz.web.id) untuk membuat API Key secara gratis dan pasang pada variabel `XEMZZ_API_KEY` atau `UPSTREAM_API_KEY` di file `.env`.

[![Get Free API](https://img.shields.io/badge/Buat_API_Key_Gratis_di_Xemzz-ai.xemzz.web.id-0EA5E9?style=for-the-badge&logo=keycdn&logoColor=white)](https://ai.xemzz.web.id)

---

<h2>
  <img src="https://api.iconify.design/line-md/downloading-loop.svg?color=%2310B981&height=22" width="22" height="22" align="center" />
  Panduan Instalasi & Menjalankan Proyek
</h2>

### 1. Clone Repository

```bash
git clone [https://github.com/JunHosting/Moody-AI.git](https://github.com/JunHosting/Moody-AI.git)
cd Moody-AI
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env` (atau buat file `.env` di folder utama proyek) dan isi konfigurasi berikut:

```env
# Konfigurasi Server
PORT=3210
NODE_ENV=development
MOODY_DEFAULT_TIME_ZONE=Asia/Jakarta

# Keamanan Sesi (Wajib diganti di Production)
JWT_SECRET=ganti_dengan_secret_key_panjang_dan_acak

# Konfigurasi Upstream AI Utama
UPSTREAM_BASE_URL=[https://server.junofficial.biz.id/v1](https://server.junofficial.biz.id/v1)
UPSTREAM_API_KEY=masukkan_api_key_utama_kamu

# Konfigurasi API Gratis dari Xemzz (Dapatkan gratis di [https://ai.xemzz.web.id](https://ai.xemzz.web.id))
XEMZZ_BASE_URL=[https://ai.xemzz.web.id/v1](https://ai.xemzz.web.id/v1)
XEMZZ_API_KEY=masukkan_api_key_xemzz_kamu

# Pengaturan Kuota & Admin
DEFAULT_TOKEN_ALLOCATION=10000000
DAILY_LIMIT=200
ADMIN_EMAILS=admin@domainkamu.com
```

### 4. Jalankan Server

```bash
# Mode standar
node server.js

# Atau menggunakan npm script
npm start
```

Buka browser dan akses: **`http://localhost:3210`**

> **Akun Demo Bawaan**
> - **Email:** `demo@moody.ai`
> - **Password:** `moody123`

---

<h2>
  <img src="https://api.iconify.design/line-md/folder-multiple-twotone.svg?color=%23F59E0B&height=22" width="22" height="22" align="center" />
  Struktur Proyek
</h2>

```text
Moody-AI/
├── index.js                   # Package entry point
├── server.js                  # Entry point server Express, SSE router, & ANSI logger
├── attachment-parser.js       # Ekstraktor dokumen, gambar, dan arsip ZIP
├── task-gate.js               # Parser rencana kerja multi-langkah (Task Router)
├── action-protocol.js         # Protokol aksi tool & terminal agent
├── terminal-command.js        # Validasi keamanan perintah shell workspace
├── skill-loader.js            # Manajemen & injeksi skill tambahan
├── web-search.js              # Integrasi pencarian web real-time
├── serial-queue.js            # Antrean mutasi ledger token aman
├── skills/                    # Modul panduan skill Markdown
├── scripts/
│   └── moody-terminal-sandbox.sh
├── public/                    # Aset frontend (HTML, CSS, JS)
├── database/                  # Penyimpanan database JSON (otomatis dibuat)
├── .env                       # Konfigurasi rahasia (jangan di-commit!)
└── README.md
```

---

<h2>
  <img src="https://api.iconify.design/line-md/alert-circle-loop.svg?color=%23EF4444&height=22" width="22" height="22" align="center" />
  Catatan Keamanan Sebelum Push ke GitHub
</h2>

Pastikan file berikut sudah terdaftar di dalam `.gitignore` agar kredensial dan data pengguna tidak ikut terunggah:

```gitignore
node_modules/
.env
.env.*
database/
*.log
```

---

<h2>
  <img src="https://api.iconify.design/line-md/chat-twotone.svg?color=%2325D366&height=22" width="22" height="22" align="center" />
  Komunitas, Update & Dukungan
</h2>

Suka dengan proyek **Moody AI**? Berikan **Star** di repository ini dan bergabung ke saluran resmi untuk mendapatkan update fitur terbaru, demo langsung, serta informasi integrasi API terbaru:

[![Live Web](https://img.shields.io/badge/Coba_Langsung-chat.junofficial.biz.id-10B981?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chat.junofficial.biz.id)
[![Saluran Resmi](https://img.shields.io/badge/Join_Saluran-WhatsApp_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://whatsapp.com/channel/0029VbBnIVuCMY0POm5gqO1P)
[![API Xemzz](https://img.shields.io/badge/API_Gratis-ai.xemzz.web.id-0EA5E9?style=for-the-badge&logo=openapiinitiative&logoColor=white)](https://ai.xemzz.web.id)

---

<div align="center">
  <sub>Developer Code by <b>Jun Official</b> • Supported & Powered API by <b>Xemzz</b></sub>
</div>
