import dotenv from 'dotenv';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ExpenseRecord,
  PaymentStatus,
  SaleRecord,
  SheetDatasetResponse,
  SheetVerifyDateStats,
  SheetVerifyResponse,
  TabSyncStatus,
  TargetRecord,
} from './src/types/office.ts';
import { registerMarketingRoutes } from './server/marketingRoutes.ts';
import { registerCrmRoutes } from './server/crmRoutes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DEFAULT_SHEET_ID = '1nQ4YUflhBXAE5MAvkHNEN1pUhZtTRbnxq0tWf_Kil4A';
const ALLOWED_TABS = ['Penjualan_Harian', 'Target_Harian', 'Pengeluaran_Harian'] as const;
const FETCH_TIMEOUT_MS = 8000;
const SHEET_ID_REGEX = /^[a-zA-Z0-9_-]{20,80}$/;

function isValidSheetId(value: string): boolean {
  return SHEET_ID_REGEX.test(value);
}

function getConfiguredSheetId(): { sheetId: string; isCustomEnv: boolean } {
  const envVal = (process.env.SHEET_ID ?? '').trim();
  if (envVal && isValidSheetId(envVal)) {
    return { sheetId: envVal, isCustomEnv: envVal !== DEFAULT_SHEET_ID };
  }
  return { sheetId: DEFAULT_SHEET_ID, isCustomEnv: false };
}

function buildSheetUrl(sheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
}

type TabName = (typeof ALLOWED_TABS)[number];

interface ParsedSheetTable {
  headers: string[];
  rows: string[][];
}

function normalizeHeader(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parseAmount(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.round(raw);
  }
  const text = String(raw ?? '').trim();
  if (!text) return 0;
  // Remove currency symbols and spaces
  let cleaned = text.replace(/rp|idr|\s+/gi, '');
  // Handle Indonesian formatting like 1.250.000,00 or 1.250.000
  if (cleaned.includes('.') && cleaned.includes(',')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (/^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '');
  } else if (/^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else {
    cleaned = cleaned.replace(',', '.');
  }
  cleaned = cleaned.replace(/[^0-9.-]/g, '');
  const value = Number(cleaned);
  return Number.isFinite(value) ? Math.round(value) : 0;
}

const MONTH_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  january: '01',
  feb: '02',
  februari: '02',
  february: '02',
  mar: '03',
  maret: '03',
  march: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  june: '06',
  jul: '07',
  juli: '07',
  july: '07',
  agu: '08',
  ags: '08',
  agustus: '08',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oktober: '10',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  des: '12',
  desember: '12',
  dec: '12',
  december: '12',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseDateIso(raw: unknown): string {
  const text = String(raw ?? '').trim();
  if (!text) return '';

  // Google Visualization Date(YYYY,M,D) where M is 0-indexed
  const gvizMatch = /^Date\((\d{4}),\s*(\d{1,2}),\s*(\d{1,2})/i.exec(text);
  if (gvizMatch) {
    const year = Number(gvizMatch[1]);
    const month = Number(gvizMatch[2]) + 1;
    const day = Number(gvizMatch[3]);
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  // ISO YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(text);
  if (isoMatch) {
    return `${isoMatch[1]}-${pad2(Number(isoMatch[2]))}-${pad2(Number(isoMatch[3]))}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(text);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${pad2(Number(dmyMatch[2]))}-${pad2(Number(dmyMatch[1]))}`;
  }

  // "14 Des 2026" or "14 Desember 2026"
  const textMatch = /^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/.exec(text);
  if (textMatch) {
    const month = MONTH_MAP[textMatch[2].toLowerCase()];
    if (month) {
      return `${textMatch[3]}-${month}-${pad2(Number(textMatch[1]))}`;
    }
  }

  return '';
}

function parseStatus(raw: string): PaymentStatus {
  const value = raw.trim().toLowerCase();
  if (
    value.includes('lunas') ||
    value.includes('paid') ||
    value.includes('selesai') ||
    value.includes('settled') ||
    value === 'ok'
  ) {
    return 'Lunas';
  }
  return 'Pending';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseCsv(text: string): ParsedSheetTable {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };
  const headers = parseCsvLine(lines[0]);
  const rows = lines.slice(1).map(parseCsvLine);
  return { headers, rows };
}

function parseGvizJson(rawText: string): ParsedSheetTable | null {
  const start = rawText.indexOf('{');
  const end = rawText.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const payload = JSON.parse(rawText.slice(start, end + 1)) as {
    status?: string;
    table?: {
      cols?: Array<{ label?: string; id?: string }>;
      rows?: Array<{ c?: Array<{ v?: unknown; f?: string } | null> }>;
    };
  };
  if (payload.status !== 'ok' || !payload.table) return null;

  const cols = payload.table.cols ?? [];
  const rawRows = payload.table.rows ?? [];
  const headers = cols.map((col) => (col.label || col.id || '').trim());

  const rows: string[][] = rawRows.map((row) => {
    const cells = row.c ?? [];
    return cols.map((_, idx) => {
      const cell = cells[idx];
      if (!cell) return '';
      if (cell.f !== undefined && cell.f !== null && String(cell.f).trim() !== '') {
        return String(cell.f).trim();
      }
      if (cell.v !== undefined && cell.v !== null) {
        return String(cell.v).trim();
      }
      return '';
    });
  });

  // If Google Sheet didn't expose header labels in cols, use first row
  const hasRealLabels = headers.some((h) => h && !/^[A-Z]$/.test(h));
  if (!hasRealLabels && rows.length > 0) {
    return {
      headers: rows[0],
      rows: rows.slice(1),
    };
  }
  return { headers, rows };
}

async function fetchTab(
  tabName: TabName,
  sheetId: string,
): Promise<{ table: ParsedSheetTable | null; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tabName)}`;
    const response = await fetch(gvizUrl, {
      signal: controller.signal,
      headers: { Accept: 'text/plain, application/json' },
    });

    if (response.ok) {
      const body = await response.text();
      if (!body.includes('accounts.google.com') && !body.includes('<html')) {
        const parsed = parseGvizJson(body);
        if (parsed) {
          return { table: parsed };
        }
      }
    }

    // Fallback to CSV export URL for the exact allowlisted tab
    const csvUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabName)}`;
    const csvRes = await fetch(csvUrl, { signal: controller.signal });
    if (!csvRes.ok) {
      return { table: null, error: `HTTP ${csvRes.status}` };
    }
    const csvText = await csvRes.text();
    if (csvText.includes('accounts.google.com') || csvText.includes('<!DOCTYPE html')) {
      return { table: null, error: 'Sheet memerlukan akses publik' };
    }
    return { table: parseCsv(csvText) };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal terhubung ke Google Sheet';
    return { table: null, error: message };
  } finally {
    clearTimeout(timeout);
  }
}

function findColIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map(normalizeHeader);
  for (const candidate of candidates) {
    const exact = normalized.indexOf(candidate);
    if (exact !== -1) return exact;
  }
  for (const candidate of candidates) {
    if (candidate.length <= 2) continue;
    const partial = normalized.findIndex((h) => h.includes(candidate));
    if (partial !== -1) return partial;
  }
  return -1;
}

function mapSales(table: ParsedSheetTable): SaleRecord[] {
  const dateIdx = findColIndex(table.headers, ['tanggal', 'date', 'tgl']);
  const timeIdx = findColIndex(table.headers, ['jam', 'waktu', 'time']);
  const idIdx = findColIndex(table.headers, ['id_transaksi', 'no_transaksi', 'invoice', 'kode', 'no_order', 'ref', 'id']);
  const customerIdx = findColIndex(table.headers, ['pelanggan', 'customer', 'nama', 'klien', 'pembeli']);
  const itemIdx = findColIndex(table.headers, ['produk', 'item', 'layanan', 'paket', 'deskripsi']);
  const qtyIdx = findColIndex(table.headers, ['qty', 'kuantitas', 'unit', 'pcs']);
  const unitPriceIdx = findColIndex(table.headers, ['harga_satuan', 'harga', 'price']);
  const channelIdx = findColIndex(table.headers, ['channel', 'sumber', 'kanal', 'platform']);
  const amountIdx = findColIndex(table.headers, ['total_omzet', 'nominal', 'total', 'omzet', 'jumlah', 'nilai', 'amount']);
  const statusIdx = findColIndex(table.headers, ['status', 'status_pembayaran', 'pembayaran']);
  const methodIdx = findColIndex(table.headers, ['metode_bayar', 'metode', 'payment', 'bank']);
  const noteIdx = findColIndex(table.headers, ['catatan', 'note', 'notes', 'keterangan']);

  if (dateIdx === -1 || amountIdx === -1) return [];

  const records: SaleRecord[] = [];
  table.rows.forEach((row, index) => {
    const date = parseDateIso(row[dateIdx]);
    const amount = parseAmount(row[amountIdx]);
    if (!date || amount <= 0) return;
    const rawQty = qtyIdx !== -1 ? parseAmount(row[qtyIdx]) : 0;
    const rawUnitPrice = unitPriceIdx !== -1 ? parseAmount(row[unitPriceIdx]) : 0;
    records.push({
      id: (idIdx !== -1 && row[idIdx]) || `TRX-${date.replace(/-/g, '')}-${String(index + 1).padStart(2, '0')}`,
      date,
      time: timeIdx !== -1 && row[timeIdx] ? row[timeIdx] : undefined,
      customer: (customerIdx !== -1 && row[customerIdx]) || `Pelanggan ${index + 1}`,
      item: (itemIdx !== -1 && row[itemIdx]) || 'Transaksi Operasional',
      qty: rawQty > 0 ? rawQty : 1,
      unitPrice: rawUnitPrice > 0 ? rawUnitPrice : undefined,
      channel: (channelIdx !== -1 && row[channelIdx]) || '-',
      amount,
      status: statusIdx !== -1 ? parseStatus(row[statusIdx] ?? '') : 'Lunas',
      paymentMethod: (methodIdx !== -1 && row[methodIdx]) || '-',
      note: noteIdx !== -1 && row[noteIdx] ? row[noteIdx] : undefined,
    });
  });
  return records;
}

function mapTargets(table: ParsedSheetTable): TargetRecord[] {
  const dateIdx = findColIndex(table.headers, ['tanggal', 'date', 'tgl']);
  const targetIdx = findColIndex(table.headers, ['target_omzet', 'target_harian', 'target', 'nominal', 'nilai']);
  const targetTrxIdx = findColIndex(table.headers, ['target_transaksi', 'target_trx', 'target_order']);
  const picIdx = findColIndex(table.headers, ['pic_operasional', 'pic', 'penanggung_jawab', 'admin', 'owner']);
  const noteIdx = findColIndex(table.headers, ['catatan_owner', 'catatan', 'note', 'keterangan']);

  if (dateIdx === -1 || targetIdx === -1) return [];

  const records: TargetRecord[] = [];
  for (const row of table.rows) {
    const date = parseDateIso(row[dateIdx]);
    const target = parseAmount(row[targetIdx]);
    if (!date || target <= 0) continue;
    const rawTargetTrx = targetTrxIdx !== -1 ? parseAmount(row[targetTrxIdx]) : 0;
    records.push({
      date,
      target,
      targetTransactions: rawTargetTrx > 0 ? rawTargetTrx : undefined,
      pic: picIdx !== -1 && row[picIdx] ? row[picIdx] : undefined,
      note: noteIdx !== -1 && row[noteIdx] ? row[noteIdx] : undefined,
    });
  }
  return records;
}

function mapExpenses(table: ParsedSheetTable): ExpenseRecord[] {
  const dateIdx = findColIndex(table.headers, ['tanggal', 'date', 'tgl']);
  const idIdx = findColIndex(table.headers, ['id_pengeluaran', 'kode_pengeluaran', 'id', 'kode', 'no_bukti']);
  const categoryIdx = findColIndex(table.headers, ['kategori', 'category', 'jenis', 'pos']);
  const descIdx = findColIndex(table.headers, ['keterangan', 'deskripsi', 'description', 'keperluan', 'item', 'nama']);
  const amountIdx = findColIndex(table.headers, ['nominal', 'biaya', 'jumlah', 'total', 'pengeluaran', 'amount']);
  const statusIdx = findColIndex(table.headers, ['status']);

  if (dateIdx === -1 || amountIdx === -1) return [];

  const records: ExpenseRecord[] = [];
  table.rows.forEach((row, index) => {
    const date = parseDateIso(row[dateIdx]);
    const amount = parseAmount(row[amountIdx]);
    if (!date || amount <= 0) return;
    records.push({
      id: (idIdx !== -1 && row[idIdx]) || `EXP-${date.replace(/-/g, '')}-${String(index + 1).padStart(2, '0')}`,
      date,
      category: (categoryIdx !== -1 && row[categoryIdx]) || 'Operasional',
      description: (descIdx !== -1 && row[descIdx]) || 'Pengeluaran harian',
      amount,
      status: statusIdx !== -1 && row[statusIdx] ? row[statusIdx] : undefined,
    });
  });
  return records;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

async function loadSheetSnapshot(sheetId: string) {
  const checkedAt = new Date().toISOString();
  const [salesRes, targetsRes, expensesRes] = await Promise.all([
    fetchTab('Penjualan_Harian', sheetId),
    fetchTab('Target_Harian', sheetId),
    fetchTab('Pengeluaran_Harian', sheetId),
  ]);

  const sales = salesRes.table ? mapSales(salesRes.table) : [];
  const targets = targetsRes.table ? mapTargets(targetsRes.table) : [];
  const expenses = expensesRes.table ? mapExpenses(expensesRes.table) : [];

  const tabs: TabSyncStatus[] = [
    {
      name: 'Penjualan_Harian',
      ok: Boolean(salesRes.table) && sales.length > 0,
      rowCount: sales.length,
      error: salesRes.error || (sales.length === 0 ? 'Tab kosong atau kolom belum sesuai' : undefined),
    },
    {
      name: 'Target_Harian',
      ok: Boolean(targetsRes.table) && targets.length > 0,
      rowCount: targets.length,
      error: targetsRes.error || (targets.length === 0 ? 'Tab kosong atau kolom belum sesuai' : undefined),
    },
    {
      name: 'Pengeluaran_Harian',
      ok: Boolean(expensesRes.table) && expenses.length > 0,
      rowCount: expenses.length,
      error: expensesRes.error || (expenses.length === 0 ? 'Tab kosong atau kolom belum sesuai' : undefined),
    },
  ];

  const hasLiveData = sales.length > 0 || targets.length > 0 || expenses.length > 0;
  return { checkedAt, sales, targets, expenses, tabs, hasLiveData };
}

app.get('/api/sheet-data', async (_req, res) => {
  const { sheetId: configuredId, isCustomEnv } = getConfiguredSheetId();
  const snapshot = await loadSheetSnapshot(configuredId);

  const response: SheetDatasetResponse = {
    source: snapshot.hasLiveData ? 'google_sheet' : 'fallback',
    sheetId: configuredId,
    sheetUrl: buildSheetUrl(configuredId),
    configuredSheetId: configuredId,
    defaultSheetId: DEFAULT_SHEET_ID,
    isCustomSheetEnv: isCustomEnv,
    checkedAt: snapshot.checkedAt,
    reason: snapshot.hasLiveData
      ? undefined
      : 'Google Sheet publik belum terhubung, memerlukan izin akses publik, atau seluruh tab masih kosong.',
    tabs: snapshot.tabs,
    sales: snapshot.sales,
    targets: snapshot.targets,
    expenses: snapshot.expenses,
  };

  res.setHeader('Cache-Control', 'no-store');
  res.json(response);
});

app.get('/api/sheet-verify', async (req, res) => {
  const { sheetId: configuredId, isCustomEnv } = getConfiguredSheetId();
  const querySheetId = typeof req.query.sheetId === 'string' ? req.query.sheetId.trim() : '';
  const targetSheetId = querySheetId || configuredId;

  if (!isValidSheetId(targetSheetId)) {
    res.status(400).json({
      ok: false,
      source: 'error',
      sheetId: targetSheetId,
      sheetUrl: '',
      configuredSheetId: configuredId,
      defaultSheetId: DEFAULT_SHEET_ID,
      isCustomSheetEnv: isCustomEnv,
      checkedAt: new Date().toISOString(),
      error: 'Format ID Google Sheet tidak valid. Gunakan 20–80 karakter huruf, angka, "_" atau "-".',
      tabs: [],
      dates: [],
      byDate: [],
    } satisfies SheetVerifyResponse);
    return;
  }

  const snapshot = await loadSheetSnapshot(targetSheetId);
  const dateSet = new Set<string>();
  for (const s of snapshot.sales) if (s.date) dateSet.add(s.date);
  for (const e of snapshot.expenses) if (e.date) dateSet.add(e.date);
  for (const t of snapshot.targets) if (t.date) dateSet.add(t.date);
  const dates = Array.from(dateSet).sort();

  const byDate: SheetVerifyDateStats[] = dates.map((date) => {
    const daySales = snapshot.sales.filter((s) => s.date === date);
    const dayExpenses = snapshot.expenses.filter((e) => e.date === date);
    const targetRow = snapshot.targets.find((t) => t.date === date);

    let lunas = 0;
    let pending = 0;
    let paidCount = 0;
    let pendingCount = 0;
    let totalQty = 0;

    for (const row of daySales) {
      totalQty += row.qty && row.qty > 0 ? row.qty : 1;
      if (row.status === 'Lunas') {
        lunas += row.amount;
        paidCount += 1;
      } else {
        pending += row.amount;
        pendingCount += 1;
      }
    }

    const totalExpenses = dayExpenses.reduce((sum, item) => sum + item.amount, 0);
    return {
      date,
      totalOmzet: lunas + pending,
      lunas,
      pending,
      paidCount,
      pendingCount,
      totalTransactions: daySales.length,
      totalQty,
      totalExpenses,
      expenseCount: dayExpenses.length,
      target: targetRow?.target ?? 0,
      targetTransactions: targetRow?.targetTransactions ?? 0,
      pic: targetRow?.pic ?? '',
    };
  });

  const payload: SheetVerifyResponse = {
    ok: snapshot.hasLiveData,
    source: snapshot.hasLiveData ? 'google_sheet' : 'error',
    sheetId: targetSheetId,
    sheetUrl: buildSheetUrl(targetSheetId),
    configuredSheetId: configuredId,
    defaultSheetId: DEFAULT_SHEET_ID,
    isCustomSheetEnv: isCustomEnv,
    checkedAt: snapshot.checkedAt,
    error: snapshot.hasLiveData
      ? undefined
      : 'Sheet terpilih belum dapat dibaca atau seluruh tab kosong. Pastikan akses berbagi diset ke publik.',
    tabs: snapshot.tabs,
    dates,
    byDate,
  };

  res.setHeader('Cache-Control', 'no-store');
  res.json(payload);
});

function sanitizeEnvValue(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizeBotToken(raw: string | undefined): string {
  const cleaned = sanitizeEnvValue(raw);
  return /^bot\d{5,}:/i.test(cleaned) ? cleaned.slice(3) : cleaned;
}

function extractBotNumericId(token: string): string | null {
  const match = /^(\d{5,}):[A-Za-z0-9_-]{20,}$/.exec(token);
  return match ? match[1] : null;
}

function sanitizeTelegramDescription(desc: unknown, botToken: string): string {
  if (typeof desc !== 'string') return '';
  let text = desc.replace(/\s+/g, ' ').trim();
  if (botToken && text.includes(botToken)) {
    text = text.replaceAll(botToken, '[TOKEN]');
  }
  return text.slice(0, 220);
}

function explainTelegramError(
  status: number,
  rawDescription: unknown,
  botToken: string,
  migrateToChatId?: number | null,
): { message: string; hint?: string } {
  const desc = sanitizeTelegramDescription(rawDescription, botToken);
  const lower = desc.toLowerCase();

  if (status === 403) {
    if (lower.includes("can't initiate conversation")) {
      return {
        message: 'Telegram API 403: Bot belum bisa memulai chat pribadi dengan akun tujuan.',
        hint: 'Buka bot Anda di Telegram lalu tekan Start (/start), kemudian tekan Kirim Ulang.',
      };
    }
    if (lower.includes('blocked by the user')) {
      return {
        message: 'Telegram API 403: Bot sedang diblokir oleh akun tujuan.',
        hint: 'Buka blokir bot di Telegram lalu kirim pesan /start.',
      };
    }
    if (
      lower.includes('not a member') ||
      lower.includes('kicked') ||
      lower.includes('not in the chat')
    ) {
      return {
        message: 'Telegram API 403: Bot belum menjadi anggota grup/channel tujuan.',
        hint: 'Tambahkan bot ke grup atau channel tujuan (jadikan Admin bila mengirim ke channel).',
      };
    }
    if (
      lower.includes('not enough rights') ||
      lower.includes('need administrator rights') ||
      lower.includes('restricted') ||
      lower.includes("can't send messages")
    ) {
      return {
        message: 'Telegram API 403: Bot tidak memiliki izin mengirim pesan di grup/channel tujuan.',
        hint: 'Aktifkan izin kirim pesan untuk bot atau jadikan bot sebagai Admin.',
      };
    }
    if (lower.includes('send messages to itself') || lower.includes('to bots')) {
      return {
        message: 'Telegram API 403: TELEGRAM_CHAT_ID berisi ID bot, bukan ID penerima.',
        hint: 'Ganti TELEGRAM_CHAT_ID dengan chat ID akun pribadi (cek via @userinfobot) atau grup (-100...).',
      };
    }
    if (lower.includes('user is deactivated')) {
      return {
        message: 'Telegram API 403: Akun Telegram tujuan sudah tidak aktif.',
        hint: 'Perbarui TELEGRAM_CHAT_ID ke akun atau grup aktif.',
      };
    }
    return {
      message: desc
        ? `Telegram API 403 (Akses ditolak): ${desc}`
        : 'Telegram API 403: Akses ditolak oleh Telegram.',
      hint: 'Pastikan Anda sudah menekan /start pada bot, bot sudah dimasukkan ke grup/channel (Admin untuk channel), dan TELEGRAM_CHAT_ID bukan ID bot.',
    };
  }

  if (status === 401 || status === 404) {
    return {
      message: `Telegram API ${status}: Token bot tidak valid atau salah format.`,
      hint: 'Periksa TELEGRAM_BOT_TOKEN dari @BotFather (tanpa awalan "bot", spasi, atau tanda kutip).',
    };
  }

  if (status === 400) {
    if (lower.includes('chat not found')) {
      return {
        message: 'Telegram API 400: Chat tujuan tidak ditemukan.',
        hint: 'Periksa TELEGRAM_CHAT_ID, pastikan Anda sudah menekan /start di bot (chat pribadi), atau bot sudah dimasukkan ke grup/channel.',
      };
    }
    if (lower.includes('upgraded to a supergroup')) {
      const migratedHint =
        typeof migrateToChatId === 'number' && Number.isFinite(migrateToChatId)
          ? `Grup sudah menjadi supergroup. Ganti TELEGRAM_CHAT_ID ke ${migrateToChatId}.`
          : 'Grup sudah berubah menjadi supergroup. Perbarui TELEGRAM_CHAT_ID ke ID baru (diawali -100).';
      return {
        message: 'Telegram API 400: ID grup lama sudah tidak berlaku.',
        hint: migratedHint,
      };
    }
    if (lower.includes('group chat was deactivated')) {
      return {
        message: 'Telegram API 400: Grup Telegram tujuan sudah dinonaktifkan.',
        hint: 'Perbarui TELEGRAM_CHAT_ID ke grup aktif.',
      };
    }
    return {
      message: desc
        ? `Telegram API 400: ${desc}`
        : 'Telegram API 400: Permintaan ditolak oleh Telegram.',
      hint: 'Periksa kembali format TELEGRAM_CHAT_ID dan isi pesan.',
    };
  }

  if (status === 429) {
    return {
      message: 'Telegram API 429: Terlalu banyak percobaan kirim dalam waktu singkat.',
      hint: 'Tunggu beberapa detik lalu coba kirim ulang.',
    };
  }

  return {
    message: desc
      ? `Telegram API mengembalikan status ${status}: ${desc}`
      : `Telegram API mengembalikan status ${status}. Periksa kembali token dan chat ID.`,
  };
}

app.post('/api/telegram/test', async (req, res) => {
  const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!rawMessage || rawMessage.length > 3500) {
    res.status(400).json({
      ok: false,
      mode: 'simulation',
      sentAt: new Date().toISOString(),
      message: 'Isi pesan laporan tidak valid atau terlalu panjang.',
    });
    return;
  }

  const botToken = normalizeBotToken(process.env.TELEGRAM_BOT_TOKEN);
  const chatId = sanitizeEnvValue(process.env.TELEGRAM_CHAT_ID);

  if (!botToken || !chatId) {
    res.json({
      ok: true,
      mode: 'simulation',
      sentAt: new Date().toISOString(),
      message:
        'Mode simulasi aktif: kredensial bot Telegram belum diisi di environment server. Pratinjau 10 detik ditampilkan.',
    });
    return;
  }

  const botId = extractBotNumericId(botToken);
  if (!botId) {
    res.status(400).json({
      ok: false,
      mode: 'telegram_api',
      sentAt: new Date().toISOString(),
      message: 'Format TELEGRAM_BOT_TOKEN tidak valid.',
      hint: 'Salin ulang token lengkap dari @BotFather tanpa awalan "bot", spasi, atau tanda kutip.',
    });
    return;
  }

  if (!/^(-?\d{5,}|@[A-Za-z0-9_]{5,})$/.test(chatId)) {
    res.status(400).json({
      ok: false,
      mode: 'telegram_api',
      sentAt: new Date().toISOString(),
      message: 'Format TELEGRAM_CHAT_ID tidak valid.',
      hint: 'Gunakan ID angka (contoh pribadi atau grup -100...) atau @username channel publik.',
    });
    return;
  }

  if (chatId === botId) {
    res.status(400).json({
      ok: false,
      mode: 'telegram_api',
      sentAt: new Date().toISOString(),
      telegramStatus: 403,
      message: 'TELEGRAM_CHAT_ID berisi ID bot sendiri, sehingga Telegram menolak pengiriman.',
      hint: 'Ganti TELEGRAM_CHAT_ID dengan chat ID akun pribadi (cek via @userinfobot) atau grup tujuan.',
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: rawMessage,
        disable_web_page_preview: true,
      }),
    });

    if (!tgRes.ok) {
      const tgErrorBody = (await tgRes.json().catch(() => null)) as {
        description?: string;
        parameters?: { migrate_to_chat_id?: number };
      } | null;

      const explained = explainTelegramError(
        tgRes.status,
        tgErrorBody?.description,
        botToken,
        tgErrorBody?.parameters?.migrate_to_chat_id ?? null,
      );

      res.status(502).json({
        ok: false,
        mode: 'telegram_api',
        sentAt: new Date().toISOString(),
        telegramStatus: tgRes.status,
        message: explained.message,
        hint: explained.hint,
      });
      return;
    }

    res.json({
      ok: true,
      mode: 'telegram_api',
      sentAt: new Date().toISOString(),
      message: 'Laporan uji berhasil dikirim ke Telegram.',
    });
  } catch {
    res.status(502).json({
      ok: false,
      mode: 'telegram_api',
      sentAt: new Date().toISOString(),
      message: 'Tidak dapat menghubungi Telegram API. Pratinjau tetap tersedia.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

function validateHttpUrl(raw: string | undefined): string | null {
  const cleaned = sanitizeEnvValue(raw);
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

app.get('/api/health', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    service: 'ayyagroup-kantor-3d',
    checkedAt: new Date().toISOString(),
  });
});

app.get('/api/vps-status', async (req, res) => {
  const externalVpsUrl = validateHttpUrl(process.env.VPS_URL);
  const envAppUrl = validateHttpUrl(process.env.APP_URL);
  const reqProto = req.protocol === 'https' ? 'https' : 'http';
  const reqHost = typeof req.headers.host === 'string' ? req.headers.host : `localhost:${PORT}`;
  const fallbackOrigin = validateHttpUrl(`${reqProto}://${reqHost}`) ?? `http://localhost:${PORT}`;

  const displayUrl = externalVpsUrl ?? envAppUrl ?? fallbackOrigin;
  const source: 'vps_url' | 'app_url' | 'local_host' = externalVpsUrl
    ? 'vps_url'
    : envAppUrl
      ? 'app_url'
      : 'local_host';

  // Probe VPS_URL directly when configured; otherwise probe this running server's /api/health
  // so cloud preview auth redirects never trigger false DOWN alarms.
  const probeUrl = externalVpsUrl ? externalVpsUrl : `http://127.0.0.1:${PORT}/api/health`;

  const startedAt = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  res.setHeader('Cache-Control', 'no-store');

  try {
    const probeRes = await fetch(probeUrl, {
      method: 'GET',
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        Accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
      },
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const isUp = probeRes.ok || (probeRes.status >= 200 && probeRes.status < 400);

    res.json({
      ok: isUp,
      status: isUp ? 'up' : 'down',
      url: displayUrl,
      source,
      httpStatus: probeRes.status,
      latencyMs,
      checkedAt: new Date().toISOString(),
      message: isUp
        ? externalVpsUrl
          ? `Server VPS aktif dan merespons normal (HTTP ${probeRes.status}, ${latencyMs} ms).`
          : `Server live aktif dan merespons normal (HTTP ${probeRes.status}, ${latencyMs} ms).`
        : `Server mengembalikan status HTTP ${probeRes.status}. Periksa kembali layanan VPS.`,
    });
  } catch (err) {
    const latencyMs = Math.max(1, Date.now() - startedAt);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.json({
      ok: false,
      status: 'down',
      url: displayUrl,
      source,
      latencyMs,
      checkedAt: new Date().toISOString(),
      message: isAbort
        ? `Server tidak merespons melewati batas waktu (${Math.round(FETCH_TIMEOUT_MS / 1000)} detik).`
        : 'Tidak dapat terhubung ke server tujuan. Pastikan layanan server sedang berjalan.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

registerMarketingRoutes(app);
registerCrmRoutes(app);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ayyagroup server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
