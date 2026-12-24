import * as THREE from 'three';
import type { CrmBoardStats } from '../types/crm';
import type { MarketingBoardStats } from '../types/marketing';
import type { DailySummary, DataSourceMode, FinanceSummary } from '../types/office';
import { formatDateShort, formatRupiah, formatRupiahCompact } from '../utils/format';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat?: [number, number],
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
  }
  texture.needsUpdate = true;
  return texture;
}

export function createOakFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C9A882';
  ctx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankHeight = 512 / plankRows;
  const shades = ['#C9A77F', '#C19D73', '#D1B089', '#B9956B', '#CBA982', '#BF9B72'];

  for (let row = 0; row < plankRows; row += 1) {
    const y = row * plankHeight;
    const offset = (row % 2) * 128 + (row % 3) * 40;
    for (let col = -1; col < 3; col += 1) {
      const w = 256;
      const x = col * w + offset;
      const shade = shades[(row * 5 + col + 4) % shades.length];
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, w, plankHeight);

      // Subtle wood grain lines
      ctx.strokeStyle = 'rgba(110, 74, 38, 0.14)';
      ctx.lineWidth = 1.2;
      for (let g = 0; g < 6; g += 1) {
        const gy = y + 6 + g * (plankHeight / 6.5);
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + w * 0.3, gy + (g % 2 === 0 ? 2 : -2), x + w * 0.7, gy - 1.5, x + w, gy);
        ctx.stroke();
      }

      // Plank seams
      ctx.strokeStyle = 'rgba(92, 62, 34, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, w, plankHeight);
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, [2.2, 1.8]);
}

export function createExpansionFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  // Soft architectural concrete/terrazzo neutral
  ctx.fillStyle = '#EAE6DE';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle architectural tile grid
  ctx.strokeStyle = 'rgba(120, 114, 102, 0.18)';
  ctx.lineWidth = 1.5;
  const step = 64;
  for (let x = 0; x <= canvas.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Dashed expansion footprint border
  ctx.save();
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = '#6D7A74';
  ctx.lineWidth = 5;
  ctx.strokeRect(36, 48, canvas.width - 72, canvas.height - 96);
  ctx.restore();

  // Subtle corner crosshairs
  ctx.strokeStyle = '#0F5C4D';
  ctx.lineWidth = 4;
  const corners: Array<[number, number]> = [
    [36, 48],
    [canvas.width - 36, 48],
    [36, canvas.height - 48],
    [canvas.width - 36, canvas.height - 48],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx, cy + 12);
    ctx.stroke();
  }

  // Center label
  ctx.fillStyle = '#33413C';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('+ Siap Tambah Divisi', canvas.width / 2, canvas.height / 2 + 128);
  ctx.fillStyle = '#5F6B66';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('(Finance / CRM)', canvas.width / 2, canvas.height / 2 + 162);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createStandingSignTexture(
  title: string,
  subtitle: string,
  maxAnisotropy: number,
  accent = '#0F5C4D',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#D6D0C5';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = accent;
  ctx.fillRect(8, 8, canvas.width - 16, 18);

  ctx.fillStyle = '#1D2421';
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 114);

  ctx.fillStyle = '#4F5C56';
  ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, canvas.width / 2, 166);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createBrandPlaqueTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E2925';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#C9A96E';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = '#F6F3EC';
  ctx.font = '700 42px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('AYYAGROUP', canvas.width / 2, canvas.height / 2 - 12);

  ctx.fillStyle = '#C9A96E';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText('KANTOR OPERASIONAL AI', canvas.width / 2, canvas.height / 2 + 28);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createNameplateTexture(
  name: string,
  role: string,
  accent: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FAF8F4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 14, canvas.height);

  ctx.fillStyle = '#1D2421';
  ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(name, 34, 50);

  ctx.fillStyle = '#53605B';
  ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(role, 34, 86);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createAgentMonitorTexture(
  theme:
    | 'revenue'
    | 'pending'
    | 'telegram'
    | 'cashflow'
    | 'expense_alarm'
    | 'copywriting'
    | 'studio_media'
    | 'crm_cs'
    | 'crm_stock',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 200;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#17211E';
  ctx.fillRect(0, 0, 320, 200);

  // Subtle top bar
  ctx.fillStyle = '#24332E';
  ctx.fillRect(0, 0, 320, 30);
  ctx.fillStyle = '#D5DFDB';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  if (theme === 'revenue') {
    ctx.fillText('ANALISIS OMZET · RAKA', 14, 20);
    // Bars
    const bars = [56, 84, 68, 106, 94, 120];
    bars.forEach((h, i) => {
      ctx.fillStyle = i === bars.length - 1 ? '#34D399' : '#2E856E';
      ctx.fillRect(24 + i * 44, 168 - h, 28, h);
    });
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(38, 124);
    ctx.lineTo(126, 98);
    ctx.lineTo(258, 56);
    ctx.stroke();
  } else if (theme === 'pending') {
    ctx.fillText('PENGAWAS PENDING · DINA', 14, 20);
    const items = [
      { y: 54, w: 180, color: '#F59E0B' },
      { y: 92, w: 145, color: '#FBBF24' },
      { y: 130, w: 165, color: '#10B981' },
    ];
    items.forEach((it) => {
      ctx.fillStyle = '#22302B';
      ctx.fillRect(18, it.y, 284, 28);
      ctx.fillStyle = it.color;
      ctx.fillRect(24, it.y + 7, 14, 14);
      ctx.fillStyle = '#CBD5D0';
      ctx.fillRect(48, it.y + 10, it.w, 8);
    });
  } else if (theme === 'cashflow') {
    ctx.fillStyle = '#132830';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#1D3C47';
    ctx.fillRect(0, 0, 320, 30);
    ctx.fillStyle = '#CFEBF2';
    ctx.fillText('ARUS KAS · ARDI', 14, 20);
    // Inflow vs Expense paired bars
    ctx.fillStyle = '#06B6D4';
    ctx.fillRect(36, 62, 54, 108);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(114, 124, 54, 46);
    ctx.fillStyle = '#34D399';
    ctx.fillRect(192, 82, 54, 88);
    ctx.fillStyle = '#9EC5D0';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText('MASUK', 40, 186);
    ctx.fillText('BIAYA', 120, 186);
    ctx.fillText('BERSIH', 194, 186);
  } else if (theme === 'expense_alarm') {
    ctx.fillStyle = '#26171B';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#3E222A';
    ctx.fillRect(0, 0, 320, 30);
    ctx.fillStyle = '#FAD4DC';
    ctx.fillText('RASIO BIAYA · MILA', 14, 20);
    // Gauge bar
    ctx.fillStyle = '#42282F';
    ctx.fillRect(24, 62, 272, 28);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(24, 62, 95, 28);
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(119, 62, 4, 34);
    ctx.fillStyle = '#E8C5CD';
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.fillText('BATAS AMAN: 35%', 24, 118);
    ctx.fillStyle = '#523039';
    ctx.fillRect(24, 134, 272, 40);
    ctx.fillStyle = '#FDA4AF';
    ctx.fillRect(36, 149, 138, 9);
  } else if (theme === 'copywriting') {
    ctx.fillStyle = '#291A13';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#432619';
    ctx.fillRect(0, 0, 320, 30);
    ctx.fillStyle = '#FED7AA';
    ctx.fillText('IDE & COPY · NADIA', 14, 20);
    // 2 short paragraphs preview blocks + 15 ideas indicator
    ctx.fillStyle = '#3B2318';
    ctx.fillRect(18, 46, 284, 54);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(28, 56, 150, 8);
    ctx.fillStyle = '#FDE6CC';
    ctx.fillRect(28, 72, 240, 6);
    ctx.fillRect(28, 84, 210, 6);
    ctx.fillStyle = '#3B2318';
    ctx.fillRect(18, 112, 284, 46);
    ctx.fillStyle = '#FDE6CC';
    ctx.fillRect(28, 124, 232, 6);
    ctx.fillRect(28, 138, 186, 6);
    ctx.fillStyle = '#FDBA74';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText('15 IDE · MAKS 2 PARAGRAF', 18, 182);
  } else if (theme === 'studio_media') {
    ctx.fillStyle = '#211815';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#3B251D';
    ctx.fillRect(0, 0, 320, 30);
    ctx.fillStyle = '#FFEDD5';
    ctx.fillText('STUDIO FOTO/VIDEO · RENO', 14, 20);
    // 5 photo slots + 2x10s timeline bar
    for (let i = 0; i < 5; i += 1) {
      ctx.fillStyle = i < 3 ? '#C2410C' : '#EA580C';
      ctx.fillRect(18 + i * 57, 46, 49, 64);
      ctx.fillStyle = '#FFF7ED';
      ctx.font = '700 12px "IBM Plex Mono", monospace';
      ctx.fillText(`0${i + 1}`, 35 + i * 57, 83);
    }
    ctx.fillStyle = '#2D211D';
    ctx.fillRect(18, 126, 284, 30);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(22, 130, 134, 22);
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(162, 130, 136, 22);
    ctx.fillStyle = '#1C1917';
    ctx.font = '700 11px "IBM Plex Mono", monospace';
    ctx.fillText('KLIP 1 · 10d', 44, 145);
    ctx.fillText('KLIP 2 · 10d', 186, 145);
    ctx.fillStyle = '#FDBA74';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText('ACC TELEGRAM -> IG CHROME', 18, 182);
  } else if (theme === 'crm_cs') {
    ctx.fillStyle = '#112524';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#183B38';
    ctx.fillRect(0, 0, 320, 30);
    ctx.fillStyle = '#99F6E4';
    ctx.fillText('CS WA 24 JAM · TARI', 14, 20);
    // Inbound chat bubble
    ctx.fillStyle = '#1D3E3B';
    ctx.fillRect(18, 46, 204, 44);
    ctx.fillStyle = '#CCFBF1';
    ctx.fillRect(30, 58, 130, 7);
    ctx.fillRect(30, 72, 165, 6);
    // Auto reply bubble (1-2 sentences)
    ctx.fillStyle = '#0F766E';
    ctx.fillRect(92, 102, 210, 48);
    ctx.fillStyle = '#ECFDF5';
    ctx.fillRect(104, 114, 150, 7);
    ctx.fillRect(104, 128, 178, 6);
    ctx.fillStyle = '#5EEAD4';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText('JEDA 3-6d · 0% BLAST', 18, 182);
  } else if (theme === 'crm_stock') {
    ctx.fillStyle = '#13202D';
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = '#1D344A';
    ctx.fillRect(0, 0, 320, 30);
    ctx.fillStyle = '#BAE6FD';
    ctx.fillText('HARGA & STOK · BUDI', 14, 20);
    const rows = [
      { y: 48, w: 150, badge: '#10B981' },
      { y: 84, w: 132, badge: '#14B8A6' },
      { y: 120, w: 162, badge: '#38BDF8' },
    ];
    for (const r of rows) {
      ctx.fillStyle = '#1A2D3E';
      ctx.fillRect(18, r.y, 284, 28);
      ctx.fillStyle = r.badge;
      ctx.fillRect(26, r.y + 7, 14, 14);
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(48, r.y + 10, r.w, 8);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillRect(236, r.y + 10, 52, 8);
    }
    ctx.fillStyle = '#93C5FD';
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText('SUMBER RESMI TARIF & STOK', 18, 182);
  } else {
    ctx.fillText('LAPORAN TELEGRAM · SINTA', 14, 20);
    // Chat bubbles
    ctx.fillStyle = '#233B47';
    ctx.fillRect(20, 48, 224, 58);
    ctx.fillStyle = '#7DD3FC';
    ctx.fillRect(32, 62, 120, 8);
    ctx.fillStyle = '#CBE7F2';
    ctx.fillRect(32, 78, 178, 6);
    ctx.fillRect(32, 90, 140, 6);

    ctx.fillStyle = '#1D4D42';
    ctx.fillRect(76, 120, 224, 52);
    ctx.fillStyle = '#86EFAC';
    ctx.fillRect(88, 134, 134, 8);
    ctx.fillStyle = '#D1FAE5';
    ctx.fillRect(88, 150, 168, 6);
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createClockDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const c = 256;

  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = '#FCFBF7';
  ctx.beginPath();
  ctx.arc(c, c, 248, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#DDD7CC';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Schedule markers at 08:00 and 17:30 (5:30 on 12h clock)
  const markAngles = [(8 / 12) * Math.PI * 2, (5.5 / 12) * Math.PI * 2];
  for (const angle of markAngles) {
    ctx.strokeStyle = '#0F5C4D';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(angle) * 182, c - Math.cos(angle) * 182);
    ctx.lineTo(c + Math.sin(angle) * 218, c - Math.cos(angle) * 218);
    ctx.stroke();
  }

  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2;
    const isHour = i % 5 === 0;
    const inner = isHour ? 196 : 212;
    const outer = 226;
    ctx.strokeStyle = isHour ? '#1D2421' : '#8C8980';
    ctx.lineWidth = isHour ? 8 : 3;
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(a) * inner, c - Math.cos(a) * inner);
    ctx.lineTo(c + Math.sin(a) * outer, c - Math.cos(a) * outer);
    ctx.stroke();
  }

  ctx.fillStyle = '#1D2421';
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('12', c, 86);
  ctx.fillText('3', 426, c);
  ctx.fillText('6', c, 426);
  ctx.fillText('9', 86, c);

  ctx.fillStyle = '#6B726D';
  ctx.font = '600 22px "IBM Plex Mono", monospace';
  ctx.fillText('WIB', c, 326);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, 'rgba(30, 26, 20, 0.28)');
  grad.addColorStop(0.55, 'rgba(30, 26, 20, 0.11)');
  grad.addColorStop(1, 'rgba(30, 26, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function drawWhiteboardCanvas(
  canvas: HTMLCanvasElement,
  summary: DailySummary,
  source: DataSourceMode,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#FCFBFA';
  ctx.fillRect(0, 0, w, h);

  // Faint board grid
  ctx.strokeStyle = 'rgba(180, 188, 184, 0.2)';
  ctx.lineWidth = 1;
  for (let x = 40; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 40; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Header
  ctx.fillStyle = '#0F5C4D';
  ctx.fillRect(0, 0, w, 62);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RINGKASAN OMZET', 28, 41);

  ctx.font = '500 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(formatDateShort(summary.date), w - 28, 40);

  // Metric rows
  const rows: Array<{ label: string; value: string; color: string }> = [
    { label: 'Omzet Lunas', value: formatRupiah(summary.revenuePaid), color: '#0F5C4D' },
    { label: 'Target Harian', value: `${formatRupiah(summary.target)} (${summary.targetAchievementPct}%)`, color: '#1F2933' },
    { label: 'Omzet Pending', value: `${formatRupiah(summary.revenuePending)} (${summary.pendingCount} trx)`, color: '#B45309' },
    { label: 'Pengeluaran', value: formatRupiah(summary.expenses), color: '#B91C1C' },
    { label: 'Laba Bersih', value: formatRupiah(summary.netProfit), color: '#0F5C4D' },
  ];

  let y = 114;
  rows.forEach((row, idx) => {
    ctx.fillStyle = '#52605A';
    ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, 30, y);

    ctx.fillStyle = row.color;
    ctx.font = '700 24px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(row.value, w - 30, y);

    if (idx < rows.length - 1) {
      ctx.strokeStyle = '#E2E6E4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(30, y + 18);
      ctx.lineTo(w - 30, y + 18);
      ctx.stroke();
    }
    y += 58;
  });

  // Footer note
  ctx.fillStyle = source === 'google_sheet' ? '#0F5C4D' : '#92400E';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    source === 'google_sheet'
      ? 'Sumber: Google Sheet Publik'
      : 'Data cadangan (contoh simulasi)',
    30,
    h - 22,
  );
  ctx.fillStyle = '#6B726D';
  ctx.textAlign = 'right';
  ctx.fillText('Laporan: 08.00 & 17.30 WIB', w - 30, h - 22);
}

export function drawAnalyticsMonitorCanvas(
  canvas: HTMLCanvasElement,
  summaries: DailySummary[],
  selectedDate: string,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#151F1C';
  ctx.fillRect(0, 0, w, h);

  // Header
  ctx.fillStyle = '#1F2E29';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#F2F5F3';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MONITOR ANALITIK OMZET', 26, 38);

  const visible = summaries.slice(-3);
  const rangeLabel =
    visible.length >= 2
      ? `${formatDateShort(visible[0].date)} – ${formatDateShort(visible[visible.length - 1].date)} 2026`
      : visible.length === 1
        ? `${formatDateShort(visible[0].date)} 2026`
        : '14–16 Des 2026';

  ctx.fillStyle = '#9EB3AA';
  ctx.font = '500 17px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(rangeLabel, w - 26, 37);

  const maxVal = Math.max(
    1,
    ...visible.flatMap((d) => [d.revenuePaid + d.revenuePending, d.target]),
  );

  const chartLeft = 48;
  const chartRight = w - 42;
  const chartTop = 98;
  const chartBottom = h - 78;
  const chartH = chartBottom - chartTop;

  // Grid lines
  ctx.strokeStyle = 'rgba(200, 218, 210, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i += 1) {
    const gy = chartTop + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(chartLeft, gy);
    ctx.lineTo(chartRight, gy);
    ctx.stroke();
  }

  const slotWidth = (chartRight - chartLeft) / Math.max(1, visible.length);
  visible.forEach((day, i) => {
    const isSelected = day.date === selectedDate;
    const cx = chartLeft + slotWidth * i + slotWidth / 2;

    if (isSelected) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.08)';
      ctx.fillRect(cx - slotWidth * 0.4, chartTop - 10, slotWidth * 0.8, chartH + 46);
    }

    const paidH = (day.revenuePaid / maxVal) * chartH;
    const pendingH = (day.revenuePending / maxVal) * chartH;
    const targetH = (day.target / maxVal) * chartH;
    const barW = 42;

    // Paid bar
    ctx.fillStyle = isSelected ? '#34D399' : '#258068';
    ctx.fillRect(cx - barW - 4, chartBottom - paidH, barW, paidH);

    // Pending stacked on top of paid or beside
    if (pendingH > 2) {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(cx - barW - 4, chartBottom - paidH - pendingH, barW, pendingH);
    }

    // Target bar beside
    ctx.fillStyle = 'rgba(203, 213, 209, 0.35)';
    ctx.fillRect(cx + 6, chartBottom - targetH, barW, targetH);

    // Value label
    ctx.fillStyle = '#E5EFEA';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(formatRupiahCompact(day.revenuePaid), cx, chartBottom - Math.max(paidH + pendingH, targetH) - 10);

    // Date label
    ctx.fillStyle = isSelected ? '#6EE7B7' : '#A9BAB3';
    ctx.font = isSelected ? '700 20px "Plus Jakarta Sans", sans-serif' : '500 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(formatDateShort(day.date), cx, chartBottom + 30);
  });

  // Legend
  ctx.textAlign = 'left';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  const legendItems = [
    { label: 'Lunas', color: '#34D399', x: 48 },
    { label: 'Pending', color: '#F59E0B', x: 148 },
    { label: 'Target', color: 'rgba(203, 213, 209, 0.5)', x: 268 },
  ];
  for (const item of legendItems) {
    ctx.fillStyle = item.color;
    ctx.fillRect(item.x, h - 28, 14, 14);
    ctx.fillStyle = '#C9D6D0';
    ctx.fillText(item.label, item.x + 22, h - 15);
  }
}

export function drawFinanceBoardCanvas(
  canvas: HTMLCanvasElement,
  finance: FinanceSummary,
  source: DataSourceMode,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  const alarm = finance.isAlarmActive;

  ctx.fillStyle = alarm ? '#281319' : '#10242C';
  ctx.fillRect(0, 0, w, h);

  // Header bar (turns bright crimson when expense ratio > 35%)
  ctx.fillStyle = alarm ? '#B91C1C' : '#0E7490';
  ctx.fillRect(0, 0, w, 66);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DIVISI FINANCE · ARUS KAS', 28, 42);

  ctx.font = '700 20px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(
    alarm ? `ALARM ${finance.expenseRatioToOmzetPct}%` : formatDateShort(finance.date),
    w - 28,
    41,
  );

  // 2x2 metric tiles
  const cards = [
    {
      label: 'KAS MASUK LUNAS',
      value: formatRupiah(finance.revenuePaid),
      sub: `${finance.paidCount} trx lunas`,
      color: '#67E8F9',
      x: 28,
      y: 92,
    },
    {
      label: 'TOTAL PENGELUARAN',
      value: formatRupiah(finance.expenses),
      sub: `${finance.expenseItems.length} pos biaya`,
      color: '#FDA4AF',
      x: w / 2 + 12,
      y: 92,
    },
    {
      label: 'ESTIMASI KAS BERSIH',
      value: formatRupiah(finance.netCash),
      sub: `Piutang pending: ${finance.pendingCount} trx`,
      color: '#6EE7B7',
      x: 28,
      y: 230,
    },
    {
      label: 'RASIO BIAYA / OMZET',
      value: `${finance.expenseRatioToOmzetPct}%`,
      sub: alarm
        ? `MELEWATI BATAS ${finance.expenseRatioLimitPct}%`
        : `Aman (batas ${finance.expenseRatioLimitPct}%)`,
      color: alarm ? '#FCA5A5' : '#86EFAC',
      x: w / 2 + 12,
      y: 230,
    },
  ];

  const cardW = w / 2 - 40;
  const cardH = 120;

  for (let i = 0; i < cards.length; i += 1) {
    const c = cards[i];
    const isAlarmTile = i === 3 && alarm;
    ctx.fillStyle = isAlarmTile ? 'rgba(220, 38, 38, 0.28)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(c.x, c.y, cardW, cardH);
    ctx.strokeStyle = isAlarmTile ? '#EF4444' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = isAlarmTile ? 3 : 1.5;
    ctx.strokeRect(c.x, c.y, cardW, cardH);

    ctx.fillStyle = isAlarmTile ? '#FECACA' : '#9EB8C2';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(c.label, c.x + 18, c.y + 30);

    ctx.fillStyle = c.color;
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillText(c.value, c.x + 18, c.y + 72);

    ctx.fillStyle = isAlarmTile ? '#FEE2E2' : '#B7CBD3';
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(c.sub, c.x + 18, c.y + 102);
  }

  // Ratio progress bar
  const barX = 28;
  const barY = 376;
  const barW = w - 56;
  const barH = 18;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(barX, barY, barW, barH);
  const clampedPct = Math.min(100, Math.max(0, finance.expenseRatioToOmzetPct));
  ctx.fillStyle = alarm ? '#EF4444' : '#22D3EE';
  ctx.fillRect(barX, barY, (clampedPct / 100) * barW, barH);
  // 35% threshold marker
  const markX = barX + (finance.expenseRatioLimitPct / 100) * barW;
  ctx.fillStyle = '#FDE047';
  ctx.fillRect(markX - 2, barY - 6, 4, barH + 12);

  // Footer
  ctx.fillStyle = alarm ? '#FCA5A5' : '#9EC2CD';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    source === 'google_sheet' ? 'Sumber: Google Sheet Publik' : 'Data cadangan (simulasi)',
    28,
    h - 22,
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBDDE3';
  ctx.fillText('Ardi & Mila · Batas 35%', w - 28, h - 22);
}

export function drawMarketingBoardCanvas(
  canvas: HTMLCanvasElement,
  stats: MarketingBoardStats,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#241814';
  ctx.fillRect(0, 0, w, h);

  // Header
  ctx.fillStyle = '#C2410C';
  ctx.fillRect(0, 0, w, 66);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DIVISI MARKETING · AI SOSMED', 28, 42);

  ctx.font = '600 19px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`TARGET ${stats.dailyTarget}/HARI`, w - 28, 41);

  // Active product subtitle
  ctx.fillStyle = '#FED7AA';
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${stats.brandName} — ${stats.productName}`, 28, 108);

  const cards = [
    {
      label: 'ASET FOTO SERAGAM',
      value: `${stats.photosReady} / 5`,
      sub: 'Studio + Unggah Manual',
      color: '#FDBA74',
      x: 28,
      y: 132,
    },
    {
      label: 'VIDEO 20 DETIK',
      value: stats.mergedReady ? 'SIAP 20d' : `${stats.clipsReady} / 2 Klip`,
      sub: '2 potongan x 10 detik',
      color: stats.mergedReady ? '#86EFAC' : '#FCD34D',
      x: w / 2 + 12,
      y: 132,
    },
    {
      label: 'SIAP TAYANG (ACC)',
      value: `${stats.approvedToday}`,
      sub: 'Disetujui dari Telegram HP',
      color: '#86EFAC',
      x: 28,
      y: 268,
    },
    {
      label: 'MENUNGGU ACC',
      value: `${stats.pendingAcc}`,
      sub: 'Upload IG via Chrome laptop',
      color: '#FED7AA',
      x: w / 2 + 12,
      y: 268,
    },
  ];

  const cardW = w / 2 - 40;
  const cardH = 118;
  for (const c of cards) {
    ctx.fillStyle = 'rgba(255, 237, 213, 0.06)';
    ctx.fillRect(c.x, c.y, cardW, cardH);
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(c.x, c.y, cardW, cardH);

    ctx.fillStyle = '#E7CBC0';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(c.label, c.x + 18, c.y + 30);

    ctx.fillStyle = c.color;
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillText(c.value, c.x + 18, c.y + 74);

    ctx.fillStyle = '#D6C2BA';
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(c.sub, c.x + 18, c.y + 102);
  }

  // Footer
  ctx.fillStyle = '#FDBA74';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Gratis Chrome IG · Tanpa Meta API', 28, h - 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#E7CBC0';
  ctx.fillText('Nadia & Reno', w - 28, h - 24);
}

export function drawCrmBoardCanvas(
  canvas: HTMLCanvasElement,
  stats: CrmBoardStats,
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  ctx.fillStyle = '#102423';
  ctx.fillRect(0, 0, w, h);

  // Header
  ctx.fillStyle = '#0F766E';
  ctx.fillRect(0, 0, w, 66);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DIVISI CRM · 3 PENGAMAN WA', 28, 42);

  ctx.font = '600 19px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${stats.safeguardsActiveCount}/3 AKTIF`, w - 28, 41);

  ctx.fillStyle = '#99F6E4';
  ctx.font = '600 21px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('0% Blast · Kunci Keluarga/Grup · Jeda 3–6 dtk', 28, 108);

  const cards = [
    {
      label: 'CHAT MASUK',
      value: `${stats.totalInbound}`,
      sub: `${stats.repliedCount} terjawab otomatis`,
      color: '#5EEAD4',
      x: 28,
      y: 132,
    },
    {
      label: 'DITAHAN PENGAMAN',
      value: `${stats.blockedCount}`,
      sub: `${stats.lockedEntriesActive} kontak/grup dikunci`,
      color: '#FCD34D',
      x: w / 2 + 12,
      y: 132,
    },
    {
      label: 'JEDA KETIK ALAMI',
      value: stats.delayRangeLabel,
      sub: 'Maks. 1–2 kalimat/balasan',
      color: '#86EFAC',
      x: 28,
      y: 268,
    },
    {
      label: 'DATA HARGA & STOK',
      value: `${stats.productsTracked} Produk`,
      sub: stats.lowStockCount > 0 ? `${stats.lowStockCount} stok menipis` : 'Semua stok aman (Budi)',
      color: stats.lowStockCount > 0 ? '#FCA5A5' : '#7DD3FC',
      x: w / 2 + 12,
      y: 268,
    },
  ];

  const cardW = w / 2 - 40;
  const cardH = 118;
  for (const c of cards) {
    ctx.fillStyle = 'rgba(204, 251, 241, 0.06)';
    ctx.fillRect(c.x, c.y, cardW, cardH);
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(c.x, c.y, cardW, cardH);

    ctx.fillStyle = '#B7DDD8';
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(c.label, c.x + 18, c.y + 30);

    ctx.fillStyle = c.color;
    ctx.font = '700 28px "IBM Plex Mono", monospace';
    ctx.fillText(c.value, c.x + 18, c.y + 74);

    ctx.fillStyle = '#A8CFC9';
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(c.sub, c.x + 18, c.y + 102);
  }

  ctx.fillStyle = '#5EEAD4';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Siap QR Chrome Laptop · Tanpa Meta API', 28, h - 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#CBE7E2';
  ctx.fillText('Tari & Budi', w - 28, h - 24);
}


