import { ExternalLink, RefreshCw, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ACTIVE_DIVISION, ACTIVE_DIVISIONS, OFFICE_BRAND, TOTAL_AI_AGENTS } from '../config/divisions';
import type {
  DailySummary,
  SheetDatasetResponse,
  TelegramTestResponse,
  TransactionFilter,
} from '../types/office';
import {
  formatDateShort,
  formatDateWithWeekday,
  formatRupiahSpaced,
} from '../utils/format';
import { buildTelegramReportMessage } from '../utils/metrics';
import { NumberCheckPage } from './NumberCheckPage';
import { TelegramPreviewModal } from './TelegramPreviewModal';
import { TokenEstimatorPanel } from './TokenEstimatorPanel';
import { VpsCheckPanel } from './VpsCheckPanel';

type PanelTab = 'ringkasan' | 'tim' | 'integrasi' | 'tes-baca' | 'training' | 'vps' | 'persiapan';

interface OperationalPanelProps {
  dataset: SheetDatasetResponse;
  availableDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  summary: DailySummary;
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  onOpenDivisionAgent?: (divisionId: string, agentId: string) => void;
  isSyncing: boolean;
  onCheckRevenue: () => void;
  onClose: () => void;
  telegramPreviewOpen: boolean;
  telegramSending: boolean;
  telegramResult: TelegramTestResponse | null;
  onTestTelegram: () => void;
  onCloseTelegramPreview: () => void;
}

const FILTER_OPTIONS: TransactionFilter[] = ['Semua', 'Lunas', 'Pending'];

export function OperationalPanel({
  dataset,
  availableDates,
  selectedDate,
  onSelectDate,
  summary,
  selectedAgentId,
  onSelectAgent,
  onOpenDivisionAgent,
  isSyncing,
  onCheckRevenue,
  onClose,
  telegramPreviewOpen,
  telegramSending,
  telegramResult,
  onTestTelegram,
  onCloseTelegramPreview,
}: OperationalPanelProps) {
  const [activeTab, setActiveTab] = useState<PanelTab>('ringkasan');
  const [transparentMode, setTransparentMode] = useState(false);
  const [filter, setFilter] = useState<TransactionFilter>('Semua');

  const daySales = useMemo(
    () => dataset.sales.filter((row) => row.date === selectedDate),
    [dataset.sales, selectedDate],
  );

  const filteredSales = useMemo(() => {
    if (filter === 'Semua') return daySales;
    return daySales.filter((row) => row.status === filter);
  }, [daySales, filter]);

  const dayExpenses = useMemo(
    () => dataset.expenses.filter((row) => row.date === selectedDate),
    [dataset.expenses, selectedDate],
  );

  const telegramMessage = useMemo(
    () => buildTelegramReportMessage(dataset, summary),
    [dataset, summary],
  );

  const isFallback = dataset.source === 'fallback';
  const formattedFullDate = formatDateWithWeekday(selectedDate);
  const picLabel = summary.pic || 'Admin Operasional';

  const prevCompareText = useMemo(() => {
    if (summary.prevDate && summary.prevRevenueTotal !== null && summary.vsPrevPct !== null) {
      const sign = summary.vsPrevPct > 0 ? '+' : '';
      return `${sign}${summary.vsPrevPct}% vs ${summary.prevDate} (${formatRupiahSpaced(summary.prevRevenueTotal)})`;
    }
    return 'Hari pertama pada rentang data aktif';
  }, [summary.prevDate, summary.prevRevenueTotal, summary.vsPrevPct]);

  const trxSubtitle = useMemo(() => {
    const qtyPart = `${summary.totalQty} unit terjual`;
    return summary.targetTransactions > 0
      ? `${qtyPart} · Target ${summary.targetTransactions} transaksi`
      : qtyPart;
  }, [summary.targetTransactions, summary.totalQty]);

  const surfaceShellClass = transparentMode
    ? 'bg-[#EAEFF4]/62 border-white/60'
    : 'bg-[#E5EBF1]/94 border-white/70';

  const cardSurfaceClass = transparentMode
    ? 'bg-white/72 border-white/70'
    : 'bg-[#F8FAFC] border-[#D8E0E8]';

  const bannerSurfaceClass = transparentMode
    ? 'bg-white/58 border-white/70'
    : 'bg-[#EDF2F7] border-[#D0D9E3]';

  const tabs: Array<{ id: PanelTab; label: string }> = [
    { id: 'ringkasan', label: 'Ringkasan & Transaksi Nyata' },
    { id: 'tim', label: `Tim Karyawan AI (${TOTAL_AI_AGENTS})` },
    { id: 'integrasi', label: 'Spreadsheet & Telegram' },
    { id: 'tes-baca', label: 'Tes Baca Angka' },
    { id: 'training', label: 'Training & Estimator Token' },
    { id: 'vps', label: 'Cek VPS 24 Jam' },
    { id: 'persiapan', label: 'Hal yang Perlu Disiapkan' },
  ];

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      {/* Subtle scrim click-outside to close back to 3D */}
      <button
        type="button"
        aria-label="Tutup panel kembali ke tampilan 3D"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />

      <section
        aria-label="Panel Kerja Divisi Operasional"
        className={`relative z-10 flex max-h-full w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] transition-colors duration-200 ${surfaceShellClass}`}
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              {ACTIVE_DIVISION.name} — {OFFICE_BRAND.company}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              {isFallback
                ? `Data cadangan / simulasi (${formattedFullDate} · ${selectedDate})`
                : `Data Nyata Google Spreadsheet (${formattedFullDate} · ${selectedDate})`}
              {summary.pic ? ` · PIC: ${picLabel}` : ''}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setTransparentMode((v) => !v)}
              className={`h-9 whitespace-nowrap rounded-lg border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] ${
                transparentMode
                  ? 'border-[#11223A] bg-[#11223A] text-white'
                  : 'border-[#D4DCE5] bg-white/90 text-[#1E293B] hover:bg-white'
              }`}
            >
              {transparentMode ? 'Solid' : 'Transparan'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 whitespace-nowrap rounded-lg border border-[#D4DCE5] bg-white/90 px-3.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-[#11223A]"
            >
              Tutup ke 3D
            </button>
          </div>
        </div>

        {/* Horizontal Navigation Tabs */}
        <div className="flex min-h-[44px] shrink-0 items-end gap-1 overflow-x-auto overflow-y-hidden border-b border-[#CDD6E0] px-4 sm:px-6">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-xs leading-normal font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-[13px] ${
                  active
                    ? 'bg-[#F8FAFC] text-[#111827] shadow-[0_-1px_0_rgba(255,255,255,0.9)]'
                    : 'text-[#475569] hover:text-[#111827]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Panel Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {activeTab === 'ringkasan' && (
            <div className="space-y-4">
              {/* Block 1: Connection banner + owner note + primary actions + date selector */}
              <div className={`rounded-xl border p-4 ${bannerSurfaceClass}`}>
                <p className="text-xs leading-relaxed text-[#334155] sm:text-[13px]">
                  {isFallback ? (
                    <>
                      <strong className="font-semibold text-[#92400E]">Data cadangan:</strong>{' '}
                      {dataset.reason ||
                        'Google Sheet publik belum terhubung atau masih kosong. Menampilkan data contoh simulasi.'}
                    </>
                  ) : (
                    <>
                      Tersambung langsung ke 3 tab Google Spreadsheet (
                      {OFFICE_BRAND.sheetTabs.join(', ')}) · Tanggal aktif:{' '}
                      <span className="font-medium text-[#1E293B]">
                        {formattedFullDate} ({selectedDate})
                      </span>
                      .
                    </>
                  )}
                </p>

                {summary.ownerNote && (
                  <p className="mt-1 text-xs text-[#1E293B] sm:text-[13px]">
                    <span className="font-semibold">Catatan Owner ({picLabel}):</span>{' '}
                    {summary.ownerNote}
                  </p>
                )}

                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={onCheckRevenue}
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#F1F5F9] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#11223A]"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      {isSyncing ? 'Memperbarui…' : 'Perbarui Data'}
                    </button>

                    <button
                      type="button"
                      disabled={telegramSending}
                      onClick={onTestTelegram}
                      className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#11223A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3354] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#11223A]"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {telegramSending ? 'Mengirim…' : 'Kirim ke Telegram Sekarang'}
                    </button>
                  </div>

                  {/* Date Picker */}
                  <div className="flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-[#E2E8F0]/70 p-0.5">
                    {availableDates.map((date) => {
                      const active = date === selectedDate;
                      return (
                        <button
                          key={date}
                          type="button"
                          onClick={() => onSelectDate(date)}
                          className={`h-8 whitespace-nowrap rounded-md px-2.5 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-xs ${
                            active
                              ? 'bg-white text-[#111827] shadow-xs'
                              : 'text-[#475569] hover:text-[#111827]'
                          }`}
                        >
                          {formatDateShort(date)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Optional 10-second Telegram Preview */}
              {telegramPreviewOpen && (
                <TelegramPreviewModal
                  message={telegramMessage}
                  sending={telegramSending}
                  result={telegramResult}
                  onClose={onCloseTelegramPreview}
                  onResend={onTestTelegram}
                />
              )}

              {/* Block 2: 4-column primary KPI row */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Total Omzet Hari Ini</p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(summary.revenueTotal)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {prevCompareText}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Total Lunas</p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(summary.revenuePaid)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {summary.paidCount} dari {summary.totalTransactions} transaksi sudah lunas
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Jumlah Transaksi</p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {summary.totalTransactions}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {trxSubtitle}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Pencapaian Target Harian</p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {summary.grossAchievementPct}%
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    Target {formatRupiahSpaced(summary.target)} · Kas Lunas{' '}
                    {summary.paidAchievementPct}%
                  </p>
                </div>
              </div>

              {/* Block 3: 3-column secondary KPI row */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">
                    Total Pending (Wajib Follow-Up)
                  </p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(summary.revenuePending)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {summary.pendingCount > 0
                      ? `${summary.pendingCount} pelanggan menunggu konfirmasi bayar`
                      : 'Tidak ada transaksi pending pada tanggal ini'}
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">
                    Pengeluaran Harian ({selectedDate})
                  </p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(summary.expenses)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {summary.expenseCount} pos dari tab Pengeluaran_Harian
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">
                    Selisih Omzet - Pengeluaran
                  </p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(summary.grossMinusExpenses)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    Arus kas lunas bersih: {formatRupiahSpaced(summary.netProfit)}
                  </p>
                </div>
              </div>

              {/* Transactions Table */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Daftar Transaksi ({selectedDate})
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      {filteredSales.length} transaksi ditampilkan · Filter status pembayaran
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-lg bg-[#E2E8F0] p-1">
                    {FILTER_OPTIONS.map((opt) => {
                      const active = filter === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setFilter(opt)}
                          className={`h-8 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] ${
                            active
                              ? 'bg-white text-[#0F172A] shadow-xs'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                  {filteredSales.length === 0 ? (
                    <div className="px-4 py-7 text-center text-sm text-[#64748B]">
                      Tidak ada transaksi berstatus {filter} pada tanggal {selectedDate}.
                    </div>
                  ) : (
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3.5 py-2.5 font-semibold">Jam / Channel</th>
                          <th className="px-3 py-2.5 font-semibold">Pelanggan</th>
                          <th className="px-3 py-2.5 font-semibold">Produk & Qty</th>
                          <th className="px-3 py-2.5 font-semibold">Metode</th>
                          <th className="px-3 py-2.5 font-semibold">Status</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2F7]">
                        {filteredSales.map((row) => (
                          <tr key={row.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-3.5 py-2.5 align-top whitespace-nowrap">
                              <div className="font-mono text-[11px] font-medium text-[#1E293B] tabular-nums">
                                {row.time || row.id}
                              </div>
                              <div className="text-[11px] text-[#64748B]">{row.channel}</div>
                            </td>
                            <td className="px-3 py-2.5 align-top">
                              <div className="font-medium text-[#0F172A]">{row.customer}</div>
                              {row.note && (
                                <div className="mt-0.5 text-[11px] text-[#64748B]">
                                  {row.note}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 align-top text-[#334155]">
                              {row.item}
                              {row.qty ? (
                                <span className="ml-1 font-mono text-[11px] text-[#64748B]">
                                  ({row.qty} unit)
                                </span>
                              ) : null}
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap text-[#475569]">
                              {row.paymentMethod}
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  row.status === 'Lunas' ? 'text-[#0F5C4D]' : 'text-[#B45309]'
                                }`}
                              >
                                {row.status}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right align-top font-mono font-semibold tabular-nums text-[#0F172A]">
                              {formatRupiahSpaced(row.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Daily Expenses Breakdown */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Rincian Pengeluaran Harian ({dayExpenses.length} pos)
                </h3>
                <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                  {dayExpenses.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[#64748B]">
                      Belum ada pengeluaran tercatat pada {selectedDate}.
                    </p>
                  ) : (
                    <table className="w-full min-w-[460px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3.5 py-2 font-semibold">Kategori</th>
                          <th className="px-3 py-2 font-semibold">Keterangan</th>
                          <th className="px-3 py-2 font-semibold">Status</th>
                          <th className="px-3.5 py-2 text-right font-semibold">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2F7]">
                        {dayExpenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-3.5 py-2 font-medium text-[#1E293B]">
                              {exp.category}
                            </td>
                            <td className="px-3 py-2 text-[#475569]">{exp.description}</td>
                            <td className="px-3 py-2 text-[#64748B]">
                              {exp.status || 'Tercatat'}
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono font-semibold tabular-nums text-[#B91C1C]">
                              {formatRupiahSpaced(exp.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tim' && (
            <div className="space-y-5">
              <div>
                <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                  {ACTIVE_DIVISION.name} ({ACTIVE_DIVISION.agents.length})
                </h3>
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                  {ACTIVE_DIVISION.agents.map((agent) => {
                    const isSelected = selectedAgentId === agent.id;
                    const summaryLine =
                      agent.id === 'raka'
                        ? `Total Omzet ${formatRupiahSpaced(summary.revenueTotal)} · Lunas ${formatRupiahSpaced(summary.revenuePaid)}`
                        : agent.id === 'dina'
                          ? `${summary.pendingCount} transaksi pending senilai ${formatRupiahSpaced(summary.revenuePending)}`
                          : `Jadwal laporan: ${OFFICE_BRAND.telegramSchedules.join(' & ')}`;

                    return (
                      <div
                        key={agent.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 ${cardSurfaceClass} ${
                          isSelected ? 'ring-2 ring-[#11223A]/25' : ''
                        }`}
                      >
                        <div>
                          <p className="text-xs font-medium text-[#64748B]">{agent.role}</p>
                          <h3 className="mt-0.5 text-base font-bold text-[#0F172A]">{agent.name}</h3>
                          <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                            {summaryLine}
                          </p>
                          <ul className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
                            {agent.capabilities.map((cap) => (
                              <li key={cap}>{cap}</li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectAgent(agent.id)}
                          className="mt-4 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#F1F5F9]"
                        >
                          Fokus Kamera ke {agent.name}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {ACTIVE_DIVISIONS.filter((div) => div.id !== ACTIVE_DIVISION.id).map((div) => (
                <div key={div.id}>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    {div.name} ({div.agents.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                    {div.agents.map((agent) => (
                      <div
                        key={agent.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 ${cardSurfaceClass}`}
                      >
                        <div>
                          <p className="text-xs font-medium text-[#64748B]">{agent.role}</p>
                          <h3 className="mt-0.5 text-base font-bold text-[#0F172A]">{agent.name}</h3>
                          <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                            {agent.shortTask}
                          </p>
                          <ul className="mt-3 space-y-1.5 border-t border-[#E2E8F0] pt-3 text-xs text-[#475569]">
                            {agent.capabilities.map((cap) => (
                              <li key={cap}>{cap}</li>
                            ))}
                          </ul>
                        </div>

                        {onOpenDivisionAgent && (
                          <button
                            type="button"
                            onClick={() => onOpenDivisionAgent(div.id, agent.id)}
                            className="mt-4 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#F1F5F9]"
                          >
                            Buka & Fokus ke {agent.name}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'integrasi' && (
            <div className="space-y-4">
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Status Koneksi Google Spreadsheet
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {isFallback
                        ? 'Sedang memakai data cadangan (simulasi)'
                        : 'Terhubung langsung ke Google Sheet publik'}
                    </p>
                  </div>
                  <a
                    href={dataset.sheetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                  >
                    Buka Google Sheet
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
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
                      {dataset.tabs.map((tab) => (
                        <tr key={tab.name}>
                          <td className="px-3.5 py-2.5 font-mono text-[12px] text-[#0F172A]">
                            {tab.name}
                          </td>
                          <td
                            className={`px-3 py-2.5 font-medium ${
                              tab.ok ? 'text-[#0F5C4D]' : 'text-[#92400E]'
                            }`}
                          >
                            {tab.ok ? 'Terbaca' : tab.error || 'Data contoh'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-[#334155]">
                            {tab.rowCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Laporan Telegram Otomatis
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Jadwal rutin: {OFFICE_BRAND.telegramSchedules.join(' & ')} · Pratinjau 10 detik
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={telegramSending}
                    onClick={onTestTelegram}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#11223A] px-3.5 text-xs font-semibold text-white hover:bg-[#1E3354] disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Kirim ke Telegram Sekarang
                  </button>
                </div>

                <div className="mt-3">
                  <TelegramPreviewModal
                    message={telegramMessage}
                    sending={telegramSending}
                    result={telegramResult}
                    onClose={() => {
                      onCloseTelegramPreview();
                    }}
                    onResend={onTestTelegram}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tes-baca' && (
            <NumberCheckPage
              embedded
              configuredSheetId={dataset.configuredSheetId ?? dataset.sheetId}
              defaultSheetId={dataset.defaultSheetId ?? OFFICE_BRAND.sheetId}
              isCustomSheetEnv={Boolean(dataset.isCustomSheetEnv)}
            />
          )}

          {activeTab === 'training' && (
            <TokenEstimatorPanel embedded transparentMode={transparentMode} />
          )}

          {activeTab === 'vps' && (
            <VpsCheckPanel embedded transparentMode={transparentMode} />
          )}

          {activeTab === 'persiapan' && (
            <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Hal yang Perlu Disiapkan untuk Operasional Penuh
              </h3>
              <ul className="mt-3 divide-y divide-[#E2E8F0] border-y border-[#E2E8F0] text-xs leading-relaxed text-[#334155]">
                <li className="py-3">
                  <strong className="text-[#0F172A]">01. Akses Google Spreadsheet & Env SHEET_ID:</strong>{' '}
                  ID sheet dapat diganti lewat variabel environment server{' '}
                  <span className="font-mono">SHEET_ID</span> (default memakai sheet asli Ayyagroup).
                  Pastikan sheet memiliki tab <span className="font-mono">Penjualan_Harian</span>,{' '}
                  <span className="font-mono">Target_Harian</span>, dan{' '}
                  <span className="font-mono">Pengeluaran_Harian</span> dengan akses lihat publik.
                </li>
                <li className="py-3">
                  <strong className="text-[#0F172A]">02. Pengiriman Telegram Nyata:</strong> Isi
                  variabel environment server{' '}
                  <span className="font-mono">TELEGRAM_BOT_TOKEN</span> (tanpa awalan{' '}
                  <span className="font-mono">bot</span>) dan{' '}
                  <span className="font-mono">TELEGRAM_CHAT_ID</span>. Agar tidak muncul error 403,
                  pastikan Anda sudah menekan <strong>Start</strong> (<span className="font-mono">/start</span>) pada
                  chat bot, atau masukkan bot ke grup/channel tujuan (jadikan Admin untuk channel).
                </li>
                <li className="py-3">
                  <strong className="text-[#0F172A]">03. Tambah Divisi Baru (Finance / CRM):</strong>{' '}
                  Daftarkan objek divisi baru pada{' '}
                  <span className="font-mono">src/config/divisions.ts</span> agar ruang ekspansi
                  kanan dapat langsung diisi tanpa merombak komponen inti.
                </li>
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
