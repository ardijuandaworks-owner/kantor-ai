const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const MONTHS_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const WEEKDAYS_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function formatRupiah(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return `${rounded < 0 ? '-' : ''}Rp${absFormatted}`;
}

export function formatRupiahSpaced(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return `${rounded < 0 ? '-' : ''}Rp ${absFormatted}`;
}

export function formatRupiahCompact(amount: number): string {
  const value = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp${(abs / 1_000_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp${(abs / 1_000_000).toFixed(abs % 1_000_000 === 0 ? 0 : 1).replace('.', ',')} jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp${Math.round(abs / 1_000)} rb`;
  }
  return `${sign}Rp${Math.round(abs)}`;
}

export function formatDateLong(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return `${day} ${MONTHS_ID[month] ?? match[2]} ${year}`;
}

export function formatDateWithWeekday(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month, day));
  const weekday = WEEKDAYS_ID[dt.getUTCDay()] ?? '';
  return `${weekday ? `${weekday}, ` : ''}${day} ${MONTHS_ID[month] ?? match[2]} ${year}`;
}

export function formatDateShort(dateIso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso);
  if (!match) return dateIso;
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return `${day} ${MONTHS_SHORT_ID[month] ?? match[2]}`;
}

export function formatWibTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '-';
  const formatted = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(d);
  return `${formatted.replace(/\./g, ':')} WIB`;
}

export function getNowWibParts(): { hours: number; minutes: number; seconds: number; text: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).formatToParts(now);

  const getPart = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const hours = getPart('hour');
  const minutes = getPart('minute');
  const seconds = getPart('second');
  const pad = (n: number) => String(n).padStart(2, '0');
  return { hours, minutes, seconds, text: `${pad(hours)}:${pad(minutes)} WIB` };
}
