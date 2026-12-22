import { Check, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEC16_BENCHMARK, OFFICE_BRAND } from '../config/divisions';
import type { SheetVerifyResponse } from '../types/office';
import { formatDateShort, formatDateWithWeekday, formatRupiahSpaced, formatWibTime } from '../utils/format';

interface NumberCheckPageProps {
  configuredSheetId?: string;
  defaultSheetId?: string;
  isCustomSheetEnv?: boolean;
  embedded?: boolean;
  onClose?: () => void;
}

const SHEET_ID_PATTERN = /^[a-zA-Z0-9_-]{20,80}$/;

export function NumberCheckPage({
  configuredSheetId = OFFICE_BRAND.sheetId,
  defaultSheetId = OFFICE_BRAND.sheetId,
  isCustomSheetEnv = false,
  embedded = false,
  onClose,
}: NumberCheckPageProps) {
  const [sheetInput, setSheetInput] = useState(configuredSheetId);
  const [selectedDate, setSelectedDate] = useState(DEC16_BENCHMARK.date);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SheetVerifyResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runVerify = useCallback(async (targetId: string) => {
    const trimmed = targetId.trim();
    if (!SHEET_ID_PATTERN.test(trimmed)) {
      setErrorMsg('Format ID Google Sheet tidak valid (gunakan 20–80 karakter huruf, angka, "_" atau "-").');
      setResult(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/sheet-verify?sheetId=${encodeURIComponent(trimmed)}`, {
        cache: 'no-store',
      });
      const data = (await res.json()) as SheetVerifyResponse;
      if (!res.ok || !data.ok || data.source !== 'google_sheet') {
        setResult(data);
        setErrorMsg(
          data.error ||
            'Sheet terpilih belum dapat dibaca atau tidak berisi data. Tidak ada data cadangan yang ditampilkan.',
        );
        return;
      }
      setResult(data);
      if (data.dates.includes(DEC16_BENCHMARK.date)) {
        setSelectedDate(DEC16_BENCHMARK.date);
      } else if (data.dates.length > 0) {
        setSelectedDate(data.dates[data.dates.length - 1]);
      }
    } catch {
      setResult(null);
      setErrorMsg('Gagal menghubungi server untuk membaca Google Sheet asli.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void runVerify(configuredSheetId);
  }, [configuredSheetId, runVerify]);

  const activeStats = useMemo(
    () => result?.byDate.find((d) => d.date === selectedDate) ?? null,
    [result, selectedDate],
  );

  const benchmarkChecks = useMemo(() => {
    if (!activeStats || activeStats.date !== DEC16_BENCHMARK.date) return [];
    return [
      {
        label: 'Total Omzet',
        expected: formatRupiahSpaced(DEC16_BENCHMARK.totalOmzet),
        actual: formatRupiahSpaced(activeStats.totalOmzet),
        match: activeStats.totalOmzet === DEC16_BENCHMARK.totalOmzet,
      },
      {
        label: 'Total Lunas',
        expected: formatRupiahSpaced(DEC16_BENCHMARK.lunas),
        actual: formatRupiahSpaced(activeStats.lunas),
        match: activeStats.lunas === DEC16_BENCHMARK.lunas,
      },
      {
        label: 'Total Pending',
        expected: formatRupiahSpaced(DEC16_BENCHMARK.pending),
        actual: formatRupiahSpaced(activeStats.pending),
        match: activeStats.pending === DEC16_BENCHMARK.pending,
      },
      {
        label: 'Jumlah Transaksi Pending',
        expected: `${DEC16_BENCHMARK.pendingCount} transaksi`,
        actual: `${activeStats.pendingCount} transaksi`,
        match: activeStats.pendingCount === DEC16_BENCHMARK.pendingCount,
      },
      {
        label: 'Total Pengeluaran',
        expected: formatRupiahSpaced(DEC16_BENCHMARK.totalExpenses),
        actual: formatRupiahSpaced(activeStats.totalExpenses),
        match: activeStats.totalExpenses === DEC16_BENCHMARK.totalExpenses,
      },
    ];
  }, [activeStats]);

  const allBenchmarkMatch =
    benchmarkChecks.length > 0 && benchmarkChecks.every((item) => item.match);

  const content = (
    <div className="space-y-4">
      {/* Control Banner */}
      <div className="rounded-xl border border-[#D0D9E3] bg-[#EDF2F7] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-[#334155]">
            <span className="font-semibold text-[#0F172A]">Env SHEET_ID aktif:</span>{' '}
            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-[#0F172A]">
              {configuredSheetId}
            </code>{' '}
            <span className="text-[#64748B]">
              ({isCustomSheetEnv ? 'diatur lewat env SHEET_ID' : 'default sheet asli'})
            </span>
          </div>
          {result?.sheetUrl && (
            <a
              href={result.sheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#11223A] underline underline-offset-2 hover:opacity-80"
            >
              Buka Sheet Terpilih
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        <p className="mt-1.5 text-xs text-[#475569]">
          Halaman ini hanya membaca data asli langsung dari Google Sheet (bukan data cadangan)
          dan tidak pernah mengubah isi sheet asli.
        </p>

        {/* Sheet Selector Presets + Input */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setSheetInput(defaultSheetId);
              void runVerify(defaultSheetId);
            }}
            className={`h-9 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
              sheetInput.trim() === defaultSheetId
                ? 'border-[#11223A] bg-[#11223A] text-white'
                : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
            }`}
          >
            Sheet Asli (Default)
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setSheetInput(OFFICE_BRAND.dummyTestSheetId);
              void runVerify(OFFICE_BRAND.dummyTestSheetId);
            }}
            className={`h-9 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
              sheetInput.trim() === OFFICE_BRAND.dummyTestSheetId
                ? 'border-[#11223A] bg-[#11223A] text-white'
                : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
            }`}
          >
            Sheet Dummy Uji
          </button>

          {isCustomSheetEnv && configuredSheetId !== defaultSheetId && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setSheetInput(configuredSheetId);
                void runVerify(configuredSheetId);
              }}
              className={`h-9 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors ${
                sheetInput.trim() === configuredSheetId
                  ? 'border-[#11223A] bg-[#11223A] text-white'
                  : 'border-[#CBD5E1] bg-white text-[#1E293B] hover:bg-[#F8FAFC]'
              }`}
            >
              Sheet Env (SHEET_ID)
            </button>
          )}
        </div>

        <form
          className="mt-2.5 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void runVerify(sheetInput);
          }}
        >
          <input
            type="text"
            value={sheetInput}
            onChange={(e) => setSheetInput(e.target.value)}
            placeholder="Masukkan ID Google Sheet publik"
            aria-label="ID Google Sheet"
            className="h-9 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs text-[#0F172A] focus-visible:outline-2 focus-visible:outline-[#11223A]"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#11223A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3354] disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Membaca Sheet…' : 'Baca Angka Asli'}
          </button>
        </form>
      </div>

      {/* Live Error Notice (No fallback data) */}
      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] p-3.5 text-xs text-[#8A1C1C]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Gagal membaca data asli</p>
            <p className="mt-0.5">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Row Counts per Tab */}
      {result && (
        <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#0F172A]">Jumlah Baris per Tab</h3>
              <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                Sheet: {result.sheetId} · Dicek {formatWibTime(result.checkedAt)}
              </p>
            </div>
            <span className="text-xs font-medium text-[#475569]">
              Sumber: {result.source === 'google_sheet' ? 'Google Sheet Asli' : 'Gagal Dibaca'}
            </span>
          </div>

          <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                  <th className="px-3.5 py-2 font-semibold">Nama Tab</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3.5 py-2 text-right font-semibold">Jumlah Baris</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {result.tabs.map((tab) => (
                  <tr key={tab.name}>
                    <td className="px-3.5 py-2.5 font-mono text-[12px] text-[#0F172A]">
                      {tab.name}
                    </td>
                    <td
                      className={`px-3 py-2.5 font-medium ${
                        tab.ok ? 'text-[#0F5C4D]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {tab.ok ? 'Terbaca dari sheet asli' : tab.error || 'Tidak terbaca'}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono font-semibold tabular-nums text-[#0F172A]">
                      {tab.rowCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Selected Date Figures from REAL Sheet */}
      {result && result.ok && result.dates.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-[#334155]">
              Pilih tanggal bacaan:{' '}
              <span className="font-semibold text-[#0F172A]">
                {formatDateWithWeekday(selectedDate)} ({selectedDate})
              </span>
            </div>
            <div className="flex flex-wrap gap-1 rounded-lg border border-[#CBD5E1] bg-[#E2E8F0]/70 p-0.5">
              {result.dates.map((dt) => {
                const active = dt === selectedDate;
                return (
                  <button
                    key={dt}
                    type="button"
                    onClick={() => setSelectedDate(dt)}
                    className={`h-8 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-white text-[#0F172A] shadow-xs'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {formatDateShort(dt)}
                  </button>
                );
              })}
            </div>
          </div>

          {activeStats && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-[#475569]">Total Omzet</p>
                <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
                  {formatRupiahSpaced(activeStats.totalOmzet)}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {activeStats.totalTransactions} transaksi · {activeStats.totalQty} unit
                </p>
              </div>

              <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-[#475569]">Lunas</p>
                <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F5C4D]">
                  {formatRupiahSpaced(activeStats.lunas)}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {activeStats.paidCount} transaksi lunas
                </p>
              </div>

              <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-[#475569]">Pending</p>
                <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#B45309]">
                  {formatRupiahSpaced(activeStats.pending)}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Menunggu konfirmasi</p>
              </div>

              <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-[#475569]">Transaksi Pending</p>
                <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
                  {activeStats.pendingCount}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">Jumlah transaksi tertahan</p>
              </div>

              <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-[#475569]">Total Pengeluaran</p>
                <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#B91C1C]">
                  {formatRupiahSpaced(activeStats.totalExpenses)}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B]">
                  {activeStats.expenseCount} pos biaya
                </p>
              </div>
            </div>
          )}

          {/* Benchmark Comparison for 16 Des 2026 */}
          {benchmarkChecks.length > 0 && (
            <div className="rounded-xl border border-[#D8E0E8] bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Verifikasi Acuan 16 Desember 2026
                </h3>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    allBenchmarkMatch ? 'text-[#0F5C4D]' : 'text-[#B45309]'
                  }`}
                >
                  {allBenchmarkMatch && <Check className="h-3.5 w-3.5" />}
                  {allBenchmarkMatch ? 'Seluruh angka cocok 100%' : 'Ada selisih angka'}
                </span>
              </div>

              <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                      <th className="px-3.5 py-2 font-semibold">Indikator</th>
                      <th className="px-3 py-2 font-semibold">Acuan</th>
                      <th className="px-3 py-2 font-semibold">Hasil Baca Asli</th>
                      <th className="px-3.5 py-2 text-right font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2F7]">
                    {benchmarkChecks.map((row) => (
                      <tr key={row.label}>
                        <td className="px-3.5 py-2 font-medium text-[#0F172A]">{row.label}</td>
                        <td className="px-3 py-2 font-mono tabular-nums text-[#475569]">
                          {row.expected}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold tabular-nums text-[#0F172A]">
                          {row.actual}
                        </td>
                        <td
                          className={`px-3.5 py-2 text-right font-semibold ${
                            row.match ? 'text-[#0F5C4D]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {row.match ? 'Cocok' : 'Selisih'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      <button
        type="button"
        aria-label="Tutup Tes Baca Angka"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />
      <section
        aria-label="Tes Baca Angka Google Sheet"
        className="relative z-10 flex max-h-full w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border border-white/70 bg-[#E5EBF1]/94 shadow-[0_18px_50px_rgba(15,23,42,0.18)]"
      >
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-[#CDD6E0] px-4 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              Tes Baca Angka — Google Sheet Asli
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              Bab 1.5 Sheet ke Telegram · Verifikasi langsung baris per tab dan nominal tanpa data cadangan
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-9 whitespace-nowrap rounded-lg border border-[#D4DCE5] bg-white/90 px-3.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-white"
            >
              Tutup ke 3D
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{content}</div>
      </section>
    </div>
  );
}
