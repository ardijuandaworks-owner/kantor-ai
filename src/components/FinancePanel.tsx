import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { ACTIVE_DIVISIONS, FINANCE_DIVISION, OFFICE_BRAND, TOTAL_AI_AGENTS } from '../config/divisions';
import type { FinanceSummary, SheetDatasetResponse } from '../types/office';
import {
  formatDateShort,
  formatDateWithWeekday,
  formatRupiahSpaced,
} from '../utils/format';

import { TokenEstimatorPanel } from './TokenEstimatorPanel';
import { VpsCheckPanel } from './VpsCheckPanel';

type FinanceTab = 'ringkasan' | 'tim' | 'training' | 'vps';

interface FinancePanelProps {
  dataset: SheetDatasetResponse;
  availableDates: string[];
  selectedDate: string;
  onSelectDate: (date: string) => void;
  finance: FinanceSummary;
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
  onOpenDivisionAgent?: (divisionId: string, agentId: string) => void;
  isSyncing: boolean;
  onRefreshData: () => void;
  onOpenOperasional: () => void;
  onClose: () => void;
}

export function FinancePanel({
  dataset,
  availableDates,
  selectedDate,
  onSelectDate,
  finance,
  selectedAgentId,
  onSelectAgent,
  onOpenDivisionAgent,
  isSyncing,
  onRefreshData,
  onOpenOperasional,
  onClose,
}: FinancePanelProps) {
  const [activeTab, setActiveTab] = useState<FinanceTab>('ringkasan');
  const [transparentMode, setTransparentMode] = useState(false);

  const isFallback = dataset.source === 'fallback';
  const formattedFullDate = formatDateWithWeekday(selectedDate);
  const alarm = finance.isAlarmActive;

  const surfaceShellClass = transparentMode
    ? 'bg-[#EAEFF4]/62 border-white/60'
    : 'bg-[#E5EBF1]/94 border-white/70';

  const cardSurfaceClass = transparentMode
    ? 'bg-white/74 border-white/70'
    : 'bg-[#F8FAFC] border-[#D8E0E8]';

  const bannerSurfaceClass = alarm
    ? transparentMode
      ? 'bg-[#FEF2F2]/88 border-[#FCA5A5]'
      : 'bg-[#FEF2F2] border-[#FCA5A5]'
    : transparentMode
      ? 'bg-white/60 border-white/70'
      : 'bg-[#EDF2F7] border-[#D0D9E3]';

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      {/* Click outside to close back to 3D */}
      <button
        type="button"
        aria-label="Tutup panel Divisi Finance kembali ke tampilan 3D"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />

      <section
        aria-label="Panel Kerja Divisi Finance"
        className={`relative z-10 flex max-h-full w-full max-w-[1040px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] transition-colors duration-200 ${surfaceShellClass}`}
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              {FINANCE_DIVISION.name} — {OFFICE_BRAND.company}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              {isFallback
                ? `Data cadangan / simulasi (${formattedFullDate} · ${selectedDate})`
                : `Tab Pengeluaran_Harian & Penjualan_Harian (${formattedFullDate} · ${selectedDate})`}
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

        {/* Navigation Tabs */}
        <div className="flex min-h-[44px] shrink-0 items-end gap-1 overflow-x-auto overflow-y-hidden border-b border-[#CDD6E0] px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('ringkasan')}
            className={`shrink-0 whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-xs leading-normal font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-[13px] ${
              activeTab === 'ringkasan'
                ? 'bg-[#F8FAFC] text-[#111827] shadow-[0_-1px_0_rgba(255,255,255,0.9)]'
                : 'text-[#475569] hover:text-[#111827]'
            }`}
          >
            Arus Kas & Rincian Biaya
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tim')}
            className={`shrink-0 whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-xs leading-normal font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-[13px] ${
              activeTab === 'tim'
                ? 'bg-[#F8FAFC] text-[#111827] shadow-[0_-1px_0_rgba(255,255,255,0.9)]'
                : 'text-[#475569] hover:text-[#111827]'
            }`}
          >
            Tim Karyawan AI ({TOTAL_AI_AGENTS})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('training')}
            className={`shrink-0 whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-xs leading-normal font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-[13px] ${
              activeTab === 'training'
                ? 'bg-[#F8FAFC] text-[#111827] shadow-[0_-1px_0_rgba(255,255,255,0.9)]'
                : 'text-[#475569] hover:text-[#111827]'
            }`}
          >
            Training & Estimator Token
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('vps')}
            className={`shrink-0 whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-xs leading-normal font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-[13px] ${
              activeTab === 'vps'
                ? 'bg-[#F8FAFC] text-[#111827] shadow-[0_-1px_0_rgba(255,255,255,0.9)]'
                : 'text-[#475569] hover:text-[#11223A]'
            }`}
          >
            Cek VPS 24 Jam
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {activeTab === 'ringkasan' && (
            <div className="space-y-4">
              {/* Block 1: Alarm / Status Banner + Date Selector + Actions */}
              <div className={`rounded-xl border p-4 ${bannerSurfaceClass}`}>
                <div className="flex items-start gap-2.5">
                  {alarm ? (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0F5C4D]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-bold sm:text-sm ${
                        alarm ? 'text-[#991B1B]' : 'text-[#0F172A]'
                      }`}
                    >
                      {alarm
                        ? `ALARM RASIO BIAYA: ${finance.expenseRatioToOmzetPct}% melewati batas ${finance.expenseRatioLimitPct}%`
                        : `Rasio biaya aman: ${finance.expenseRatioToOmzetPct}% dari total omzet (batas maksimal ${finance.expenseRatioLimitPct}%)`}
                    </p>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        alarm ? 'text-[#7F1D1D]' : 'text-[#475569]'
                      }`}
                    >
                      {isFallback
                        ? 'Menampilkan data cadangan simulasi karena Google Sheet publik belum terhubung. '
                        : 'Membaca data langsung dari tab Pengeluaran_Harian & Penjualan_Harian. '}
                      {finance.overLimitCount > 0
                        ? `${finance.overLimitCount} pos pengeluaran disorot merah karena melewati batas pos (> Rp 300.000 atau > ${finance.itemLimitSharePct}% total biaya hari ini).`
                        : 'Tidak ada pos pengeluaran individual yang melewati batas.'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={onRefreshData}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-[#F8FAFC] disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                      {isSyncing ? 'Memperbarui…' : 'Perbarui Data'}
                    </button>
                    <button
                      type="button"
                      onClick={onOpenOperasional}
                      className="inline-flex h-9 items-center rounded-lg bg-[#11223A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E3354]"
                    >
                      Lihat Divisi Operasional
                    </button>
                  </div>

                  {/* Date selector */}
                  <div className="flex items-center gap-1 rounded-lg bg-[#DCE4EC]/90 p-1">
                    {availableDates.map((d) => {
                      const active = d === selectedDate;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onSelectDate(d)}
                          className={`h-7 whitespace-nowrap rounded-md px-2.5 font-mono text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-white text-[#0F172A] shadow-xs'
                              : 'text-[#475569] hover:text-[#0F172A]'
                          }`}
                        >
                          {formatDateShort(d)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Block 2: 4 KPI Cards */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Kas Masuk Lunas</p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(finance.revenuePaid)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {finance.paidCount} dari {finance.totalTransactions} transaksi sudah lunas
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Total Pengeluaran</p>
                  <p className="mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums text-[#0F172A]">
                    {formatRupiahSpaced(finance.expenses)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    {finance.expenseItems.length} pos dari tab Pengeluaran_Harian
                  </p>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <p className="text-xs font-medium text-[#475569]">Estimasi Kas Bersih</p>
                  <p
                    className={`mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums ${
                      finance.netCash < 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
                    }`}
                  >
                    {formatRupiahSpaced(finance.netCash)}
                  </p>
                  <p className="mt-1.5 text-[11px] leading-snug text-[#64748B]">
                    Kas Lunas − Pengeluaran · Selisih omzet total: {formatRupiahSpaced(finance.grossMinusExpenses)}
                  </p>
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    alarm
                      ? 'border-[#EF4444] bg-[#FEF2F2]'
                      : cardSurfaceClass
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      alarm ? 'font-semibold text-[#991B1B]' : 'text-[#475569]'
                    }`}
                  >
                    Rasio Biaya / Alarm
                  </p>
                  <p
                    className={`mt-2 font-mono text-[22px] font-bold tracking-tight tabular-nums ${
                      alarm ? 'text-[#DC2626]' : 'text-[#0F5C4D]'
                    }`}
                  >
                    {finance.expenseRatioToOmzetPct}%
                  </p>
                  <p
                    className={`mt-1.5 text-[11px] leading-snug ${
                      alarm ? 'font-semibold text-[#B91C1C]' : 'text-[#64748B]'
                    }`}
                  >
                    {alarm
                      ? `ALARM: > ${finance.expenseRatioLimitPct}% omzet`
                      : `Aman (batas ${finance.expenseRatioLimitPct}%) · vs Lunas: ${finance.expenseRatioToPaidPct}%`}
                  </p>
                </div>
              </div>

              {/* Block 3: Tabel Rincian Tab Pengeluaran_Harian */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Rincian Pengeluaran_Harian ({selectedDate})
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Sorotan merah: nominal &gt; Rp 300.000 atau porsi &gt; {finance.itemLimitSharePct}% dari total biaya hari ini
                    </p>
                  </div>
                  {finance.overLimitCount > 0 && (
                    <span className="font-mono text-xs font-semibold text-[#B91C1C]">
                      {finance.overLimitCount} pos melewati batas
                    </span>
                  )}
                </div>

                <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                  {finance.expenseItems.length === 0 ? (
                    <p className="px-4 py-7 text-center text-xs text-[#64748B]">
                      Belum ada pengeluaran tercatat pada {selectedDate}.
                    </p>
                  ) : (
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3.5 py-2.5 font-semibold">ID / Kategori</th>
                          <th className="px-3 py-2.5 font-semibold">Keterangan</th>
                          <th className="px-3 py-2.5 font-semibold">Porsi Biaya</th>
                          <th className="px-3 py-2.5 font-semibold">Evaluasi Batas</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2F7]">
                        {finance.expenseItems.map((exp) => (
                          <tr
                            key={exp.id}
                            className={
                              exp.exceedsLimit
                                ? 'bg-[#FEF2F2] hover:bg-[#FEE2E2]/80'
                                : 'hover:bg-[#F8FAFC]'
                            }
                          >
                            <td className="px-3.5 py-2.5 align-top whitespace-nowrap">
                              <div
                                className={`font-semibold ${
                                  exp.exceedsLimit ? 'text-[#991B1B]' : 'text-[#0F172A]'
                                }`}
                              >
                                {exp.category}
                              </div>
                              <div className="font-mono text-[10px] text-[#64748B]">
                                {exp.id}
                              </div>
                            </td>
                            <td
                              className={`px-3 py-2.5 align-top ${
                                exp.exceedsLimit ? 'font-medium text-[#7F1D1D]' : 'text-[#334155]'
                              }`}
                            >
                              {exp.description}
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap font-mono tabular-nums text-[#475569]">
                              {exp.shareOfExpensesPct}% biaya
                              <span className="ml-1 text-[10px] text-[#64748B]">
                                ({exp.shareOfOmzetPct}% omzet)
                              </span>
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap">
                              {exp.exceedsLimit ? (
                                <span className="font-semibold text-[#DC2626]">
                                  Lewat batas ({exp.limitReason})
                                </span>
                              ) : (
                                <span className="font-medium text-[#0F5C4D]">Dalam batas</span>
                              )}
                            </td>
                            <td
                              className={`px-3.5 py-2.5 text-right align-top font-mono font-semibold tabular-nums ${
                                exp.exceedsLimit ? 'text-[#B91C1C]' : 'text-[#0F172A]'
                              }`}
                            >
                              {formatRupiahSpaced(exp.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Block 4: Daftar Piutang Pending (Mila) */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Daftar Piutang Pending — Pantauan Mila ({finance.pendingCount} transaksi)
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Total tertahan: {formatRupiahSpaced(finance.revenuePending)} dari tab Penjualan_Harian
                    </p>
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto rounded-lg border border-[#E2E8F0] bg-white">
                  {finance.pendingItems.length === 0 ? (
                    <p className="px-4 py-6 text-center text-xs text-[#64748B]">
                      Tidak ada piutang Pending pada tanggal {selectedDate}.
                    </p>
                  ) : (
                    <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3.5 py-2 font-semibold">Jam / ID</th>
                          <th className="px-3 py-2 font-semibold">Pelanggan</th>
                          <th className="px-3 py-2 font-semibold">Item</th>
                          <th className="px-3 py-2 font-semibold">Metode</th>
                          <th className="px-3.5 py-2 text-right font-semibold">Nominal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2F7]">
                        {finance.pendingItems.map((item) => (
                          <tr key={item.id} className="hover:bg-[#FFFBEB]">
                            <td className="px-3.5 py-2 font-mono text-[11px] text-[#334155]">
                              {item.time || item.id}
                            </td>
                            <td className="px-3 py-2 font-medium text-[#0F172A]">
                              {item.customer}
                            </td>
                            <td className="px-3 py-2 text-[#475569]">{item.item}</td>
                            <td className="px-3 py-2 text-[#64748B]">{item.paymentMethod}</td>
                            <td className="px-3.5 py-2 text-right font-mono font-semibold tabular-nums text-[#B45309]">
                              {formatRupiahSpaced(item.amount)}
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
                  {FINANCE_DIVISION.name} ({FINANCE_DIVISION.agents.length})
                </h3>
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {FINANCE_DIVISION.agents.map((agent) => {
                    const isSelected = selectedAgentId === agent.id;
                    const liveText =
                      agent.id === 'ardi'
                        ? `Kas Masuk ${formatRupiahSpaced(finance.revenuePaid)} · Biaya ${formatRupiahSpaced(finance.expenses)} · Bersih ${formatRupiahSpaced(finance.netCash)}`
                        : alarm
                          ? `ALARM: rasio biaya ${finance.expenseRatioToOmzetPct}% melewati 35% · ${finance.pendingCount} piutang pending`
                          : `Rasio biaya aman (${finance.expenseRatioToOmzetPct}% dari omzet) · ${finance.pendingCount} piutang pending`;

                    return (
                      <div
                        key={agent.id}
                        className={`flex flex-col justify-between rounded-xl border p-4 ${cardSurfaceClass} ${
                          isSelected ? 'ring-2 ring-[#0E7490]/35' : ''
                        } ${agent.id === 'mila' && alarm ? 'border-[#EF4444]' : ''}`}
                      >
                        <div>
                          <p className="text-xs font-medium text-[#64748B]">{agent.role}</p>
                          <h3 className="mt-0.5 text-base font-bold text-[#0F172A]">{agent.name}</h3>
                          <p
                            className={`mt-2 text-xs leading-relaxed ${
                              agent.id === 'mila' && alarm
                                ? 'font-semibold text-[#B91C1C]'
                                : 'text-[#334155]'
                            }`}
                          >
                            {liveText}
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

              {ACTIVE_DIVISIONS.filter((div) => div.id !== FINANCE_DIVISION.id).map((div) => (
                <div key={div.id}>
                  <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-[#475569]">
                    {div.name} ({div.agents.length})
                  </h3>
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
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

          {activeTab === 'training' && (
            <TokenEstimatorPanel embedded transparentMode={transparentMode} />
          )}

          {activeTab === 'vps' && (
            <VpsCheckPanel embedded transparentMode={transparentMode} />
          )}
        </div>
      </section>
    </div>
  );
}
