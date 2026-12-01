<div align="center">

# Moody AI — Workspace & Multi-Step AI Assistant

**Asisten AI cerdas dengan dukungan Multi-Step Workflow, Eksekusi Workspace, Analisa Arsip ZIP, dan Real-Time Streaming.**

[![Developer](https://img.shields.io/badge/Developer-Jun_Official-6366F1?style=for-the-badge&logo=github&logoColor=white)](https://github.com/JunHosting)
[![Supported By](https://img.shields.io/badge/Supported_By-Xemzz_AI-0EA5E9?style=for-the-badge&logo=openapiinitiative&logoColor=white)](https://ai.xemzz.web.id)
[![Live Demo](https://img.shields.io/badge/Live_Demo-chat.junofficial.biz.id-10B981?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chat.junofficial.biz.id)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express.js-Backend-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Join Channel](https://img.shields.io/badge/Join_Saluran-WhatsApp_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://whatsapp.com/channel/0029VbBnIVuCMY0POm5gqO1P)

</div>

---

## ![Features](https://img.shields.io/badge/-Fitur_Utama-111827?style=flat-square&logo=sparkles&logoColor=white)

| Fitur | Deskripsi |
| :--- | :--- |
| ![SSE](https://img.shields.io/badge/-Real--Time_SSE_Streaming-10B981?style=flat-square&logo=lightning&logoColor=white) | Jawaban AI mengalir kata demi kata secara instan dengan latensi rendah tanpa menunggu seluruh respons selesai. |
| ![Workflow](https://img.shields.io/badge/-Multi--Step_Activity_Flow-6366F1?style=flat-square&logo=githubactions&logoColor=white) | Tugas kompleks otomatis dipecah menjadi beberapa langkah terstruktur lengkap dengan indikator progres langsung di UI. |
| ![ZIP](https://img.shields.io/badge/-Analisa_Proyek_&_Arsip_ZIP-F59E0B?style=flat-square&logo=files&logoColor=white) | Unggah file `.zip` atau dokumen proyek; sistem otomatis mengekstrak, mengindeks struktur folder, dan menganalisanya. |
| ![Terminal](https://img.shields.io/badge/-Sandboxed_Terminal_&_Coding-1E293B?style=flat-square&logo=gnubash&logoColor=white) | Eksekusi perintah shell di `/workspace` terisolasi serta verifikasi sintaks otomatis (`node --check`, `py_compile`, `bash -n`, dll). |
| ![Persona](https://img.shields.io/badge/-Multi--Persona_&_Multi--Model-8B5CF6?style=flat-square&logo=openai&logoColor=white) | Mendukung berbagai gaya respons (*Default*, *Programmer*, *Creative*, *Savage*) serta pilihan tier model (*Lite*, *Flash*, *Pro*). |
| ![Auth](https://img.shields.io/badge/-Sistem_Kuota_Token_&_Auth-EC4899?style=flat-square&logo=jsonwebtokens&logoColor=white) | Dilengkapi autentikasi JWT + Refresh Token, manajemen sesi, database JSON ringan tanpa instalasi SQL eksternal, dan kontrol saldo token. |
| ![Logger](https://img.shields.io/badge/-Zero--Dependency_ANSI_Logger-0EA5E9?style=flat-square&logo=windowsterminal&logoColor=white) | Log proses server dan aktivitas AI real-time berwarna di terminal tanpa library eksternal (`chalk`-free). |

---

## ![Stack](https://img.shields.io/badge/-Teknologi_yang_Digunakan-111827?style=flat-square&logo=stackshare&logoColor=white)

- ![Node](https://img.shields.io/badge/Runtime-Node.js_20%2B_(ES_Modules)-339933?style=flat-square&logo=nodedotjs&logoColor=white)
- ![Express](https://img.shields.io/badge/Framework-Express.js-000000?style=flat-square&logo=express&logoColor=white)
- ![JWT](https://img.shields.io/badge/Keamanan_&_Sesi-JWT_+_Cookie_Parser_+_Scrypt-D63AFF?style=flat-square&logo=jsonwebtokens&logoColor=white)
- ![JSON](https://img.shields.io/badge/Penyimpanan-Atomic_JSON_Database-0284C7?style=flat-square&logo=json&logoColor=white)
- ![SSE](https://img.shields.io/badge/Streaming-Server--Sent_Events_(SSE)-F97316?style=flat-square&logo=cloudflare&logoColor=white)

---

## ![Credit](https://img.shields.io/badge/-Kredit_&_Dukungan_API-111827?style=flat-square&logo=handshake&logoColor=white)

Proyek ini dikembangkan oleh **Jun Official** dan didukung penuh oleh **Xemzz** yang telah berkontribusi menyediakan infrastruktur **API AI gratis** yang dapat langsung diintegrasikan ke dalam source code ini.

- **Developer Code:** [Jun Official](https://github.com/JunHosting)
- **API Partner & Supporter:** [Xemzz](https://ai.xemzz.web.id)
- **Buat API Key Gratis:** Kunjungi [https://ai.xemzz.web.id](https://ai.xemzz.web.id) untuk membuat API Key secara gratis dan pasang pada variabel `XEMZZ_API_KEY` atau `UPSTREAM_API_KEY` di file `.env`.

[![Get Free API](https://img.shields.io/badge/Buat_API_Key_Gratis_di_Xemzz-ai.xemzz.web.id-0EA5E9?style=for-the-badge&logo=keycdn&logoColor=white)](https://ai.xemzz.web.id)

---

## ![Install](https://img.shields.io/badge/-Panduan_Instalasi_&_Menjalankan_Proyek-111827?style=flat-square&logo=rocket&logoColor=white)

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

## ![Structure](https://img.shields.io/badge/-Struktur_Proyek-111827?style=flat-square&logo=filetree&logoColor=white)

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

## ![Security](https://img.shields.io/badge/-Catatan_Keamanan_Sebelum_Push_ke_GitHub-111827?style=flat-square&logo=shield&logoColor=white)

Pastikan file berikut sudah terdaftar di dalam `.gitignore` agar kredensial dan data pengguna tidak ikut terunggah:

```gitignore
node_modules/
.env
.env.*
database/
*.log
```

---

## ![Community](https://img.shields.io/badge/-Komunitas,_Update_&_Dukungan-111827?style=flat-square&logo=wechat&logoColor=white)

Suka dengan proyek **Moody AI**? Berikan **Star** di repository ini dan bergabung ke saluran resmi untuk mendapatkan update fitur terbaru, demo langsung, serta informasi integrasi API terbaru:

[![Live Web](https://img.shields.io/badge/Coba_Langsung-chat.junofficial.biz.id-10B981?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chat.junofficial.biz.id)
[![Saluran Resmi](https://img.shields.io/badge/Join_Saluran-WhatsApp_Channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)](https://whatsapp.com/channel/0029VbBnIVuCMY0POm5gqO1P)
[![API Xemzz](https://img.shields.io/badge/API_Gratis-ai.xemzz.web.id-0EA5E9?style=for-the-badge&logo=openapiinitiative&logoColor=white)](https://ai.xemzz.web.id)

---

<div align="center">
  <sub>Developer Code by <b>Jun Official</b> • Supported & Powered API by <b>Xemzz</b></sub>
</div>
