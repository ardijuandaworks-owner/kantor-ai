import crypto from 'node:crypto';
import express, { type Express, type Request, type Response } from 'express';
import type {
  CrmBoardStats,
  CrmConversation,
  CrmLockCategory,
  CrmLockedEntry,
  CrmProductStock,
  CrmQuickReplyTemplate,
  CrmSafeguards,
  CrmStateResponse,
} from '../src/types/crm.ts';

const crmJson = express.json({ limit: '512kb' });

function sanitizeEnvValue(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/^['"]|['"]$/g, '');
}

function normalizePhoneDigits(input: string): string {
  return input.replace(/[^0-9]/g, '');
}

function maskPhone(input: string): string {
  if (input.includes('@g.us')) return 'Grup WA (Terkunci)';
  const digits = normalizePhoneDigits(input);
  if (digits.length <= 6) return input || 'Nomor tersembunyi';
  const prefix = digits.slice(0, 4);
  const suffix = digits.slice(-3);
  return `${prefix}••••${suffix}`;
}

function countSentences(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  const parts = cleaned
    .split(/[.!?]+(?:\s+|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
  return Math.max(1, parts.length);
}

function clampToMaxSentences(text: string, maxSentences: 1 | 2): { text: string; trimmed: boolean } {
  const cleaned = text.trim().replace(/\s+/g, ' ');
  if (!cleaned) return { text: '', trimmed: false };
  const matches = cleaned.match(/[^.!?]+[.!?]*/g) ?? [cleaned];
  const segments = matches.map((s) => s.trim()).filter(Boolean);
  if (segments.length <= maxSentences) {
    return { text: cleaned, trimmed: false };
  }
  const sliced = segments.slice(0, maxSentences).join(' ').trim();
  return { text: sliced, trimmed: true };
}

function formatRupiahSimple(value: number): string {
  return `Rp${Math.max(0, Math.round(value)).toLocaleString('id-ID')}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

// === IN-MEMORY CRM STATE (NO API KEYS STORED HERE OR SENT TO FRONTEND, ZERO AUTO-BLAST) ===
const safeguards: CrmSafeguards = {
  inboundOnlyNoBlast: true,
  lockFamilyPersonalGroups: true,
  lockAllGroups: true,
  antiBanEnabled: true,
  typingDelayMinSec: 3,
  typingDelayMaxSec: 6,
  maxReplySentences: 2,
};

const lockedEntries: CrmLockedEntry[] = [
  {
    id: 'lock-keluarga-1',
    label: 'Nomor Keluarga (Rumah)',
    phoneOrGroupId: '6281200001111',
    category: 'keluarga',
    enabled: true,
    note: 'Contoh placeholder — ganti dengan nomor keluarga asli yang tidak boleh dibalas AI.',
  },
  {
    id: 'lock-keluarga-2',
    label: 'Nomor Orang Tua',
    phoneOrGroupId: '6281200002222',
    category: 'keluarga',
    enabled: true,
    note: 'Contoh placeholder — nomor keluarga dikunci penuh.',
  },
  {
    id: 'lock-pribadi-1',
    label: 'Nomor Pribadi Pemilik',
    phoneOrGroupId: '6281300003333',
    category: 'pribadi',
    enabled: true,
    note: 'Contoh placeholder — obrolan pribadi tetap ditangani manual.',
  },
  {
    id: 'lock-grup-semua',
    label: 'Semua Grup WhatsApp (@g.us)',
    phoneOrGroupId: '*@g.us',
    category: 'grup',
    enabled: true,
    note: 'Kunci otomatis untuk seluruh grup keluarga, RT, maupun grup reseller.',
  },
];

const products: CrmProductStock[] = [
  {
    id: 'prd-sambal-cumi',
    sku: 'DSN-SCA-200',
    name: 'Sambal Cumi Asin',
    variant: 'Botol Kaca 200gr',
    priceRupiah: 38000,
    stockQty: 42,
    unit: 'botol',
    available: true,
    updatedAt: nowIso(),
    note: 'Contoh data awal (placeholder, silakan ganti sesuai katalog usaha Anda).',
  },
  {
    id: 'prd-sambal-paket',
    sku: 'DSN-PKT-2',
    name: 'Sambal Cumi Asin Paket Hemat',
    variant: '2 Botol x 200gr',
    priceRupiah: 72000,
    stockQty: 15,
    unit: 'paket',
    available: true,
    updatedAt: nowIso(),
    note: 'Contoh paket — otomatis dijaga Budi agar stok tidak minus.',
  },
];

const quickReplies: CrmQuickReplyTemplate[] = [
  {
    id: 'qr-harga',
    label: 'Info Harga',
    category: 'harga',
    text: 'Halo Kak, Sambal Cumi Asin 200gr harganya Rp38.000 per botol kaca. Mau pesan berapa botol hari ini?',
  },
  {
    id: 'qr-stok',
    label: 'Cek Stok Ready',
    category: 'stok',
    text: 'Stok Sambal Cumi Asin 200gr masih ready siap kirim ya Kak. Silakan infokan jumlah pesanan dan kota tujuan.',
  },
  {
    id: 'qr-ongkir',
    label: 'Tanya Alamat & Ongkir',
    category: 'ongkir',
    text: 'Siap Kak, kirim dari dapur kami setiap hari kerja. Boleh info kecamatan/kota tujuan supaya kami cek ongkirnya?',
  },
  {
    id: 'qr-pesan',
    label: 'Konfirmasi Pesanan',
    category: 'pesan',
    text: 'Baik Kak, pesanan kami catat dan tunggu konfirmasi alamat lengkapnya ya. Terima kasih sudah chat kami.',
  },
];

const conversations: CrmConversation[] = [
  {
    id: 'conv-buyer-1',
    contactName: 'Calon Pembeli',
    phoneMasked: '6285••••901',
    rawIdentifier: '6285700009901',
    isGroup: false,
    initiatedByBuyer: true,
    status: 'perlu_balas',
    productInterestId: 'prd-sambal-cumi',
    lastMessageAt: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
    unreadCount: 1,
    isPlaceholder: true,
    messages: [
      {
        id: 'msg-1',
        sender: 'buyer',
        text: 'Halo kak, Sambal Cumi Asin 200gr masih ready? Harganya berapa ya?',
        timestamp: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
      },
    ],
  },
  {
    id: 'conv-buyer-2',
    contactName: 'Calon Pembeli (Repeat)',
    phoneMasked: '6281••••442',
    rawIdentifier: '6281300004442',
    isGroup: false,
    initiatedByBuyer: true,
    status: 'terjawab_otomatis',
    productInterestId: 'prd-sambal-cumi',
    lastMessageAt: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
    unreadCount: 0,
    isPlaceholder: true,
    messages: [
      {
        id: 'msg-2',
        sender: 'buyer',
        text: 'Kak botol kaca 200gr aman dikirim luar kota?',
        timestamp: new Date(Date.now() - 29 * 60 * 1000).toISOString(),
      },
      {
        id: 'msg-3',
        sender: 'tari',
        text: 'Aman Kak, Sambal Cumi Asin 200gr Rp38.000 dikemas segel rapat dan bubble wrap tebal. Stok masih ready 42 botol, mau pesan berapa?',
        timestamp: new Date(Date.now() - 28 * 60 * 1000).toISOString(),
        delayAppliedSec: 4,
        sentenceCount: 2,
      },
    ],
  },
  {
    id: 'conv-family-1',
    contactName: 'Nomor Keluarga (Rumah)',
    phoneMasked: '6281••••111',
    rawIdentifier: '6281200001111',
    isGroup: false,
    initiatedByBuyer: true,
    status: 'dikunci_pengaman',
    lockCategory: 'keluarga',
    lockReason: 'Pengaman 2 aktif: Nomor keluarga dikunci supaya AI tidak pernah membalas.',
    lastMessageAt: new Date(Date.now() - 52 * 60 * 1000).toISOString(),
    unreadCount: 0,
    isPlaceholder: true,
    messages: [
      {
        id: 'msg-4',
        sender: 'buyer',
        text: 'Nanti malam jadi makan bareng di rumah?',
        timestamp: new Date(Date.now() - 52 * 60 * 1000).toISOString(),
      },
      {
        id: 'msg-5',
        sender: 'system_blocked',
        text: 'AI Tari diam — pesan ditahan oleh Pengaman 2 (Nomor Keluarga dikunci).',
        timestamp: new Date(Date.now() - 52 * 60 * 1000).toISOString(),
        blockedReason: 'Nomor keluarga dikunci',
      },
    ],
  },
  {
    id: 'conv-group-1',
    contactName: 'Grup Keluarga Besar',
    phoneMasked: 'Grup WA (Terkunci)',
    rawIdentifier: '120363000001@g.us',
    isGroup: true,
    initiatedByBuyer: true,
    status: 'dikunci_pengaman',
    lockCategory: 'grup',
    lockReason: 'Pengaman 2 aktif: Semua grup WA dikunci otomatis.',
    lastMessageAt: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
    unreadCount: 0,
    isPlaceholder: true,
    messages: [
      {
        id: 'msg-6',
        sender: 'buyer',
        text: 'Assalamualaikum, jadwal kumpul minggu ini jam berapa?',
        timestamp: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
      },
      {
        id: 'msg-7',
        sender: 'system_blocked',
        text: 'AI Tari diam — seluruh grup WA terkunci oleh Pengaman 2.',
        timestamp: new Date(Date.now() - 80 * 60 * 1000).toISOString(),
        blockedReason: 'Semua grup WA dikunci',
      },
    ],
  },
];

function evaluateLockCheck(
  rawIdentifier: string,
  isGroup: boolean,
  initiatedByBuyer: boolean,
): { blocked: boolean; category?: CrmLockCategory; reason?: string } {
  // Pengaman 1: Hanya membalas orang yang chat duluan (0% blast)
  if (!initiatedByBuyer && safeguards.inboundOnlyNoBlast) {
    return {
      blocked: true,
      reason: 'Pengaman 1 aktif: AI dilarang memulai chat duluan atau mengirim pesan massal (0% blast).',
    };
  }

  // Pengaman 2: Nomor keluarga, nomor pribadi, dan semua grup WA dikunci
  if (safeguards.lockFamilyPersonalGroups) {
    if (isGroup && safeguards.lockAllGroups) {
      return {
        blocked: true,
        category: 'grup',
        reason: 'Pengaman 2 aktif: Semua grup WhatsApp dikunci supaya AI tidak pernah membalas.',
      };
    }

    const incomingDigits = normalizePhoneDigits(rawIdentifier);
    for (const entry of lockedEntries) {
      if (!entry.enabled) continue;
      if (entry.category === 'grup' && entry.phoneOrGroupId === '*@g.us' && isGroup) {
        return {
          blocked: true,
          category: 'grup',
          reason: `Pengaman 2 aktif: ${entry.label} dikunci.`,
        };
      }
      const entryDigits = normalizePhoneDigits(entry.phoneOrGroupId);
      if (
        (entryDigits && incomingDigits && entryDigits === incomingDigits) ||
        (entry.phoneOrGroupId.toLowerCase() === rawIdentifier.toLowerCase())
      ) {
        return {
          blocked: true,
          category: entry.category,
          reason: `Pengaman 2 aktif: ${entry.label} (${entry.category}) dikunci agar AI tidak membalas.`,
        };
      }
    }
  }

  return { blocked: false };
}

function buildStats(): CrmBoardStats {
  const activeGuards =
    (safeguards.inboundOnlyNoBlast ? 1 : 0) +
    (safeguards.lockFamilyPersonalGroups ? 1 : 0) +
    (safeguards.antiBanEnabled ? 1 : 0);

  return {
    totalInbound: conversations.filter((c) => c.initiatedByBuyer).length,
    repliedCount: conversations.filter((c) => c.status === 'terjawab_otomatis').length,
    blockedCount: conversations.filter((c) => c.status === 'dikunci_pengaman').length,
    lockedEntriesActive: lockedEntries.filter((e) => e.enabled).length,
    safeguardsActiveCount: activeGuards,
    delayRangeLabel: safeguards.antiBanEnabled
      ? `${safeguards.typingDelayMinSec}–${safeguards.typingDelayMaxSec} dtk`
      : 'Nonaktif',
    productsTracked: products.length,
    lowStockCount: products.filter((p) => !p.available || p.stockQty <= 10).length,
    waConnectionStatus: 'siap_qr',
  };
}

function getFullState(): CrmStateResponse {
  return {
    ok: true,
    safeguards: { ...safeguards },
    lockedEntries: lockedEntries.map((e) => ({ ...e })),
    products: products.map((p) => ({ ...p })),
    conversations: conversations.map((c) => ({ ...c, messages: [...c.messages] })),
    quickReplies: quickReplies.map((q) => ({ ...q })),
    stats: buildStats(),
    connectionPlan: {
      method: 'chrome_laptop_qr',
      status: 'siap_qr',
      autoSendEnabled: false,
      note: 'Koneksi WA asli memakai QR resmi di Chrome laptop (sesi tersimpan lokal). Pada tahap ini tidak ada pesan yang dikirim ke nomor mana pun tanpa permintaan.',
    },
  };
}

function pickProductForText(text: string): CrmProductStock {
  const lower = text.toLowerCase();
  const matched = products.find(
    (p) =>
      lower.includes(p.name.toLowerCase()) ||
      lower.includes(p.variant.toLowerCase()) ||
      (lower.includes('paket') && p.name.toLowerCase().includes('paket')),
  );
  return matched ?? products[0];
}

function buildGroundedReply(buyerText: string): string {
  const product = pickProductForText(buyerText);
  if (!product) {
    return 'Halo Kak, terima kasih sudah chat kami. Boleh sebutkan produk yang sedang dicari supaya kami cek harga dan stoknya?';
  }
  const priceText = formatRupiahSimple(product.priceRupiah);
  const stockText =
    product.available && product.stockQty > 0
      ? `stok ready ${product.stockQty} ${product.unit}`
      : 'stok sedang habis/restock';
  const lower = buyerText.toLowerCase();

  if (lower.includes('ongkir') || lower.includes('kirim') || lower.includes('luar kota')) {
    return `${product.name} (${product.variant}) ${priceText} dikemas rapat aman kirim dan ${stockText}. Boleh info kota tujuan untuk cek ongkir ya Kak?`;
  }
  if (lower.includes('pesan') || lower.includes('order') || lower.includes('beli')) {
    return `Siap Kak, ${product.name} (${product.variant}) ${priceText} saat ini ${stockText}. Mau pesan berapa ${product.unit} dan kirim ke mana?`;
  }
  return `Halo Kak, ${product.name} (${product.variant}) harganya ${priceText} dan ${stockText}. Mau pesan berapa ${product.unit} hari ini?`;
}

function buildSafeWaQrChromeScript(origin: string): string {
  const safeOrigin = JSON.stringify(origin);
  const safeRules = JSON.stringify(
    {
      inboundOnlyNoBlast: safeguards.inboundOnlyNoBlast,
      lockAllGroups: safeguards.lockAllGroups,
      lockFamilyPersonalGroups: safeguards.lockFamilyPersonalGroups,
      typingDelayMinSec: safeguards.typingDelayMinSec,
      typingDelayMaxSec: safeguards.typingDelayMaxSec,
      maxReplySentences: safeguards.maxReplySentences,
      lockedCount: lockedEntries.filter((e) => e.enabled).length,
    },
    null,
    2,
  );

  return `/**
 * Skema Koneksi WhatsApp Web QR Resmi via Chrome Laptop — Aman & Anti-Blokir
 * -----------------------------------------------------------------------------------------
 * ATURAN KERAS:
 * - Tanpa Meta Graph API, tanpa Facebook Page, tanpa Cloudflare R2, tanpa Cloudinary.
 * - Tanpa kirim pesan massal (0% blast) — skrip ini TIDAK mengirim pesan ke nomor mana pun
 *   secara otomatis. Ia hanya membuka Chrome resmi dengan profil lokal untuk scan QR &
 *   memverifikasi aturan 3 Pengaman WA dari Kantor AI 3D Anda.
 *
 * Cara pakai di laptop (saat siap koneksi QR resmi nanti):
 *   1) npm init -y && npm install playwright
 *   2) node wa_qr_chrome_aman.mjs
 *   3) Scan QR resmi WhatsApp dari HP Anda satu kali (sesi tersimpan di ./profil-chrome-wa).
 */
import path from 'node:path';
import { chromium } from 'playwright';

const KANTOR_ORIGIN = ${safeOrigin};
const MODE_KIRIM_OTOMATIS = false; // Dikunci false: dilarang mengirim pesan tanpa ACC/permintaan.

const DEFAULT_SAFEGUARDS = ${safeRules};

function isLockedTarget(identifier, isGroup, lockedEntries, guards) {
  if (guards.lockFamilyPersonalGroups && isGroup && guards.lockAllGroups) {
    return { locked: true, reason: 'Semua grup WA dikunci otomatis.' };
  }
  const cleanDigits = String(identifier || '').replace(/[^0-9]/g, '');
  for (const item of lockedEntries || []) {
    if (!item.enabled) continue;
    if (item.category === 'grup' && item.phoneOrGroupId === '*@g.us' && isGroup) {
      return { locked: true, reason: item.label };
    }
    const itemDigits = String(item.phoneOrGroupId || '').replace(/[^0-9]/g, '');
    if (cleanDigits && itemDigits && cleanDigits === itemDigits) {
      return { locked: true, reason: item.label };
    }
  }
  return { locked: false };
}

function getNaturalTypingDelayMs(guards) {
  const min = Math.max(3, Number(guards.typingDelayMinSec || 3));
  const max = Math.max(min, Math.min(6, Number(guards.typingDelayMaxSec || 6)));
  return Math.round((min + Math.random() * (max - min)) * 1000);
}

async function fetchCrmPolicy() {
  try {
    const res = await fetch(\`\${KANTOR_ORIGIN}/api/crm/policy\`);
    if (res.ok) return await res.json();
  } catch {
    // Fallback ke aturan lokal bila server offline
  }
  return { safeguards: DEFAULT_SAFEGUARDS, lockedEntries: [] };
}

async function main() {
  const policy = await fetchCrmPolicy();
  const profileDir = path.resolve('./profil-chrome-wa');

  console.log('=== KONEKSI WA QR RESMI (MODE AMAN / STANDBY) ===');
  console.log('Pengaman 1 (0% Blast / Hanya Chat Masuk):', policy.safeguards.inboundOnlyNoBlast ? 'ON' : 'OFF');
  console.log('Pengaman 2 (Kunci Keluarga/Pribadi/Grup):', policy.safeguards.lockFamilyPersonalGroups ? 'ON' : 'OFF');
  console.log('Pengaman 3 (Anti-Ban Jeda 3-6 dtk & 1-2 Kalimat):', policy.safeguards.antiBanEnabled ? 'ON' : 'OFF');
  console.log('Auto-kirim aktif:', MODE_KIRIM_OTOMATIS ? 'YA' : 'TIDAK (AMAN - hanya standby QR)');
  console.log('Contoh jeda alami berikutnya:', getNaturalTypingDelayMs(policy.safeguards), 'ms');

  // Contoh pengecekan pengaman grup
  console.log('Tes kunci grup:', isLockedTarget('120363000001@g.us', true, policy.lockedEntries, policy.safeguards));

  const context = await chromium.launchPersistentContext(profileDir, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1280, height: 820 },
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto('https://web.whatsapp.com', { waitUntil: 'domcontentloaded' });
  console.log('Silakan scan QR resmi di jendela Chrome. Tekan Ctrl+C untuk menutup kapan saja.');
}

main().catch((err) => {
  console.error('Gagal membuka Chrome WA QR:', err.message);
  process.exit(1);
});
`;
}

export function registerCrmRoutes(app: Express): void {
  app.get('/api/crm/state', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getFullState());
  });

  // Public non-secret policy read for laptop Chrome QR connector script
  app.get('/api/crm/policy', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      autoSendEnabled: false,
      safeguards: { ...safeguards },
      lockedEntries: lockedEntries.map((e) => ({
        id: e.id,
        label: e.label,
        category: e.category,
        enabled: e.enabled,
        phoneOrGroupId: e.phoneOrGroupId === '*@g.us' ? '*@g.us' : maskPhone(e.phoneOrGroupId),
      })),
    });
  });

  // Toggle / update 3 Pengaman WA
  app.post('/api/crm/safeguards', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as Partial<CrmSafeguards>;

    if (typeof body.inboundOnlyNoBlast === 'boolean') {
      safeguards.inboundOnlyNoBlast = body.inboundOnlyNoBlast;
    }
    if (typeof body.lockFamilyPersonalGroups === 'boolean') {
      safeguards.lockFamilyPersonalGroups = body.lockFamilyPersonalGroups;
    }
    if (typeof body.lockAllGroups === 'boolean') {
      safeguards.lockAllGroups = body.lockAllGroups;
    }
    if (typeof body.antiBanEnabled === 'boolean') {
      safeguards.antiBanEnabled = body.antiBanEnabled;
    }
    if (typeof body.typingDelayMinSec === 'number' && Number.isFinite(body.typingDelayMinSec)) {
      safeguards.typingDelayMinSec = Math.min(6, Math.max(3, Math.round(body.typingDelayMinSec)));
    }
    if (typeof body.typingDelayMaxSec === 'number' && Number.isFinite(body.typingDelayMaxSec)) {
      safeguards.typingDelayMaxSec = Math.min(
        6,
        Math.max(safeguards.typingDelayMinSec, Math.round(body.typingDelayMaxSec)),
      );
    }
    if (safeguards.typingDelayMaxSec < safeguards.typingDelayMinSec) {
      safeguards.typingDelayMaxSec = safeguards.typingDelayMinSec;
    }
    if (body.maxReplySentences === 1 || body.maxReplySentences === 2) {
      safeguards.maxReplySentences = body.maxReplySentences;
    }

    res.json(getFullState());
  });

  // Locked contacts & groups CRUD
  app.post('/api/crm/locked-entries', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const label = String(req.body?.label ?? '').trim().slice(0, 80);
    const rawId = String(req.body?.phoneOrGroupId ?? '').trim().slice(0, 64);
    const category = String(req.body?.category ?? 'keluarga') as CrmLockCategory;
    const note = String(req.body?.note ?? '').trim().slice(0, 160);

    if (!label || !rawId) {
      res.status(400).json({ ok: false, error: 'Nama kontak dan nomor/ID grup wajib diisi.' });
      return;
    }
    if (!['keluarga', 'pribadi', 'grup'].includes(category)) {
      res.status(400).json({ ok: false, error: 'Kategori kunci tidak valid.' });
      return;
    }

    const entry: CrmLockedEntry = {
      id: `lock-${crypto.randomBytes(4).toString('hex')}`,
      label,
      phoneOrGroupId: category === 'grup' ? rawId : normalizePhoneDigits(rawId) || rawId,
      category,
      enabled: true,
      note: note || undefined,
    };
    lockedEntries.unshift(entry);
    res.status(201).json(getFullState());
  });

  app.post('/api/crm/locked-entries/:id/toggle', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id || '');
    const found = lockedEntries.find((e) => e.id === id);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Entri kunci tidak ditemukan.' });
      return;
    }
    found.enabled = typeof req.body?.enabled === 'boolean' ? req.body.enabled : !found.enabled;
    res.json(getFullState());
  });

  app.delete('/api/crm/locked-entries/:id', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id || '');
    if (id === 'lock-grup-semua') {
      res.status(400).json({
        ok: false,
        error: 'Aturan "Semua Grup WA" tidak dihapus; gunakan saklar ON/OFF saja.',
      });
      return;
    }
    const idx = lockedEntries.findIndex((e) => e.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Entri kunci tidak ditemukan.' });
      return;
    }
    lockedEntries.splice(idx, 1);
    res.json(getFullState());
  });

  // Budi: Product price & stock CRUD
  app.post('/api/crm/products', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const name = String(req.body?.name ?? '').trim().slice(0, 80);
    const variant = String(req.body?.variant ?? '').trim().slice(0, 60);
    const sku = String(req.body?.sku ?? '').trim().slice(0, 32);
    const unit = String(req.body?.unit ?? 'botol').trim().slice(0, 20) || 'pcs';
    const priceRupiah = Math.round(Number(req.body?.priceRupiah ?? 0));
    const stockQty = Math.round(Number(req.body?.stockQty ?? 0));
    const note = String(req.body?.note ?? '').trim().slice(0, 160);

    if (!name || !Number.isFinite(priceRupiah) || priceRupiah <= 0 || !Number.isFinite(stockQty) || stockQty < 0) {
      res.status(400).json({ ok: false, error: 'Nama produk, harga valid (> 0), dan stok (>= 0) wajib diisi.' });
      return;
    }

    const item: CrmProductStock = {
      id: `prd-${crypto.randomBytes(4).toString('hex')}`,
      sku: sku || `SKU-${Date.now().toString().slice(-4)}`,
      name,
      variant: variant || 'Reguler',
      priceRupiah,
      stockQty,
      unit,
      available: stockQty > 0,
      updatedAt: nowIso(),
      note: note || undefined,
    };
    products.push(item);
    res.status(201).json(getFullState());
  });

  app.post('/api/crm/products/:id', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id || '');
    const found = products.find((p) => p.id === id);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Produk tidak ditemukan.' });
      return;
    }
    if (typeof req.body?.priceRupiah === 'number' && Number.isFinite(req.body.priceRupiah) && req.body.priceRupiah > 0) {
      found.priceRupiah = Math.round(req.body.priceRupiah);
    }
    if (typeof req.body?.stockQty === 'number' && Number.isFinite(req.body.stockQty) && req.body.stockQty >= 0) {
      found.stockQty = Math.round(req.body.stockQty);
      found.available = found.stockQty > 0;
    }
    if (typeof req.body?.available === 'boolean') {
      found.available = req.body.available;
    }
    if (typeof req.body?.note === 'string') {
      found.note = req.body.note.trim().slice(0, 160);
    }
    found.updatedAt = nowIso();
    res.json(getFullState());
  });

  // Simulasi pesan masuk (untuk uji 3 Pengaman WA secara lokal — tidak pernah mengirim WA sungguhan!)
  app.post('/api/crm/simulate-inbound', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const contactName = String(req.body?.contactName ?? 'Calon Pembeli').trim().slice(0, 60) || 'Calon Pembeli';
    const rawIdentifier = String(req.body?.phoneOrGroupId ?? '6285700009901').trim().slice(0, 64);
    const isGroup = Boolean(req.body?.isGroup) || rawIdentifier.includes('@g.us');
    const initiatedByBuyer = req.body?.initiatedByBuyer !== false;
    const text = String(req.body?.text ?? '').trim().slice(0, 400);

    if (!text) {
      res.status(400).json({ ok: false, error: 'Isi pesan simulasi belum ditulis.' });
      return;
    }

    const check = evaluateLockCheck(rawIdentifier, isGroup, initiatedByBuyer);
    const ts = nowIso();
    const convId = `conv-${crypto.randomBytes(4).toString('hex')}`;
    const conv: CrmConversation = {
      id: convId,
      contactName,
      phoneMasked: isGroup ? 'Grup WA (Simulasi)' : maskPhone(rawIdentifier),
      rawIdentifier,
      isGroup,
      initiatedByBuyer,
      status: check.blocked ? 'dikunci_pengaman' : 'perlu_balas',
      lockCategory: check.category,
      lockReason: check.reason,
      lastMessageAt: ts,
      unreadCount: check.blocked ? 0 : 1,
      isPlaceholder: true,
      messages: [
        {
          id: `msg-${crypto.randomBytes(3).toString('hex')}`,
          sender: 'buyer',
          text,
          timestamp: ts,
        },
      ],
    };

    if (check.blocked) {
      conv.messages.push({
        id: `msg-${crypto.randomBytes(3).toString('hex')}`,
        sender: 'system_blocked',
        text: `AI Tari diam — ${check.reason}`,
        timestamp: ts,
        blockedReason: check.reason,
      });
    }

    conversations.unshift(conv);
    res.status(201).json({
      ...getFullState(),
      createdConversationId: convId,
      blocked: check.blocked,
      blockedReason: check.reason ?? null,
    });
  });

  // Balas cepat / simulasi balasan Tari (hanya di antarmuka simulasi lokal — TIDAK mengirim ke nomor WA asli)
  app.post('/api/crm/conversations/:id/reply', crmJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id || '');
    const conv = conversations.find((c) => c.id === id);
    if (!conv) {
      res.status(404).json({ ok: false, error: 'Percakapan tidak ditemukan.' });
      return;
    }

    const check = evaluateLockCheck(conv.rawIdentifier, conv.isGroup, conv.initiatedByBuyer);
    if (check.blocked) {
      res.status(403).json({
        ok: false,
        blocked: true,
        error: check.reason || 'Pesan ditahan oleh Pengaman WA.',
      });
      return;
    }

    const useAuto = Boolean(req.body?.autoFromBudi);
    const rawReply = useAuto
      ? buildGroundedReply(conv.messages.filter((m) => m.sender === 'buyer').slice(-1)[0]?.text || '')
      : String(req.body?.text ?? '').trim().slice(0, 500);

    if (!rawReply) {
      res.status(400).json({ ok: false, error: 'Teks balasan belum diisi.' });
      return;
    }

    let finalReply = rawReply;
    let wasTrimmed = false;
    if (safeguards.antiBanEnabled) {
      const clamped = clampToMaxSentences(rawReply, safeguards.maxReplySentences);
      finalReply = clamped.text;
      wasTrimmed = clamped.trimmed;
    }

    const delaySec = safeguards.antiBanEnabled
      ? safeguards.typingDelayMinSec +
        Math.floor(Math.random() * (safeguards.typingDelayMaxSec - safeguards.typingDelayMinSec + 1))
      : 0;

    conv.messages.push({
      id: `msg-${crypto.randomBytes(3).toString('hex')}`,
      sender: 'tari',
      text: finalReply,
      timestamp: nowIso(),
      delayAppliedSec: delaySec,
      sentenceCount: countSentences(finalReply),
    });
    conv.status = 'terjawab_otomatis';
    conv.unreadCount = 0;
    conv.lastMessageAt = nowIso();

    res.json({
      ...getFullState(),
      replyMeta: {
        simulatedOnly: true,
        delayAppliedSec: delaySec,
        trimmedToMaxSentences: wasTrimmed,
        sentenceCount: countSentences(finalReply),
      },
    });
  });

  // Downloadable safe Chrome laptop QR connector script (NO Meta Graph API, NO auto-send!)
  app.get('/api/crm/wa-script', (req: Request, res: Response) => {
    const reqProto = req.protocol === 'https' ? 'https' : 'http';
    const rawHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
    const reqHost = /^[a-zA-Z0-9.:-]{1,255}$/.test(rawHost) ? rawHost : 'localhost:3000';
    const envAppUrl = sanitizeEnvValue(process.env.APP_URL);
    const origin =
      envAppUrl && /^https?:\/\//i.test(envAppUrl)
        ? envAppUrl.replace(/\/+$/, '')
        : `${reqProto}://${reqHost}`;

    const script = buildSafeWaQrChromeScript(origin);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="wa_qr_chrome_aman.mjs"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(script);
  });
}
