import type { CameraPreset, DivisionConfig } from '../types/office';

export const OFFICE_BRAND = {
  company: 'Ayyagroup',
  title: 'Kantor Karyawan AI 3D — Ayyagroup',
  shortTitle: 'Ayyagroup',
  sheetId: '1nQ4YUflhBXAE5MAvkHNEN1pUhZtTRbnxq0tWf_Kil4A',
  dummyTestSheetId: '15MmQH9Pg3oDYYXZEGc1ZwZ9gvaYWOMFkitvSMzbcvus',
  sheetUrl:
    'https://docs.google.com/spreadsheets/d/1nQ4YUflhBXAE5MAvkHNEN1pUhZtTRbnxq0tWf_Kil4A/edit',
  sheetTabs: ['Penjualan_Harian', 'Target_Harian', 'Pengeluaran_Harian'] as const,
  telegramSchedules: ['08.00 WIB', '17.30 WIB'] as const,
  telegramPreviewSeconds: 10,
  defaultDates: ['2026-12-14', '2026-12-15', '2026-12-16'] as const,
};

export const DEC16_BENCHMARK = {
  date: '2026-12-16',
  totalOmzet: 5940000,
  lunas: 4685000,
  pending: 1255000,
  pendingCount: 2,
  totalExpenses: 750000,
};

export const FINANCE_RULES = {
  maxExpenseRatioPct: 35,
  maxSingleExpenseAmount: 300000,
  maxSingleExpenseSharePct: 35,
} as const;

export const DEFAULT_CAMERA: CameraPreset = {
  position: [23.2, 17.8, 27.6],
  target: [6.7, 0.95, 0.15],
};

/**
 * Registri divisi dan karyawan AI.
 * Untuk menambah divisi baru (mis. CRM), cukup tambahkan objek baru
 * ke array DIVISIONS di bawah tanpa merombak komponen 3D maupun panel kerja.
 */
export const DIVISIONS: DivisionConfig[] = [
  {
    id: 'operasional',
    name: 'Divisi Operasional',
    subtitle: 'Pemantauan omzet, transaksi pending, pengeluaran, dan laporan harian.',
    status: 'active',
    zoneLabel: 'Divisi Operasional',
    bounds: {
      x: -2.6,
      z: 0,
      width: 9.2,
      depth: 7.4,
    },
    accentColor: '#0F5C4D',
    cameraFocus: {
      position: [4.2, 8.6, 10.6],
      target: [-2.6, 1.1, 0.1],
    },
    agents: [
      {
        id: 'raka',
        name: 'Raka',
        role: 'Analis Omzet',
        shortTask: 'Merekap omzet lunas, target harian, pengeluaran, dan laba bersih.',
        deskPosition: [-5.1, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#254363',
        accentColor: '#0F5C4D',
        skinTone: '#DFB594',
        hairColor: '#26211D',
        screenTheme: 'revenue',
        focusCamera: {
          position: [-2.4, 5.2, 5.2],
          target: [-5.1, 1.15, -0.35],
        },
        capabilities: [
          'Membaca tab Penjualan_Harian, Target_Harian, dan Pengeluaran_Harian',
          'Menghitung omzet lunas, selisih target, dan laba bersih per tanggal',
          'Memperbarui papan tulis ringkasan omzet dan monitor analitik kantor',
        ],
      },
      {
        id: 'dina',
        name: 'Dina',
        role: 'Pengawas Pending',
        shortTask: 'Memantau transaksi berstatus Pending dan prioritas penagihan.',
        deskPosition: [-2.6, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#3C6E58',
        accentColor: '#B45309',
        skinTone: '#E5BF9E',
        hairColor: '#35261E',
        screenTheme: 'pending',
        focusCamera: {
          position: [0.2, 5.2, 5.2],
          target: [-2.6, 1.15, -0.35],
        },
        capabilities: [
          'Menyaring transaksi yang masih menunggu pembayaran (Pending)',
          'Menghitung total nominal tertahan agar segera ditindaklanjuti',
          'Menyiapkan daftar follow-up berdasarkan tanggal transaksi',
        ],
      },
      {
        id: 'sinta',
        name: 'Sinta',
        role: 'Pelapor Telegram',
        shortTask: 'Menyusun ringkasan otomatis jadwal 08.00 & 17.30 WIB ke Telegram.',
        deskPosition: [-0.1, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#2B5B66',
        accentColor: '#1D6A8A',
        skinTone: '#D9AE8B',
        hairColor: '#2B221D',
        screenTheme: 'telegram',
        focusCamera: {
          position: [2.7, 5.2, 5.2],
          target: [-0.1, 1.15, -0.35],
        },
        capabilities: [
          'Menyusun format pesan ringkas siap kirim untuk grup Telegram',
          'Menjalankan pratinjau laporan 10 detik sebelum uji pengiriman',
          'Menjaga jadwal laporan pagi (08.00 WIB) dan sore (17.30 WIB)',
        ],
      },
    ],
  },
  {
    id: 'finance',
    name: 'Divisi Finance',
    subtitle: 'Pengawasan arus kas masuk, pengeluaran harian, rasio biaya, dan piutang pending.',
    status: 'active',
    zoneLabel: 'Divisi Finance',
    bounds: {
      x: 5.25,
      z: 0,
      width: 6.1,
      depth: 7.4,
    },
    accentColor: '#0E7490',
    cameraFocus: {
      position: [10.4, 7.6, 9.6],
      target: [5.2, 1.05, -0.2],
    },
    agents: [
      {
        id: 'ardi',
        name: 'Ardi',
        role: 'Pengawas Arus Kas',
        shortTask: 'Rekap kas masuk (Omzet Lunas), total pengeluaran, & estimasi kas bersih hari ini.',
        deskPosition: [3.85, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#1E4E5F',
        accentColor: '#0E7490',
        skinTone: '#D8AD8A',
        hairColor: '#1F1B18',
        screenTheme: 'cashflow',
        focusCamera: {
          position: [5.4, 5.1, 5.1],
          target: [3.85, 1.15, -0.35],
        },
        capabilities: [
          'Merekap kas masuk nyata dari transaksi Lunas pada tab Penjualan_Harian',
          'Menghitung total pengeluaran harian dari tab Pengeluaran_Harian',
          'Menyajikan estimasi kas bersih harian (Kas Masuk Lunas − Pengeluaran)',
        ],
      },
      {
        id: 'mila',
        name: 'Mila',
        role: 'Alarm Rasio Biaya',
        shortTask: 'Hitung % pengeluaran dibanding omzet, nyalakan alarm merah bila > 35% + piutang Pending.',
        deskPosition: [6.55, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#6D3B47',
        accentColor: '#BE123C',
        skinTone: '#E6C1A3',
        hairColor: '#2E211A',
        screenTheme: 'expense_alarm',
        focusCamera: {
          position: [8.1, 5.1, 5.1],
          target: [6.55, 1.15, -0.35],
        },
        capabilities: [
          'Menghitung rasio pengeluaran dibanding total omzet secara otomatis',
          'Menyalakan peringatan merah jelas apabila rasio biaya melewati 35%',
          'Menyoroti pos pengeluaran besar dan memantau daftar piutang Pending',
        ],
      },
    ],
  },
  {
    id: 'marketing',
    name: 'Divisi Marketing (AI Sosmed)',
    subtitle: 'Ide & caption 2 paragraf, 5 foto seragam, video 2x10 dtk, ACC Telegram & IG gratis Chrome.',
    status: 'active',
    zoneLabel: 'Divisi Marketing',
    bounds: {
      x: 11.45,
      z: 0,
      width: 6.1,
      depth: 7.4,
    },
    accentColor: '#C2410C',
    cameraFocus: {
      position: [16.5, 7.6, 9.8],
      target: [11.4, 1.05, -0.2],
    },
    agents: [
      {
        id: 'nadia',
        name: 'Nadia',
        role: 'Strategis & Copy AI',
        shortTask: 'Riset 5 keluhan pembeli, 15 ide konten, & caption maks. 2 paragraf enak dibaca di HP.',
        deskPosition: [10.05, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#9A3412',
        accentColor: '#C2410C',
        skinTone: '#E5BF9E',
        hairColor: '#2B201A',
        screenTheme: 'copywriting',
        focusCamera: {
          position: [11.6, 5.1, 5.1],
          target: [10.05, 1.15, -0.35],
        },
        capabilities: [
          'Menyusun data produk, 5 keluhan pembeli & 15 ide konten harian',
          'Mengunci aturan gaya bahasa agar caption konsisten & maks. 2 paragraf',
          'Menyiapkan 3 ide foto & skenario video 2x10 detik yang wajar',
        ],
      },
      {
        id: 'reno',
        name: 'Reno',
        role: 'Studio Foto & Video',
        shortTask: 'Kelola 5 foto seragam, video 2x10 dtk (MarkasAI/manual), ACC Telegram & IG Chrome.',
        deskPosition: [12.75, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#7C2D12',
        accentColor: '#EA580C',
        skinTone: '#D9AE8B',
        hairColor: '#1E1A18',
        screenTheme: 'studio_media',
        focusCamera: {
          position: [14.3, 5.1, 5.1],
          target: [12.75, 1.15, -0.35],
        },
        capabilities: [
          'Menyiapkan 5 kartu foto produk seragam + tombol Unggah Manual',
          'Menggabungkan 2 klip video 10 detik menjadi 1 video 20 detik (FFmpeg)',
          'Mengirim contoh media + tombol ACC Telegram & antrean upload IG via Chrome laptop',
        ],
      },
    ],
  },
  {
    id: 'crm',
    name: 'Divisi CRM (WhatsApp)',
    subtitle: 'CS WA 24 jam (jeda alami 3–6 dtk), penjaga harga & stok, serta 3 pengaman anti-blokir.',
    status: 'active',
    zoneLabel: 'Divisi CRM',
    bounds: {
      x: 17.65,
      z: 0,
      width: 6.1,
      depth: 7.4,
    },
    accentColor: '#0F766E',
    cameraFocus: {
      position: [22.6, 7.6, 9.8],
      target: [17.6, 1.05, -0.2],
    },
    agents: [
      {
        id: 'tari',
        name: 'Tari',
        role: 'CS WhatsApp 24 Jam',
        shortTask: 'Membalas chat pembeli yang masuk duluan dengan jeda ketik alami 3–6 detik (1–2 kalimat).',
        deskPosition: [16.25, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#0F766E',
        accentColor: '#14B8A6',
        skinTone: '#E5BF9E',
        hairColor: '#261D18',
        screenTheme: 'crm_cs',
        focusCamera: {
          position: [17.8, 5.1, 5.1],
          target: [16.25, 1.15, -0.35],
        },
        capabilities: [
          'Hanya membalas orang yang chat duluan (0% kirim pesan massal/blast)',
          'Menjaga jeda ketik alami 3–6 detik dan balasan singkat 1–2 kalimat',
          'Tidak pernah membalas nomor keluarga, pribadi, maupun semua grup WA yang dikunci',
        ],
      },
      {
        id: 'budi',
        name: 'Budi',
        role: 'Penjaga Harga & Stok',
        shortTask: 'Menjaga data harga & stok produk tetap akurat sebagai acuan jawaban Tari.',
        deskPosition: [18.95, 0, -0.35],
        deskRotationY: 0,
        shirtColor: '#1E3A5F',
        accentColor: '#0D9488',
        skinTone: '#D8AD8A',
        hairColor: '#1E1B18',
        screenTheme: 'crm_stock',
        focusCamera: {
          position: [20.5, 5.1, 5.1],
          target: [18.95, 1.15, -0.35],
        },
        capabilities: [
          'Menyimpan daftar harga resmi & sisa stok (contoh: Sambal Cumi Asin 200gr Rp38.000)',
          'Memastikan Tari tidak salah menyebut harga atau menerima pesanan saat stok habis',
          'Memberi peringatan stok menipis agar pembaruan stok tepat waktu',
        ],
      },
    ],
  },
];

export const ACTIVE_DIVISION = DIVISIONS[0];
export const FINANCE_DIVISION = DIVISIONS[1];
export const MARKETING_DIVISION = DIVISIONS[2];
export const CRM_DIVISION = DIVISIONS[3];
export const EXPANSION_DIVISION = CRM_DIVISION;
export const ACTIVE_DIVISIONS = DIVISIONS.filter((d) => d.status === 'active');
export const TOTAL_AI_AGENTS = ACTIVE_DIVISIONS.reduce((sum, d) => sum + d.agents.length, 0);
