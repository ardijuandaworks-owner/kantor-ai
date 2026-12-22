import { AlertOctagon, CheckCircle2, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { OFFICE_BRAND } from '../config/divisions';
import { formatRupiahSpaced } from '../utils/format';

type ModelTierId = 'cepat' | 'pintar' | 'mikir';

interface ModelTierConfig {
  id: ModelTierId;
  name: string;
  subtitle: string;
  bestFor: string;
  rangeLabel: string;
  lockThinkingZero: boolean;
  defaultDailyVolume: number;
  defaultReadTokens: number;
  defaultThinkTokens: number;
  defaultReplyTokens: number;
  /** Perkiraan tarif per 1 juta token (Rupiah) */
  rateReadPerM: number;
  rateThinkPerM: number;
  rateReplyPerM: number;
  accentBorder: string;
  accentText: string;
  accentBg: string;
}

const MODEL_TIERS: ModelTierConfig[] = [
  {
    id: 'cepat',
    name: 'Model Cepat',
    subtitle: 'Cukup Menjawab',
    bestFor: 'Laporan rutin, rekap harian & FAQ · Token Mikir = 0',
    rangeLabel: 'Perkiraan < Rp 5 rb/bln',
    lockThinkingZero: true,
    defaultDailyVolume: 30,
    defaultReadTokens: 450,
    defaultThinkTokens: 0,
    defaultReplyTokens: 140,
    rateReadPerM: 1280,
    rateThinkPerM: 0,
    rateReplyPerM: 4800,
    accentBorder: 'border-[#0F5C4D]',
    accentText: 'text-[#0F5C4D]',
    accentBg: 'bg-[#EFF7F4]',
  },
  {
    id: 'pintar',
    name: 'Model Pintar',
    subtitle: 'Kerja Harian',
    bestFor: 'CS WhatsApp hangat, follow-up & copywriting',
    rangeLabel: 'Perkiraan Rp 18–55 rb/bln',
    lockThinkingZero: false,
    defaultDailyVolume: 45,
    defaultReadTokens: 900,
    defaultThinkTokens: 120,
    defaultReplyTokens: 240,
    rateReadPerM: 9600,
    rateThinkPerM: 38400,
    rateReplyPerM: 38400,
    accentBorder: 'border-[#0E7490]',
    accentText: 'text-[#0E7490]',
    accentBg: 'bg-[#ECF8FA]',
  },
  {
    id: 'mikir',
    name: 'Model Mikir',
    subtitle: 'Analisa Dalam',
    bestFor: 'Khusus analisa rumit & perbaikan sistem (pakai seperlunya)',
    rangeLabel: 'Ada token berpikir',
    lockThinkingZero: false,
    defaultDailyVolume: 10,
    defaultReadTokens: 1500,
    defaultThinkTokens: 1200,
    defaultReplyTokens: 450,
    rateReadPerM: 24000,
    rateThinkPerM: 96000,
    rateReplyPerM: 96000,
    accentBorder: 'border-[#B45309]',
    accentText: 'text-[#B45309]',
    accentBg: 'bg-[#FFFBEB]',
  },
];

const QUICK_VOLUMES = [15, 30, 60, 100];

const SAVING_TRICKS = [
  {
    num: '01',
    title: 'SOP maks 200 kata',
    desc: 'Simpan instruksi padat berupa poin inti saja. Hindari menempel dokumen panjang di setiap chat.',
  },
  {
    num: '02',
    title: 'Batasi 5 chat terakhir',
    desc: 'Kirim maksimal 5 pesan terakhir agar Token Baca tidak membengkak seiring panjangnya obrolan.',
  },
  {
    num: '03',
    title: 'Balasan 1–2 kalimat',
    desc: 'Minta AI menjawab langsung ke inti. Token Jawab biasanya lebih mahal daripada Token Baca.',
  },
  {
    num: '04',
    title: 'Pilih model sesuai tugas',
    desc: 'Gunakan Model Cepat untuk FAQ & rekap rutin. Simpan Model Mikir hanya untuk masalah rumit.',
  },
];

interface TokenEstimatorPanelProps {
  embedded?: boolean;
  transparentMode?: boolean;
  onClose?: () => void;
}

export function TokenEstimatorPanel({
  embedded = false,
  transparentMode: parentTransparent = false,
  onClose,
}: TokenEstimatorPanelProps) {
  const [localTransparent, setLocalTransparent] = useState(false);
  const transparentMode = embedded ? parentTransparent : localTransparent;

  const [selectedTierId, setSelectedTierId] = useState<ModelTierId>('cepat');
  const [dailyVolume, setDailyVolume] = useState(30);
  const [readTokens, setReadTokens] = useState(450);
  const [thinkTokens, setThinkTokens] = useState(0);
  const [replyTokens, setReplyTokens] = useState(140);

  const tier = useMemo(
    () => MODEL_TIERS.find((item) => item.id === selectedTierId) ?? MODEL_TIERS[0],
    [selectedTierId],
  );

  const handleSelectTier = (next: ModelTierConfig) => {
    setSelectedTierId(next.id);
    setDailyVolume(next.defaultDailyVolume);
    setReadTokens(next.defaultReadTokens);
    setThinkTokens(next.lockThinkingZero ? 0 : next.defaultThinkTokens);
    setReplyTokens(next.defaultReplyTokens);
  };

  const activeThinkTokens = tier.lockThinkingZero ? 0 : thinkTokens;

  const calc = useMemo(() => {
    const tokensPerAnswer = readTokens + activeThinkTokens + replyTokens;
    const monthlyCount = dailyVolume * 30;
    const totalMonthlyTokens = tokensPerAnswer * monthlyCount;

    const readCostPerAnswer = (readTokens / 1_000_000) * tier.rateReadPerM;
    const thinkCostPerAnswer = (activeThinkTokens / 1_000_000) * tier.rateThinkPerM;
    const replyCostPerAnswer = (replyTokens / 1_000_000) * tier.rateReplyPerM;
    const costPerAnswer = readCostPerAnswer + thinkCostPerAnswer + replyCostPerAnswer;

    const readMonthlyCost = readCostPerAnswer * monthlyCount;
    const thinkMonthlyCost = thinkCostPerAnswer * monthlyCount;
    const replyMonthlyCost = replyCostPerAnswer * monthlyCount;
    const totalMonthlyCost = costPerAnswer * monthlyCount;

    const safeTotal = Math.max(1, tokensPerAnswer);
    const readShare = (readTokens / safeTotal) * 100;
    const thinkShare = (activeThinkTokens / safeTotal) * 100;
    const replyShare = (replyTokens / safeTotal) * 100;

    return {
      tokensPerAnswer,
      monthlyCount,
      totalMonthlyTokens,
      costPerAnswer,
      readMonthlyCost,
      thinkMonthlyCost,
      replyMonthlyCost,
      totalMonthlyCost,
      readShare,
      thinkShare,
      replyShare,
    };
  }, [activeThinkTokens, dailyVolume, readTokens, replyTokens, tier]);

  const cardSurfaceClass = transparentMode
    ? 'bg-white/74 border-white/70'
    : 'bg-[#F8FAFC] border-[#D8E0E8]';

  const bannerSurfaceClass = transparentMode
    ? 'bg-white/60 border-white/70'
    : 'bg-[#EDF2F7] border-[#D0D9E3]';

  const formatNum = (val: number) => new Intl.NumberFormat('id-ID').format(Math.round(val));

  const formatMonthlyTokens = (val: number) => {
    if (val >= 1_000_000) {
      return `${(val / 1_000_000).toFixed(2).replace('.', ',')} jt`;
    }
    if (val >= 1_000) {
      return `${Math.round(val / 1_000)} rb`;
    }
    return String(Math.round(val));
  };

  const innerContent = (
    <div className="space-y-4">
      {/* Intro Note */}
      <div className={`rounded-xl border p-4 ${bannerSurfaceClass}`}>
        <div className="flex items-start gap-2.5">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#0E7490]" />
          <p className="text-xs leading-relaxed text-[#334155] sm:text-[13px]">
            Simulasi ini menampilkan <strong>perkiraan / estimasi</strong> pemakaian token dan
            biaya bulanan (30 hari) dalam Rupiah agar tim bisa memilih kelas AI yang paling hemat
            sesuai beban kerja harian {OFFICE_BRAND.company}. Angka bersifat referensi simulasi,
            bukan tagihan resmi penyedia AI.
          </p>
        </div>
      </div>

      {/* 1. Three Model Classes */}
      <div>
        <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
          1. Pilih Kelas Model AI untuk Simulasi
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {MODEL_TIERS.map((item) => {
            const active = item.id === selectedTierId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTier(item)}
                className={`flex flex-col items-start rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] ${
                  active
                    ? `${item.accentBorder} ${item.accentBg} ring-2 ring-[#11223A]/10`
                    : `${cardSurfaceClass} hover:bg-white`
                }`}
              >
                <div className="flex w-full items-baseline justify-between gap-2">
                  <span className="text-sm font-bold text-[#0F172A]">{item.name}</span>
                  <span className={`font-mono text-[11px] font-semibold ${item.accentText}`}>
                    {item.subtitle}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#334155]">{item.bestFor}</p>
                <p className={`mt-3 font-mono text-xs font-bold tabular-nums ${item.accentText}`}>
                  {item.rangeLabel}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Interactive Token Calculator */}
      <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              2. Kalkulator Estimasi 3 Komponen Token — {tier.name}
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Geser slider untuk memperkirakan biaya per bulan berdasarkan jumlah chat/laporan harian (estimasi 30 hari).
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0] p-1">
            {QUICK_VOLUMES.map((vol) => (
              <button
                key={vol}
                type="button"
                onClick={() => setDailyVolume(vol)}
                className={`h-7 whitespace-nowrap rounded-md px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                  dailyVolume === vol
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {vol}/hr
              </button>
            ))}
          </div>
        </div>

        {/* Daily Volume Slider */}
        <div className="mt-4 rounded-lg border border-[#E2E8F0] bg-white p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="daily-volume-slider" className="text-xs font-semibold text-[#0F172A]">
              Jumlah chat / laporan per hari
            </label>
            <span className="font-mono text-sm font-bold tabular-nums text-[#11223A]">
              {dailyVolume} / hari{' '}
              <span className="text-[11px] font-normal text-[#64748B]">
                ({formatNum(calc.monthlyCount)} / bulan)
              </span>
            </span>
          </div>
          <input
            id="daily-volume-slider"
            type="range"
            min={5}
            max={200}
            step={5}
            value={dailyVolume}
            onChange={(e) => setDailyVolume(Number(e.target.value))}
            className="mt-2 h-2 w-full cursor-pointer accent-[#11223A]"
          />
          <div className="mt-1 flex justify-between font-mono text-[10px] text-[#64748B]">
            <span>5</span>
            <span>50</span>
            <span>100</span>
            <span>150</span>
            <span>200</span>
          </div>
        </div>

        {/* 3 Token Components Sliders */}
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* Token Baca */}
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="read-token-slider" className="text-xs font-semibold text-[#0F5C4D]">
                Token Baca
              </label>
              <span className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                {formatNum(readTokens)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              SOP + riwayat chat + pertanyaan masuk
            </p>
            <input
              id="read-token-slider"
              type="range"
              min={150}
              max={3000}
              step={50}
              value={readTokens}
              onChange={(e) => setReadTokens(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#0F5C4D]"
            />
            <p className="mt-1 font-mono text-[10px] text-[#64748B]">
              Est. {formatRupiahSpaced(calc.readMonthlyCost)}/bln
            </p>
          </div>

          {/* Token Mikir */}
          <div
            className={`rounded-lg border p-3.5 ${
              tier.lockThinkingZero
                ? 'border-[#E2E8F0] bg-[#F1F5F9]'
                : 'border-[#E2E8F0] bg-white'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="think-token-slider"
                className={`text-xs font-semibold ${
                  tier.lockThinkingZero ? 'text-[#64748B]' : 'text-[#B45309]'
                }`}
              >
                Token Mikir
              </label>
              <span className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                {formatNum(activeThinkTokens)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              {tier.lockThinkingZero
                ? 'Nonaktif (selalu 0) pada Model Cepat'
                : 'Proses analisa internal sebelum menjawab'}
            </p>
            <input
              id="think-token-slider"
              type="range"
              min={0}
              max={2500}
              step={50}
              disabled={tier.lockThinkingZero}
              value={activeThinkTokens}
              onChange={(e) => setThinkTokens(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#B45309] disabled:cursor-not-allowed disabled:opacity-45"
            />
            <p className="mt-1 font-mono text-[10px] text-[#64748B]">
              Est. {formatRupiahSpaced(calc.thinkMonthlyCost)}/bln
            </p>
          </div>

          {/* Token Jawab */}
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="reply-token-slider" className="text-xs font-semibold text-[#0E7490]">
                Token Jawab
              </label>
              <span className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                {formatNum(replyTokens)}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Panjang balasan yang dikirim ke pelanggan
            </p>
            <input
              id="reply-token-slider"
              type="range"
              min={60}
              max={1000}
              step={20}
              value={replyTokens}
              onChange={(e) => setReplyTokens(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer accent-[#0E7490]"
            />
            <p className="mt-1 font-mono text-[10px] text-[#64748B]">
              Est. {formatRupiahSpaced(calc.replyMonthlyCost)}/bln
            </p>
          </div>
        </div>

        {/* Stacked Token Proportion Bar */}
        <div className="mt-3.5">
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
            <div
              className="bg-[#0F5C4D] transition-[width] duration-150"
              style={{ width: `${calc.readShare}%` }}
            />
            <div
              className="bg-[#D97706] transition-[width] duration-150"
              style={{ width: `${calc.thinkShare}%` }}
            />
            <div
              className="bg-[#0E7490] transition-[width] duration-150"
              style={{ width: `${calc.replyShare}%` }}
            />
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-xs bg-[#0F5C4D]" />
              Baca ({Math.round(calc.readShare)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-xs bg-[#D97706]" />
              Mikir ({Math.round(calc.thinkShare)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-xs bg-[#0E7490]" />
              Jawab ({Math.round(calc.replyShare)}%)
            </span>
          </div>
        </div>

        {/* 4 Summary Result Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#64748B]">Token per Jawaban</p>
            <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
              {formatNum(calc.tokensPerAnswer)}
            </p>
            <p className="mt-0.5 text-[10px] text-[#64748B]">
              {formatNum(readTokens)} + {formatNum(activeThinkTokens)} + {formatNum(replyTokens)}
            </p>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#64748B]">Total Token / Bulan</p>
            <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
              {formatMonthlyTokens(calc.totalMonthlyTokens)}
            </p>
            <p className="mt-0.5 text-[10px] text-[#64748B]">
              {formatNum(calc.monthlyCount)} chat/laporan × 30 hari
            </p>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <p className="text-[11px] font-medium text-[#64748B]">Perkiraan / Jawaban</p>
            <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
              {formatRupiahSpaced(Math.max(1, Math.round(calc.costPerAnswer)))}
            </p>
            <p className="mt-0.5 text-[10px] text-[#64748B]">Estimasi rata-rata 1 respon</p>
          </div>

          <div className={`rounded-lg border p-3.5 ${tier.accentBorder} ${tier.accentBg}`}>
            <p className={`text-[11px] font-semibold ${tier.accentText}`}>
              Estimasi Biaya / Bulan
            </p>
            <p className={`mt-1.5 font-mono text-xl font-bold tabular-nums ${tier.accentText}`}>
              {formatRupiahSpaced(Math.round(calc.totalMonthlyCost))}
            </p>
            <p className="mt-0.5 text-[10px] text-[#475569]">
              Perkiraan simulasi · kurs ref. Rp 16.000/USD
            </p>
          </div>
        </div>
      </div>

      {/* 3. Aturan Training AI Hemat Token */}
      <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
        <h3 className="text-sm font-semibold text-[#0F172A]">
          3. Aturan Training AI Hemat Token
        </h3>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Panduan standar agar jawaban AI tetap hangat, akurat, dan tidak boros token.
        </p>

        <div className="mt-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {/* Contoh Jawaban Ideal */}
          <div className="rounded-lg border border-[#C6DFD7] bg-[#EFF7F4] p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#0F5C4D]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Contoh Jawaban Ideal</span>
            </div>
            <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#1E293B]">
              <div className="rounded-md border border-[#DCECE6] bg-white p-2.5">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">
                  CS WhatsApp (Singkat & Hangat)
                </p>
                <p className="mt-1">
                  &ldquo;Halo Kak! Pesanan paket hampers masih tersedia dan siap dikirim hari ini.
                  Mau saya bantu catat untuk berapa box ya?&rdquo;
                </p>
              </div>
              <div className="rounded-md border border-[#DCECE6] bg-white p-2.5">
                <p className="text-[10px] font-semibold uppercase text-[#64748B]">
                  Laporan Harian Telegram
                </p>
                <p className="mt-1">
                  &ldquo;Omzet lunas 16 Des Rp 4.685.000 (2 pending Rp 1.255.000), pengeluaran
                  Rp 750.000. Prioritas hari ini: follow-up 2 transfer tertahan.&rdquo;
                </p>
              </div>
            </div>
          </div>

          {/* Pantangan Keras */}
          <div className="rounded-lg border border-[#F2C6C6] bg-[#FEF2F2] p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#991B1B]">
              <AlertOctagon className="h-4 w-4 shrink-0" />
              <span>Pantangan Keras</span>
            </div>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#7F1D1D]">
              <li className="rounded-md border border-[#F7D7D7] bg-white px-2.5 py-2">
                Jangan menempel seluruh buku SOP ribuan kata di setiap permintaan API.
              </li>
              <li className="rounded-md border border-[#F7D7D7] bg-white px-2.5 py-2">
                Jangan mengirim seluruh riwayat chat berminggu-minggu tanpa batas.
              </li>
              <li className="rounded-md border border-[#F7D7D7] bg-white px-2.5 py-2">
                Jangan memakai <strong>Model Mikir</strong> hanya untuk menjawab FAQ atau rekap rutin.
              </li>
              <li className="rounded-md border border-[#F7D7D7] bg-white px-2.5 py-2">
                Jangan mengarang angka omzet, stok, atau harga jika data sheet belum terbaca.
              </li>
            </ul>
          </div>
        </div>

        {/* 4 Trik Irit Token */}
        <div className="mt-3.5">
          <h4 className="mb-2 text-xs font-semibold text-[#0F172A]">4 Trik Irit Token</h4>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {SAVING_TRICKS.map((trick) => (
              <div
                key={trick.num}
                className="rounded-lg border border-[#E2E8F0] bg-white p-3"
              >
                <span className="font-mono text-[11px] font-bold text-[#0E7490]">{trick.num}</span>
                <p className="mt-1 text-xs font-bold text-[#0F172A]">{trick.title}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">{trick.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (embedded) {
    return innerContent;
  }

  const shellClass = transparentMode
    ? 'bg-[#EAEFF4]/62 border-white/60'
    : 'bg-[#E5EBF1]/94 border-white/70';

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      <button
        type="button"
        aria-label="Tutup Training & Estimator Token kembali ke tampilan 3D"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />
      <section
        aria-label="Training dan Estimator Token AI"
        className={`relative z-10 flex max-h-full w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] transition-colors duration-200 ${shellClass}`}
      >
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-[#CDD6E0] px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              Training & Estimator Token — {OFFICE_BRAND.company}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              Simulasi kelas model AI, perkiraan 3 komponen token, dan aturan hemat biaya bulanan
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLocalTransparent((v) => !v)}
              className={`h-9 whitespace-nowrap rounded-lg border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] ${
                transparentMode
                  ? 'border-[#11223A] bg-[#11223A] text-white'
                  : 'border-[#D4DCE5] bg-white/90 text-[#1E293B] hover:bg-white'
              }`}
            >
              {transparentMode ? 'Solid' : 'Transparan'}
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="h-9 whitespace-nowrap rounded-lg border border-[#D4DCE5] bg-white/90 px-3.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#11223A]"
              >
                Tutup ke 3D
              </button>
            )}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {innerContent}
        </div>
      </section>
    </div>
  );
}
