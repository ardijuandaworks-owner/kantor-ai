import { GoogleGenAI } from '@google/genai';
import express, { type Express, type Request, type Response } from 'express';
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type {
  MarkasAccountInfo,
  MarketingApiKeyStatus,
  MarketingQueueItem,
  MarketingQueueStatus,
} from '../src/types/marketing.ts';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MEDIA_DIR = path.resolve(ROOT_DIR, 'uploads', 'marketing');

const MARKAS_BASE_URL = 'https://api.markasai.id';
const MARKAS_TOPUP_URL = 'https://markasai.id/akun/kredit/topup?app=markas-api';
const SAFE_FILENAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,96}$/;
const ALLOWED_IMAGE_EXT = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);
const ALLOWED_VIDEO_EXT = new Map<string, string>([
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
  ['video/quicktime', '.mov'],
  ['application/octet-stream', '.mp4'],
]);
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_VIDEO_BYTES = 60 * 1024 * 1024;

// Strict server-side in-memory key store (never written to plaintext files or echoed back to browser)
const runtimeKeys: {
  geminiKey: string | null;
  markasKey: string | null;
} = {
  geminiKey: null,
  markasKey: null,
};

// In-memory marketing approval queue & Telegram offset tracker
const marketingQueue: MarketingQueueItem[] = [];
let telegramUpdateOffset = 0;

function ensureMediaDir(): void {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}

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

function getEffectiveGeminiKey(): { key: string; source: 'session' | 'env' | 'none' } {
  if (runtimeKeys.geminiKey) {
    return { key: runtimeKeys.geminiKey, source: 'session' };
  }
  const envKey = sanitizeEnvValue(process.env.GEMINI_API_KEY);
  if (envKey && envKey !== 'MY_GEMINI_API_KEY') {
    return { key: envKey, source: 'env' };
  }
  return { key: '', source: 'none' };
}

function getEffectiveMarkasKey(): { key: string; source: 'session' | 'env' | 'none' } {
  if (runtimeKeys.markasKey) {
    return { key: runtimeKeys.markasKey, source: 'session' };
  }
  const envKey = sanitizeEnvValue(process.env.MARKAS_API_KEY);
  if (envKey) {
    return { key: envKey, source: 'env' };
  }
  return { key: '', source: 'none' };
}

function getMarkasKeyPrefix(key: string): string | null {
  if (!key) return null;
  return key.length > 14 ? `${key.slice(0, 14)}…` : `${key.slice(0, 6)}…`;
}

function resolveSafeMediaPath(filename: string): string | null {
  const cleaned = filename.trim();
  if (!SAFE_FILENAME_RE.test(cleaned) || cleaned.includes('..')) {
    return null;
  }
  ensureMediaDir();
  const resolved = path.resolve(MEDIA_DIR, cleaned);
  if (!resolved.startsWith(MEDIA_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function inferMimeFromExt(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.webm') return 'video/webm';
  if (ext === '.mov') return 'video/quicktime';
  return 'application/octet-stream';
}

function parseDataUrlImage(input: string): { mime: string; buffer: Buffer } | null {
  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    input.trim(),
  );
  if (!match) return null;
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (!buffer.length || buffer.length > MAX_IMAGE_BYTES) return null;
  return { mime, buffer };
}

function saveImageBuffer(buffer: Buffer, mime: string, prefix = 'img'): {
  filename: string;
  url: string;
} {
  ensureMediaDir();
  const ext = ALLOWED_IMAGE_EXT.get(mime) ?? '.png';
  const id = crypto.randomBytes(6).toString('hex');
  const filename = `${prefix}-${Date.now()}-${id}${ext}`;
  const fullPath = path.resolve(MEDIA_DIR, filename);
  if (!fullPath.startsWith(MEDIA_DIR + path.sep)) {
    throw new Error('Lokasi file tidak valid.');
  }
  fs.writeFileSync(fullPath, buffer);
  return { filename, url: `/api/marketing/media/${filename}` };
}

function buildApiKeyStatus(): MarketingApiKeyStatus {
  const gemini = getEffectiveGeminiKey();
  const markas = getEffectiveMarkasKey();
  const tgToken = normalizeBotToken(process.env.TELEGRAM_BOT_TOKEN);
  const tgChat = sanitizeEnvValue(process.env.TELEGRAM_CHAT_ID);
  return {
    geminiConfigured: Boolean(gemini.key),
    geminiSource: gemini.source,
    markasConfigured: Boolean(markas.key),
    markasSource: markas.source,
    markasPrefix: getMarkasKeyPrefix(markas.key),
    telegramConfigured: Boolean(tgToken && tgChat),
  };
}

function safeErrorMessage(err: unknown, secrets: string[] = []): string {
  let msg = err instanceof Error ? err.message : 'Terjadi kesalahan tidak dikenal.';
  for (const s of secrets) {
    if (s && s.length >= 6 && msg.includes(s)) {
      msg = msg.replaceAll(s, '[REDACTED]');
    }
  }
  return msg.slice(0, 260);
}

function enforceTwoParagraphs(text: string): string {
  const parts = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 2) return parts.join('\n\n');
  return [parts[0], parts.slice(1).join(' ')].join('\n\n');
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildChromeIgScript(baseOrigin: string): string {
  return `/**
 * Script Upload Instagram GRATIS via Chrome Laptop (Tanpa Meta Graph API / Facebook Page)
 * -----------------------------------------------------------------------------------------
 * Cara pakai (sekali siapkan, lalu tinggal jalankan kapan pun ada konten ACC dari Telegram):
 *
 * 1) Install Playwright di laptop Anda (folder bebas):
 *    npm init -y && npm install playwright
 *
 * 2) Pastikan Chrome sudah terpasang di laptop, lalu jalankan:
 *    node upload_ig_chrome.mjs
 *
 * 3) Pertama kali jalan, Chrome asli laptop akan terbuka. Silakan login Instagram manual
 *    satu kali (sesi tersimpan aman di folder ./profil-chrome-ig).
 *
 * 4) Script akan menarik antrean konten berstatus "Disetujui (ACC)" dari Kantor AI 3D Anda,
 *    mengunduh foto/video ke folder sementara laptop, lalu menyiapkan postingan di Instagram Web.
 *
 * Catatan keamanan: Script ini berjalan 100% di komputer Anda sendiri, tanpa Meta API,
 * tanpa Facebook Page, tanpa Cloudinary/R2.
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DASHBOARD_URL = ${JSON.stringify(baseOrigin)};
const PROFILE_DIR = path.resolve(process.cwd(), 'profil-chrome-ig');
const DOWNLOAD_DIR = path.resolve(process.cwd(), 'unduhan-ig-acc');

if (!fs.existsSync(DOWNLOAD_DIR)) fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

async function fetchJson(url, options) {
  const res = await fetch(url, options);
  if (!res.ok) throw new Error(\`HTTP \${res.status} saat mengakses \${url}\`);
  return res.json();
}

async function downloadMedia(mediaUrl, filename) {
  const fullUrl = mediaUrl.startsWith('http') ? mediaUrl : \`\${DASHBOARD_URL}\${mediaUrl}\`;
  const res = await fetch(fullUrl);
  if (!res.ok) throw new Error(\`Gagal mengunduh media \${fullUrl} (HTTP \${res.status})\`);
  const buf = Buffer.from(await res.arrayBuffer());
  const outPath = path.join(DOWNLOAD_DIR, filename || \`media-\${Date.now()}.mp4\`);
  fs.writeFileSync(outPath, buf);
  return outPath;
}

async function run() {
  console.log('Mengambil antrean konten ACC dari:', DASHBOARD_URL);
  const queueData = await fetchJson(\`\${DASHBOARD_URL}/api/marketing/ig-queue\`);
  const items = queueData.items || [];

  if (items.length === 0) {
    console.log('Belum ada konten berstatus ACC yang menunggu tayang ke Instagram.');
    return;
  }

  console.log(\`Ditemukan \${items.length} konten siap tayang.\`);

  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    channel: 'chrome',
    headless: false,
    viewport: { width: 1280, height: 840 },
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto('https://www.instagram.com/', { waitUntil: 'domcontentloaded' });

  console.log('Jika belum login Instagram, silakan login manual di jendela Chrome yang terbuka...');
  await page.waitForSelector('svg[aria-label="New post"], svg[aria-label="Postingan baru"], a[href="/create/style/"]', {
    timeout: 180000,
  });

  for (const item of items) {
    console.log('\\nMemproses:', item.ideaTitle, \`(\${item.mediaType})\`);
    const localFile = await downloadMedia(item.mediaUrl, item.filename);
    const fullCaption = [item.caption, item.hashtags].filter(Boolean).join('\\n\\n');

    // Klik tombol Buat / New post di sidebar Instagram Web
    const createBtn = page.locator('svg[aria-label="New post"], svg[aria-label="Postingan baru"]').first();
    await createBtn.click();
    await page.waitForTimeout(1200);

    // Unggah file langsung ke input[type="file"]
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles(localFile);
    await page.waitForTimeout(2500);

    // Lewati tombol Next / Selanjutnya (2 tahap)
    for (let step = 0; step < 2; step += 1) {
      const nextBtn = page.getByRole('button', { name: /^(Next|Selanjutnya)$/i }).first();
      if (await nextBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await nextBtn.click();
        await page.waitForTimeout(1800);
      }
    }

    // Isi caption (maks. 2 paragraf + hashtag)
    const captionBox = page.locator('div[aria-label*="caption" i], div[aria-label*="keterangan" i], div[contenteditable="true"]').first();
    if (await captionBox.isVisible({ timeout: 5000 }).catch(() => false)) {
      await captionBox.click();
      await captionBox.fill(fullCaption);
      await page.waitForTimeout(800);
    }

    console.log('Caption & media sudah terisi. Klik tombol Share / Bagikan untuk tayang (atau aktifkan auto-share di bawah).');
    // Hapus komentar baris di bawah bila ingin klik Share otomatis tanpa jeda:
    // await page.getByRole('button', { name: /^(Share|Bagikan)$/i }).first().click();

    console.log('Menunggu konfirmasi selesai 15 detik sebelum menandai Sudah Tayang...');
    await page.waitForTimeout(15000);

    await fetchJson(\`\${DASHBOARD_URL}/api/marketing/queue/\${encodeURIComponent(item.id)}/status\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'posted' }),
    });
    console.log('Status diperbarui menjadi Sudah Tayang di dashboard.');
  }

  console.log('\\nSelesai! Anda dapat menutup jendela Chrome.');
}

run().catch((err) => {
  console.error('Terjadi kendala:', err.message);
  process.exit(1);
});
`;
}

export function registerMarketingRoutes(app: Express): void {
  ensureMediaDir();

  // Larger JSON body limit exclusively for marketing base64 image uploads / API calls
  const marketingJson = express.json({ limit: '25mb' });

  // Raw binary video upload endpoint (supports MP4 / WebM / MOV up to 60MB without extra deps)
  app.post(
    '/api/marketing/upload-video',
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: '60mb',
    }),
    (req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-store');
      const body = req.body as Buffer | undefined;
      if (!body || !Buffer.isBuffer(body) || body.length < 16) {
        res.status(400).json({ ok: false, error: 'File video kosong atau format tidak didukung.' });
        return;
      }
      if (body.length > MAX_VIDEO_BYTES) {
        res.status(413).json({ ok: false, error: 'Ukuran video maksimal 60 MB.' });
        return;
      }

      const contentType = String(req.headers['content-type'] || 'video/mp4').split(';')[0].trim().toLowerCase();
      const rawClip = Number(req.query.clip === '2' ? 2 : 1);
      const ext = ALLOWED_VIDEO_EXT.get(contentType) ?? '.mp4';
      const id = crypto.randomBytes(5).toString('hex');
      const filename = `clip${rawClip}-${Date.now()}-${id}${ext}`;
      const fullPath = resolveSafeMediaPath(filename);

      if (!fullPath) {
        res.status(400).json({ ok: false, error: 'Nama file video tidak valid.' });
        return;
      }

      ensureMediaDir();
      fs.writeFileSync(fullPath, body);
      res.json({
        ok: true,
        filename,
        url: `/api/marketing/media/${filename}`,
        sizeBytes: body.length,
        clipNumber: rawClip,
      });
    },
  );

  // Serve strictly confined uploaded/generated marketing media
  app.get('/api/marketing/media/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const fullPath = resolveSafeMediaPath(filename);
    if (!fullPath || !fs.existsSync(fullPath)) {
      res.status(404).json({ ok: false, error: 'File media tidak ditemukan.' });
      return;
    }

    const mime = inferMimeFromExt(filename);
    const stat = fs.statSync(fullPath);
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // Support HTTP Range requests for smooth HTML5 video seeking
    const range = req.headers.range;
    if (range && mime.startsWith('video/')) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
        if (start >= 0 && end >= start && end < stat.size) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
          res.setHeader('Accept-Ranges', 'bytes');
          res.setHeader('Content-Length', String(end - start + 1));
          fs.createReadStream(fullPath, { start, end }).pipe(res);
          return;
        }
      }
    }

    res.setHeader('Content-Length', String(stat.size));
    res.setHeader('Accept-Ranges', 'bytes');
    fs.createReadStream(fullPath).pipe(res);
  });

  // === API KEY SETTINGS (Server-side memory only, never echoes plaintext) ===
  app.get('/api/marketing/keys', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildApiKeyStatus());
  });

  app.post('/api/marketing/keys', marketingJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = (req.body ?? {}) as {
      geminiApiKey?: string;
      markasApiKey?: string;
      clearGemini?: boolean;
      clearMarkas?: boolean;
    };

    if (body.clearGemini) {
      runtimeKeys.geminiKey = null;
    } else if (typeof body.geminiApiKey === 'string' && body.geminiApiKey.trim()) {
      const cleaned = sanitizeEnvValue(body.geminiApiKey);
      if (cleaned.length < 10 || cleaned.length > 200) {
        res.status(400).json({ ok: false, error: 'Format kunci Google Gemini tidak valid.' });
        return;
      }
      runtimeKeys.geminiKey = cleaned;
    }

    if (body.clearMarkas) {
      runtimeKeys.markasKey = null;
    } else if (typeof body.markasApiKey === 'string' && body.markasApiKey.trim()) {
      const cleaned = sanitizeEnvValue(body.markasApiKey);
      if (!cleaned.startsWith('mk_api_') || cleaned.length < 16 || cleaned.length > 200) {
        res.status(400).json({
          ok: false,
          error: 'Kunci MarkasAI harus diawali "mk_api_". Periksa kembali dari dashboard MarkasAI.',
        });
        return;
      }
      runtimeKeys.markasKey = cleaned;
    }

    res.json({
      ok: true,
      message: 'Pengaturan kunci API berhasil disimpan di memori server.',
      status: buildApiKeyStatus(),
    });
  });

  // === MANUAL IMAGE UPLOAD (Stored locally, NO R2/Cloudinary) ===
  app.post('/api/marketing/upload-image', marketingJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const slot = Number(req.body?.slot || 1);
    const parsed = parseDataUrlImage(dataUrl);
    if (!parsed) {
      res.status(400).json({
        ok: false,
        error: 'Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP maksimal 12 MB.',
      });
      return;
    }

    const saved = saveImageBuffer(parsed.buffer, parsed.mime, `foto${slot}`);
    res.json({
      ok: true,
      slot,
      filename: saved.filename,
      url: saved.url,
      sizeBytes: parsed.buffer.length,
    });
  });

  // === GEMINI TEXT / IDEAS / CAPTION (Server-side @google/genai, gemini-helium) ===
  app.post('/api/marketing/gemini/generate-caption', marketingJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const gemini = getEffectiveGeminiKey();
    if (!gemini.key) {
      res.status(400).json({
        ok: false,
        error:
          'Kunci Google Gemini belum diisi. Klik tombol "Pengaturan Kunci (API)" di kanan atas untuk memasukkan kunci.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      product?: {
        brandName?: string;
        productName?: string;
        packaging?: string;
        priceRupiah?: number;
        mainBenefit?: string;
        usp?: string;
        ctaLink?: string;
        toneRules?: string[];
      };
      ideaTitle?: string;
      painPointRef?: string;
    };

    const product = body.product ?? {};
    const rules = (product.toneRules ?? []).map((r, i) => `${i + 1}. ${r}`).join('\n');

    try {
      const ai = createGeminiClient(gemini.key);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Kamu adalah penulis konten Instagram UMKM Indonesia yang hangat, jujur (anti-brosur), dan ringkas. WAJIB patuhi 3 aturan tetap: (1) caption maksimal 2 paragraf pendek yang nyaman dibaca di layar HP (pisahkan paragraf dengan satu baris kosong), (2) alur 1 keluhan nyata -> solusi -> hasil, (3) jaga citra baik tim. Kembalikan JSON sesuai skema.',
        input: [
          `Brand: ${product.brandName || 'Dapur Sambal Nusantara'}`,
          `Produk: ${product.productName || 'Sambal Cumi Asin'} (${product.packaging || 'Botol Kaca 200gr'})`,
          `Harga: Rp ${(product.priceRupiah || 38000).toLocaleString('id-ID')}`,
          `Manfaat Utama: ${product.mainBenefit || ''}`,
          `Keunggulan: ${product.usp || ''}`,
          `CTA: ${product.ctaLink || ''}`,
          `Ide Konten: ${body.ideaTitle || ''}`,
          `Keluhan Pembeli yang Dijawab: ${body.painPointRef || ''}`,
          `Aturan Gaya Bahasa Terkunci:\n${rules || 'Bahasa santai, jujur, maks. 2 paragraf pendek.'}`,
        ].join('\n'),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              hook: { type: 'string', description: 'Kalimat pembuka 1 baris menarik.' },
              caption: { type: 'string', description: 'Caption maksimal 2 paragraf pendek, pisah \\n\\n.' },
              hashtags: { type: 'string', description: '4-6 hashtag relevan dalam satu baris.' },
            },
            required: ['hook', 'caption', 'hashtags'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as { hook?: string; caption?: string; hashtags?: string };
      res.json({
        ok: true,
        hook: String(parsed.hook || '').trim(),
        caption: enforceTwoParagraphs(String(parsed.caption || '')),
        hashtags: String(parsed.hashtags || '').trim(),
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal membuat caption dengan Gemini: ${safeErrorMessage(err, [gemini.key])}`,
      });
    }
  });

  app.post('/api/marketing/gemini/generate-ideas', marketingJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const gemini = getEffectiveGeminiKey();
    if (!gemini.key) {
      res.status(400).json({
        ok: false,
        error:
          'Kunci Google Gemini belum diisi. Klik tombol "Pengaturan Kunci (API)" di kanan atas untuk memasukkan kunci.',
      });
      return;
    }

    const product = (req.body?.product ?? {}) as {
      brandName?: string;
      productName?: string;
      packaging?: string;
      priceRupiah?: number;
      targetAudience?: string;
      mainBenefit?: string;
      usp?: string;
      toneRules?: string[];
    };

    try {
      const ai = createGeminiClient(gemini.key);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'Kamu adalah Direktur Kreatif AI untuk UMKM Indonesia. Susun JSON lengkap berisi tepat 5 keluhan pembeli nyata, tepat 15 ide konten Instagram dengan kalimat pembuka jujur (anti-brosur), tepat 3 ide foto seragam, dan TEPAT 2 adegan video x 10 detik yang wajar (bukan 4 atau 5 klip!). WAJIB patuhi 3 aturan tetap: (1) caption maks. 2 paragraf pendek enak dibaca di HP, (2) alur 1 keluhan nyata -> solusi -> hasil, (3) jaga citra baik tim & DILARANG memakai kata "DM" atau "komen" pada naskah suara video (spokenHint).',
        input: [
          `Brand: ${product.brandName || 'Dapur Sambal Nusantara'}`,
          `Produk: ${product.productName || 'Sambal Cumi Asin'}`,
          `Kemasan: ${product.packaging || 'Botol Kaca 200gr'}`,
          `Harga: Rp ${(product.priceRupiah || 38000).toLocaleString('id-ID')}`,
          `Target Pembeli: ${product.targetAudience || ''}`,
          `Manfaat Utama: ${product.mainBenefit || ''}`,
          `USP: ${product.usp || ''}`,
          `Aturan Gaya Bahasa: ${(product.toneRules ?? []).join(' | ')}`,
        ].join('\n'),
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              painPoints: { type: 'array', items: { type: 'string' } },
              ideas: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    angle: { type: 'string' },
                    hook: { type: 'string' },
                    painPointRef: { type: 'string' },
                    caption: { type: 'string' },
                    hashtags: { type: 'string' },
                  },
                  required: ['title', 'angle', 'hook', 'painPointRef', 'caption', 'hashtags'],
                },
              },
              photoIdeas: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    angle: { type: 'string' },
                    props: { type: 'string' },
                    lighting: { type: 'string' },
                    prompt: { type: 'string' },
                  },
                  required: ['title', 'angle', 'props', 'lighting', 'prompt'],
                },
              },
              videoClips: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    clipNumber: { type: 'integer' },
                    title: { type: 'string' },
                    action: { type: 'string' },
                    camera: { type: 'string' },
                    spokenHint: { type: 'string' },
                    prompt: { type: 'string' },
                  },
                  required: ['clipNumber', 'title', 'action', 'camera', 'spokenHint', 'prompt'],
                },
              },
            },
            required: ['painPoints', 'ideas', 'photoIdeas', 'videoClips'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw) as {
        painPoints?: string[];
        ideas?: Array<{
          title: string;
          angle: string;
          hook: string;
          painPointRef: string;
          caption: string;
          hashtags: string;
        }>;
        photoIdeas?: Array<{
          title: string;
          angle: string;
          props: string;
          lighting: string;
          prompt: string;
        }>;
        videoClips?: Array<{
          clipNumber: number;
          title: string;
          action: string;
          camera: string;
          spokenHint: string;
          prompt: string;
        }>;
      };

      const normalizedIdeas = (parsed.ideas ?? []).slice(0, 15).map((item, idx) => ({
        id: `idea-ai-${Date.now()}-${idx + 1}`,
        title: String(item.title || `Ide ${idx + 1}`),
        angle: String(item.angle || 'Edukasi'),
        hook: String(item.hook || ''),
        painPointRef: String(item.painPointRef || ''),
        caption: enforceTwoParagraphs(String(item.caption || '')),
        hashtags: String(item.hashtags || ''),
      }));

      const normalizedPhotos = (parsed.photoIdeas ?? []).slice(0, 3).map((item, idx) => ({
        id: `photo-ai-${Date.now()}-${idx + 1}`,
        title: String(item.title || `Ide Foto ${idx + 1}`),
        angle: String(item.angle || ''),
        props: String(item.props || ''),
        lighting: String(item.lighting || ''),
        prompt: String(item.prompt || ''),
      }));

      const rawClips = (parsed.videoClips ?? []).slice(0, 2);
      const normalizedClips = rawClips.map((item, idx) => ({
        clipNumber: (idx === 0 ? 1 : 2) as 1 | 2,
        timeRange: idx === 0 ? '00–10 detik' : '10–20 detik',
        title: String(item.title || `Klip ${idx + 1}`),
        action: String(item.action || ''),
        camera: String(item.camera || ''),
        spokenHint: String(item.spokenHint || ''),
        prompt: String(item.prompt || ''),
      }));

      res.json({
        ok: true,
        painPoints: (parsed.painPoints ?? []).slice(0, 5),
        ideas: normalizedIdeas,
        photoIdeas: normalizedPhotos,
        videoClips: normalizedClips,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal menyusun ide dengan Gemini: ${safeErrorMessage(err, [gemini.key])}`,
      });
    }
  });

  // === MARKASAI OFFICIAL API GATEWAY (https://api.markasai.id) ===
  app.get('/api/marketing/markas/me', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const markas = getEffectiveMarkasKey();
    if (!markas.key) {
      res.status(400).json({
        ok: false,
        credits: { balance: 0 },
        topupUrl: MARKAS_TOPUP_URL,
        checkedAt: new Date().toISOString(),
        error:
          'Kunci MarkasAI (mk_api_...) belum diisi. Klik "Pengaturan Kunci (API)" di kanan atas.',
      } satisfies MarkasAccountInfo);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const apiRes = await fetch(`${MARKAS_BASE_URL}/v1/me`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${markas.key}` },
      });
      const json = (await apiRes.json().catch(() => null)) as {
        customer?: { email?: string; name?: string };
        apiKey?: { prefix?: string };
        credits?: { balance?: number; units?: number };
        pricing?: {
          rates?: {
            text_to_image?: { credits?: number };
            image_to_image?: { credits?: number };
            text_to_video?: { credits?: number };
          };
        };
        topupUrl?: string;
        error?: string | { message?: string };
        message?: string;
      } | null;

      if (!apiRes.ok) {
        const errText =
          typeof json?.error === 'string'
            ? json.error
            : json?.error?.message || json?.message || `HTTP ${apiRes.status}`;
        res.status(apiRes.status === 401 ? 401 : 502).json({
          ok: false,
          credits: { balance: 0 },
          topupUrl: MARKAS_TOPUP_URL,
          checkedAt: new Date().toISOString(),
          error: `MarkasAI menolak cek saldo (${errText}). Pastikan kunci mk_api_... benar.`,
        } satisfies MarkasAccountInfo);
        return;
      }

      const payload: MarkasAccountInfo = {
        ok: true,
        customer: json?.customer,
        apiKeyPrefix: json?.apiKey?.prefix ?? getMarkasKeyPrefix(markas.key) ?? undefined,
        credits: {
          balance: Number(json?.credits?.balance ?? 0),
          units: json?.credits?.units,
        },
        pricing: {
          t2i: Number(json?.pricing?.rates?.text_to_image?.credits ?? 0.1),
          i2i: Number(json?.pricing?.rates?.image_to_image?.credits ?? 0.2),
          video: Number(json?.pricing?.rates?.text_to_video?.credits ?? 0.5),
        },
        topupUrl: json?.topupUrl || MARKAS_TOPUP_URL,
        checkedAt: new Date().toISOString(),
      };
      res.json(payload);
    } catch (err) {
      res.status(502).json({
        ok: false,
        credits: { balance: 0 },
        topupUrl: MARKAS_TOPUP_URL,
        checkedAt: new Date().toISOString(),
        error: `Gagal menghubungi MarkasAI: ${safeErrorMessage(err, [markas.key])}`,
      } satisfies MarkasAccountInfo);
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/marketing/markas/image', marketingJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const markas = getEffectiveMarkasKey();
    if (!markas.key) {
      res.status(400).json({
        ok: false,
        error:
          'Kunci MarkasAI (mk_api_...) belum diisi. Gunakan tombol "Pengaturan Kunci (API)" atau pakai "Unggah Manual".',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const aspectRatio =
      req.body?.aspectRatio === '9:16' || req.body?.aspectRatio === '1:1'
        ? req.body.aspectRatio
        : '16:9';
    const inputImage =
      typeof req.body?.inputImage === 'string' && req.body.inputImage.startsWith('data:image/')
        ? req.body.inputImage
        : undefined;
    const slot = Number(req.body?.slot || 1);

    if (prompt.length < 3 || prompt.length > 3900) {
      res.status(400).json({ ok: false, error: 'Prompt gambar harus 3–3900 karakter.' });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 180000);
    try {
      const apiRes = await fetch(`${MARKAS_BASE_URL}/v1/images/generate`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${markas.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt,
          aspectRatio,
          resolution: '1K',
          responseFormat: 'json',
          ...(inputImage ? { inputImage } : {}),
        }),
      });

      const data = (await apiRes.json().catch(() => null)) as {
        id?: string;
        creditsUsed?: number;
        creditsRemaining?: number;
        image?: { mimeType?: string; base64?: string };
        error?: string | { message?: string };
        message?: string;
      } | null;

      if (!apiRes.ok || !data?.image?.base64) {
        const errText =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.message || data?.message || `HTTP ${apiRes.status}`;
        res.status(apiRes.status === 402 ? 402 : 502).json({
          ok: false,
          error:
            apiRes.status === 402
              ? 'Saldo kredit MarkasAI tidak mencukupi (auto-refund aman). Silakan top-up atau gunakan tombol Unggah Manual.'
              : `Gagal membuat gambar via MarkasAI: ${errText}`,
        });
        return;
      }

      const mime = data.image.mimeType || 'image/png';
      const buffer = Buffer.from(data.image.base64, 'base64');
      const saved = saveImageBuffer(buffer, mime, `markas-foto${slot}`);
      res.json({
        ok: true,
        id: data.id,
        slot,
        filename: saved.filename,
        url: saved.url,
        creditsUsed: data.creditsUsed,
        creditsRemaining: data.creditsRemaining,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal menghubungi MarkasAI Image API: ${safeErrorMessage(err, [markas.key])}`,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/marketing/markas/video', marketingJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const markas = getEffectiveMarkasKey();
    if (!markas.key) {
      res.status(400).json({
        ok: false,
        error:
          'Kunci MarkasAI (mk_api_...) belum diisi. Klik "Pengaturan Kunci (API)" atau pakai "Unggah Video Manual".',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const aspectRatio = req.body?.aspectRatio === '16:9' ? '16:9' : '9:16';
    const clipNumber = req.body?.clipNumber === 2 ? 2 : 1;
    const inputImage =
      typeof req.body?.inputImage === 'string' && req.body.inputImage.startsWith('data:image/')
        ? req.body.inputImage
        : undefined;
    const inputImages = Array.isArray(req.body?.inputImages)
      ? (req.body.inputImages as unknown[])
          .filter((item): item is string => typeof item === 'string' && item.startsWith('data:image/'))
          .slice(0, 3)
      : [];

    if (prompt.length < 3 || prompt.length > 3900) {
      res.status(400).json({ ok: false, error: 'Prompt video harus 3–3900 karakter.' });
      return;
    }

    const payload: Record<string, unknown> = {
      prompt,
      aspectRatio,
      durationS: 10, // Wajib 10 detik per klip (2 x 10 dtk = 20 dtk)
    };
    if (inputImages.length > 0) {
      payload.mode = 'ingredients';
      payload.inputImages = inputImages;
    } else if (inputImage) {
      payload.mode = 'i2v';
      payload.inputImage = inputImage;
    } else {
      payload.mode = 't2v';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
      const apiRes = await fetch(`${MARKAS_BASE_URL}/v1/videos/generate`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${markas.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await apiRes.json().catch(() => null)) as {
        id?: string;
        status?: string;
        queuePosition?: number;
        durationS?: number;
        creditsUsed?: number;
        creditsRemaining?: number;
        error?: string | { message?: string };
        message?: string;
      } | null;

      if (!apiRes.ok || !data?.id) {
        const errText =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.message || data?.message || `HTTP ${apiRes.status}`;
        res.status(apiRes.status === 402 ? 402 : 502).json({
          ok: false,
          error:
            apiRes.status === 402
              ? 'Saldo kredit MarkasAI tidak mencukupi (butuh 0,5 kredit/klip). Silakan top-up atau unggah video manual.'
              : `Gagal memulai video MarkasAI: ${errText}`,
        });
        return;
      }

      res.status(202).json({
        ok: true,
        jobId: data.id,
        clipNumber,
        status: data.status || 'queued',
        queuePosition: data.queuePosition ?? null,
        durationS: data.durationS ?? 10,
        creditsUsed: data.creditsUsed ?? 0.5,
        creditsRemaining: data.creditsRemaining,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal menghubungi MarkasAI Video API: ${safeErrorMessage(err, [markas.key])}`,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.get('/api/marketing/markas/video/:id', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const markas = getEffectiveMarkasKey();
    if (!markas.key) {
      res.status(400).json({ ok: false, error: 'Kunci MarkasAI belum diisi.' });
      return;
    }

    const jobId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(jobId)) {
      res.status(400).json({ ok: false, error: 'ID job video tidak valid.' });
      return;
    }
    const clipNumber = req.query.clip === '2' ? 2 : 1;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const apiRes = await fetch(`${MARKAS_BASE_URL}/v1/videos/${encodeURIComponent(jobId)}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${markas.key}` },
      });

      const data = (await apiRes.json().catch(() => null)) as {
        id?: string;
        status?: string;
        queuePosition?: number;
        downloadUrl?: string | null;
        refunded?: boolean;
        creditsRemaining?: number;
        error?: string | null;
      } | null;

      if (!apiRes.ok || !data) {
        res.status(502).json({ ok: false, error: `Gagal cek status video (HTTP ${apiRes.status}).` });
        return;
      }

      if (data.status === 'succeeded') {
        ensureMediaDir();
        const filename = `markas-clip${clipNumber}-${jobId}.mp4`;
        const fullPath = resolveSafeMediaPath(filename);
        if (fullPath && !fs.existsSync(fullPath)) {
          // Download MP4 from official MarkasAI gateway using Bearer auth
          const dlRes = await fetch(`${MARKAS_BASE_URL}/v1/videos/${encodeURIComponent(jobId)}/download`, {
            headers: { Authorization: `Bearer ${markas.key}` },
          });
          if (!dlRes.ok) {
            res.status(502).json({
              ok: false,
              status: 'failed',
              error: `Video selesai namun gagal diunduh dari MarkasAI (HTTP ${dlRes.status}).`,
            });
            return;
          }
          const mp4Buf = Buffer.from(await dlRes.arrayBuffer());
          fs.writeFileSync(fullPath, mp4Buf);
        }

        res.json({
          ok: true,
          jobId,
          status: 'succeeded',
          clipNumber,
          filename,
          localUrl: `/api/marketing/media/${filename}`,
          creditsRemaining: data.creditsRemaining,
        });
        return;
      }

      res.json({
        ok: true,
        jobId,
        status: data.status || 'queued',
        queuePosition: data.queuePosition ?? null,
        refunded: Boolean(data.refunded),
        error: data.error || null,
        creditsRemaining: data.creditsRemaining,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal memeriksa status video MarkasAI: ${safeErrorMessage(err, [markas.key])}`,
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/marketing/markas/video/:id/cancel', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const markas = getEffectiveMarkasKey();
    if (!markas.key) {
      res.status(400).json({ ok: false, error: 'Kunci MarkasAI belum diisi.' });
      return;
    }
    const jobId = String(req.params.id || '').trim();
    if (!/^[a-zA-Z0-9_-]{4,80}$/.test(jobId)) {
      res.status(400).json({ ok: false, error: 'ID job video tidak valid.' });
      return;
    }

    try {
      const apiRes = await fetch(`${MARKAS_BASE_URL}/v1/videos/${encodeURIComponent(jobId)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${markas.key}` },
      });
      const data = (await apiRes.json().catch(() => null)) as Record<string, unknown> | null;
      if (!apiRes.ok) {
        res.status(502).json({ ok: false, error: `Gagal membatalkan job video (HTTP ${apiRes.status}).` });
        return;
      }
      res.json({ ok: true, ...data });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal menghubungi MarkasAI: ${safeErrorMessage(err, [markas.key])}`,
      });
    }
  });

  // === MERGE 2 x 10 DETIK MENJADI 1 VIDEO 20 DETIK (REAL FFmpeg, NO SHELL) ===
  app.post('/api/marketing/merge-video', marketingJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const clip1Filename = typeof req.body?.clip1Filename === 'string' ? req.body.clip1Filename : '';
    const clip2Filename = typeof req.body?.clip2Filename === 'string' ? req.body.clip2Filename : '';
    const aspectRatio = req.body?.aspectRatio === '16:9' ? '16:9' : '9:16';

    const path1 = resolveSafeMediaPath(clip1Filename);
    const path2 = resolveSafeMediaPath(clip2Filename);

    if (!path1 || !fs.existsSync(path1) || !path2 || !fs.existsSync(path2)) {
      res.status(400).json({
        ok: false,
        error: 'Pastikan Klip 1 (10 detik) dan Klip 2 (10 detik) sudah tersedia sebelum digabung.',
      });
      return;
    }

    const outFilename = `video-20dtk-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.mp4`;
    const outPath = resolveSafeMediaPath(outFilename);
    if (!outPath) {
      res.status(500).json({ ok: false, error: 'Gagal menyiapkan nama file hasil gabungan.' });
      return;
    }

    const targetW = aspectRatio === '16:9' ? 1280 : 720;
    const targetH = aspectRatio === '16:9' ? 720 : 1280;

    // Normalize both clips cleanly (scale+pad + 30fps + trim max 10s each -> crisp 20s MP4).
    // Video-only concat filter works reliably even when uploaded clips have no audio track.
    const filterComplex = [
      `[0:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,trim=duration=10,setpts=PTS-STARTPTS[v0]`,
      `[1:v]scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease,pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,trim=duration=10,setpts=PTS-STARTPTS[v1]`,
      `[v0][v1]concat=n=2:v=1:a=0[outv]`,
    ].join(';');

    try {
      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i',
          path1,
          '-i',
          path2,
          '-filter_complex',
          filterComplex,
          '-map',
          '[outv]',
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '23',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          outPath,
        ],
        { timeout: 120000 },
      );

      const stat = fs.statSync(outPath);
      res.json({
        ok: true,
        filename: outFilename,
        url: `/api/marketing/media/${outFilename}`,
        durationSec: 20,
        sizeBytes: stat.size,
        aspectRatio,
        mergedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: `Gagal menggabungkan video 20 detik: ${safeErrorMessage(err)}`,
      });
    }
  });

  // === TELEGRAM MEDIA + INLINE ACC BUTTONS ===
  app.get('/api/marketing/queue', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ items: marketingQueue });
  });

  app.get('/api/marketing/ig-queue', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      items: marketingQueue.filter((item) => item.status === 'approved'),
    });
  });

  app.post('/api/marketing/queue/:id/status', marketingJson, (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id || '');
    const status = String(req.body?.status || '') as MarketingQueueStatus;
    if (!['pending_acc', 'approved', 'revision', 'posted'].includes(status)) {
      res.status(400).json({ ok: false, error: 'Status antrean tidak valid.' });
      return;
    }
    const found = marketingQueue.find((it) => it.id === id);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Item antrean tidak ditemukan.' });
      return;
    }
    found.status = status;
    if (status === 'approved') found.approvedAt = new Date().toISOString();
    if (status === 'posted') found.postedAt = new Date().toISOString();
    res.json({ ok: true, item: found });
  });

  app.delete('/api/marketing/queue/:id', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const id = String(req.params.id || '');
    const idx = marketingQueue.findIndex((it) => it.id === id);
    if (idx === -1) {
      res.status(404).json({ ok: false, error: 'Item tidak ditemukan.' });
      return;
    }
    marketingQueue.splice(idx, 1);
    res.json({ ok: true });
  });

  app.post('/api/marketing/telegram/send-acc', marketingJson, async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const botToken = normalizeBotToken(process.env.TELEGRAM_BOT_TOKEN);
    const chatId = sanitizeEnvValue(process.env.TELEGRAM_CHAT_ID);

    const body = (req.body ?? {}) as {
      ideaTitle?: string;
      caption?: string;
      hashtags?: string;
      scheduledSlot?: string;
      mediaType?: 'photo' | 'video';
      mediaFilename?: string;
      mediaDataUrl?: string;
      fallbackUrl?: string;
    };

    const mediaType: 'photo' | 'video' = body.mediaType === 'video' ? 'video' : 'photo';
    const caption = String(body.caption || '').trim();
    const hashtags = String(body.hashtags || '').trim();
    const ideaTitle = String(body.ideaTitle || 'Konten Sosmed').trim();
    const scheduledSlot = String(body.scheduledSlot || 'Hari ini').trim();

    if (!caption) {
      res.status(400).json({ ok: false, error: 'Tulisan caption belum diisi.' });
      return;
    }

    // Resolve actual bytes to send (local media file OR uploaded/bundled dataUrl)
    let fileBuffer: Buffer | null = null;
    let fileMime = mediaType === 'video' ? 'video/mp4' : 'image/jpeg';
    let savedFilename = body.mediaFilename || '';
    let localUrl = body.fallbackUrl || '';

    if (savedFilename) {
      const diskPath = resolveSafeMediaPath(savedFilename);
      if (diskPath && fs.existsSync(diskPath)) {
        fileBuffer = fs.readFileSync(diskPath);
        fileMime = inferMimeFromExt(savedFilename);
        localUrl = `/api/marketing/media/${savedFilename}`;
      }
    } else if (body.mediaDataUrl && body.mediaDataUrl.startsWith('data:image/')) {
      const parsed = parseDataUrlImage(body.mediaDataUrl);
      if (parsed) {
        fileBuffer = parsed.buffer;
        fileMime = parsed.mime;
        const saved = saveImageBuffer(parsed.buffer, parsed.mime, 'acc-foto');
        savedFilename = saved.filename;
        localUrl = saved.url;
      }
    }

    const queueId = `mkt_${crypto.randomBytes(4).toString('hex')}`;
    const fullCaption = [
      `[${scheduledSlot}] ${ideaTitle}`,
      '',
      caption,
      hashtags ? `\n${hashtags}` : '',
      '\nTekan tombol di bawah untuk ACC langsung masuk antrean IG gratis (Chrome laptop).',
    ]
      .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
      .join('\n')
      .slice(0, 1000);

    const replyMarkup = {
      inline_keyboard: [
        [
          { text: 'ACC & Tayang IG', callback_data: `mkt_acc:${queueId}` },
          { text: 'Minta Revisi', callback_data: `mkt_rev:${queueId}` },
        ],
      ],
    };

    const queueItem: MarketingQueueItem = {
      id: queueId,
      createdAt: new Date().toISOString(),
      scheduledSlot,
      ideaTitle,
      caption,
      hashtags,
      mediaType,
      mediaUrl: localUrl || (savedFilename ? `/api/marketing/media/${savedFilename}` : ''),
      filename: savedFilename || (mediaType === 'video' ? 'video-20dtk.mp4' : 'foto-produk.jpg'),
      status: 'pending_acc',
    };

    if (!botToken || !chatId) {
      marketingQueue.unshift(queueItem);
      res.json({
        ok: true,
        mode: 'local_queue',
        item: queueItem,
        message:
          'Masuk antrean ACC lokal (TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID belum diset). Anda tetap bisa uji tombol ACC di panel ini.',
      });
      return;
    }

    try {
      type TgSendResponse = { ok?: boolean; result?: { message_id?: number }; description?: string } | null;
      let tgJson: TgSendResponse = null;

      if (fileBuffer) {
        const form = new FormData();
        form.append('chat_id', chatId);
        form.append('caption', fullCaption);
        form.append('reply_markup', JSON.stringify(replyMarkup));
        const fieldName = mediaType === 'video' ? 'video' : 'photo';
        const endpoint = mediaType === 'video' ? 'sendVideo' : 'sendPhoto';
        const blob = new Blob([new Uint8Array(fileBuffer)], { type: fileMime });
        form.append(fieldName, blob, queueItem.filename);

        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/${endpoint}`, {
          method: 'POST',
          body: form,
        });
        tgJson = (await tgRes.json().catch(() => null)) as TgSendResponse;
      } else {
        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: fullCaption,
            reply_markup: replyMarkup,
          }),
        });
        tgJson = (await tgRes.json().catch(() => null)) as TgSendResponse;
      }

      if (!tgJson?.ok) {
        res.status(502).json({
          ok: false,
          error: `Telegram menolak pengiriman: ${tgJson?.description || 'Periksa token & chat ID.'}`,
        });
        return;
      }

      queueItem.telegramMessageId = tgJson.result?.message_id;
      marketingQueue.unshift(queueItem);
      res.json({
        ok: true,
        mode: 'telegram_api',
        item: queueItem,
        message: 'Media + tombol ACC berhasil dikirim ke Telegram Anda! Cek HP lalu tekan ACC & Tayang IG.',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: `Gagal menghubungi Telegram Bot API: ${safeErrorMessage(err, [botToken])}`,
      });
    }
  });

  app.get('/api/marketing/telegram/check-acc', async (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const botToken = normalizeBotToken(process.env.TELEGRAM_BOT_TOKEN);
    if (!botToken) {
      res.json({ ok: true, updated: 0, items: marketingQueue });
      return;
    }

    try {
      const url = new URL(`https://api.telegram.org/bot${botToken}/getUpdates`);
      if (telegramUpdateOffset > 0) url.searchParams.set('offset', String(telegramUpdateOffset));
      url.searchParams.set('timeout', '0');

      const tgRes = await fetch(url.toString());
      const tgData = (await tgRes.json().catch(() => null)) as {
        ok?: boolean;
        result?: Array<{
          update_id: number;
          callback_query?: {
            id: string;
            data?: string;
            message?: { chat?: { id?: number }; message_id?: number };
          };
        }>;
      } | null;

      let updated = 0;
      for (const upd of tgData?.result ?? []) {
        telegramUpdateOffset = Math.max(telegramUpdateOffset, upd.update_id + 1);
        const cb = upd.callback_query;
        const data = cb?.data || '';
        if (data.startsWith('mkt_acc:') || data.startsWith('mkt_rev:')) {
          const isAcc = data.startsWith('mkt_acc:');
          const itemId = data.slice(8);
          const item = marketingQueue.find((it) => it.id === itemId);
          if (item) {
            item.status = isAcc ? 'approved' : 'revision';
            if (isAcc) {
              item.approvedAt = new Date().toISOString();
              item.telegramNote = 'Disetujui (ACC) lewat tombol Telegram HP — siap tayang IG Chrome.';
            } else {
              item.telegramNote = 'Diminta revisi lewat Telegram HP.';
            }
            updated += 1;
          }
          // Answer Telegram callback button cleanly
          if (cb?.id) {
            await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                callback_query_id: cb.id,
                text: isAcc
                  ? 'Siap! Konten di-ACC dan masuk antrean upload IG.'
                  : 'Dicatat sebagai perlu revisi.',
              }),
            }).catch(() => {});
          }
        }
      }

      res.json({ ok: true, updated, items: marketingQueue });
    } catch {
      res.json({ ok: true, updated: 0, items: marketingQueue });
    }
  });

  // === DOWNLOADABLE FREE INSTAGRAM CHROME SCRIPT (NO META GRAPH API!) ===
  app.get('/api/marketing/ig-script', (req: Request, res: Response) => {
    const reqProto = req.protocol === 'https' ? 'https' : 'http';
    const rawHost = typeof req.headers.host === 'string' ? req.headers.host.trim() : '';
    const reqHost = /^[a-zA-Z0-9.:-]{1,255}$/.test(rawHost) ? rawHost : 'localhost:3000';
    const envAppUrl = sanitizeEnvValue(process.env.APP_URL);
    const origin =
      envAppUrl && /^https?:\/\//i.test(envAppUrl)
        ? envAppUrl.replace(/\/+$/, '')
        : `${reqProto}://${reqHost}`;

    const script = buildChromeIgScript(origin);
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="upload_ig_chrome.mjs"');
    res.setHeader('Cache-Control', 'no-store');
    res.send(script);
  });
}
