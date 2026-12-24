import { Calculator, ChevronDown, ChevronUp, RotateCcw, Server, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CrmPanel } from './components/CrmPanel';
import { FinancePanel } from './components/FinancePanel';
import { MarketingPanel } from './components/MarketingPanel';
import { NumberCheckPage } from './components/NumberCheckPage';
import { OfficeViewport, type OfficeViewportHandle } from './components/OfficeViewport';
import { OperationalPanel } from './components/OperationalPanel';
import { TokenEstimatorPanel } from './components/TokenEstimatorPanel';
import { VpsCheckPanel } from './components/VpsCheckPanel';
import {
  ACTIVE_DIVISION,
  ACTIVE_DIVISIONS,
  CRM_DIVISION,
  FINANCE_DIVISION,
  MARKETING_DIVISION,
  OFFICE_BRAND,
  TOTAL_AI_AGENTS,
} from './config/divisions';
import { INITIAL_CRM_BOARD_STATS } from './data/crmSeed';
import { buildFallbackDataset } from './data/fallbackData';
import type { InteractiveTargetInfo } from './three/buildOfficeScene';
import type { CrmBoardStats } from './types/crm';
import type { MarketingBoardStats } from './types/marketing';
import type { SheetDatasetResponse, TelegramTestResponse, TimeOfDayPreset } from './types/office';
import { getTimeOfDayPresetForWib } from './utils/format';
import {
  buildTelegramReportMessage,
  computeAllDailySummaries,
  computeDailySummary,
  computeFinanceSummary,
  getAvailableDates,
} from './utils/metrics';

type ActivePanel =
  | 'none'
  | 'operasional'
  | 'finance'
  | 'marketing'
  | 'crm'
  | 'tes-baca'
  | 'training'
  | 'vps';

const TIME_PRESETS: Array<{ id: TimeOfDayPreset; label: string; rangeLabel: string }> = [
  { id: 'pagi', label: 'Pagi', rangeLabel: '05.00–10.59 WIB' },
  { id: 'siang', label: 'Siang', rangeLabel: '11.00–14.59 WIB' },
  { id: 'sore', label: 'Sore', rangeLabel: '15.00–17.59 WIB' },
  { id: 'malam', label: 'Malam', rangeLabel: '18.00–04.59 WIB' },
];

export default function App() {
  const viewportRef = useRef<OfficeViewportHandle | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const [dataset, setDataset] = useState<SheetDatasetResponse>(() =>
    buildFallbackDataset('Memeriksa koneksi ke Google Sheet publik…'),
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>('2026-12-16');
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayPreset>(() => getTimeOfDayPresetForWib());
  const [autoTimeEnabled, setAutoTimeEnabled] = useState(true);
  const [divisionMenuOpen, setDivisionMenuOpen] = useState(false);

  const [telegramPreviewOpen, setTelegramPreviewOpen] = useState(false);
  const [telegramSending, setTelegramSending] = useState(false);
  const [telegramResult, setTelegramResult] = useState<TelegramTestResponse | null>(null);
  const [marketingStats, setMarketingStats] = useState<MarketingBoardStats>({
    brandName: 'Dapur Sambal Nusantara',
    productName: 'Sambal Cumi Asin',
    photosReady: 5,
    clipsReady: 0,
    mergedReady: false,
    dailyTarget: 2,
    approvedToday: 0,
    pendingAcc: 0,
  });
  const [crmStats, setCrmStats] = useState<CrmBoardStats>(INITIAL_CRM_BOARD_STATS);

  const availableDates = useMemo(() => getAvailableDates(dataset), [dataset]);
  const allSummaries = useMemo(() => computeAllDailySummaries(dataset), [dataset]);
  const selectedSummary = useMemo(
    () => computeDailySummary(dataset, selectedDate),
    [dataset, selectedDate],
  );
  const financeSummary = useMemo(
    () => computeFinanceSummary(dataset, selectedDate),
    [dataset, selectedDate],
  );

  const fetchSheetData = useCallback(async () => {
    setIsSyncing(true);
    try {
      const response = await fetch('/api/sheet-data', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error(`Status server ${response.status}`);
      }
      const data = (await response.json()) as SheetDatasetResponse;
      if (
        data.source === 'google_sheet' &&
        (data.sales.length > 0 || data.targets.length > 0 || data.expenses.length > 0)
      ) {
        setDataset(data);
        const dates = getAvailableDates(data);
        setSelectedDate((prev) =>
          dates.includes(prev) ? prev : dates[dates.length - 1] ?? '2026-12-16',
        );
      } else {
        setDataset(
          buildFallbackDataset(
            data.reason ||
              'Google Sheet publik belum berisi data atau belum terbuka untuk akses publik. Menampilkan data contoh 14–16 Desember 2026.',
          ),
        );
      }
    } catch {
      setDataset(
        buildFallbackDataset(
          'Tidak dapat terhubung ke layanan Google Sheet saat ini. Menampilkan data contoh 14–16 Desember 2026.',
        ),
      );
    } finally {
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    void fetchSheetData();
  }, [fetchSheetData]);

  // Sinkronisasi otomatis tab Pagi/Siang/Sore/Malam mengikuti jam WIB selama tidak diubah manual
  useEffect(() => {
    if (!autoTimeEnabled) return;
    const syncPreset = () => {
      const next = getTimeOfDayPresetForWib();
      setTimeOfDay((prev) => (prev === next ? prev : next));
    };
    syncPreset();
    const timer = window.setInterval(syncPreset, 30_000);
    return () => window.clearInterval(timer);
  }, [autoTimeEnabled]);

  useEffect(() => {
    if (!divisionMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDivisionMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDivisionMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [divisionMenuOpen]);

  const openOperasional = useCallback((agentId?: string) => {
    setDivisionMenuOpen(false);
    setActivePanel('operasional');
    if (agentId) {
      setSelectedAgentId(agentId);
      const agent = ACTIVE_DIVISION.agents.find((a) => a.id === agentId);
      if (agent) {
        viewportRef.current?.focusCamera(agent.focusCamera);
      }
    } else {
      setSelectedAgentId(null);
      viewportRef.current?.focusCamera(ACTIVE_DIVISION.cameraFocus);
    }
  }, []);

  const openFinance = useCallback((agentId?: string) => {
    setDivisionMenuOpen(false);
    setActivePanel('finance');
    if (agentId) {
      setSelectedAgentId(agentId);
      const agent = FINANCE_DIVISION.agents.find((a) => a.id === agentId);
      if (agent) {
        viewportRef.current?.focusCamera(agent.focusCamera);
      }
    } else {
      setSelectedAgentId(null);
      viewportRef.current?.focusCamera(FINANCE_DIVISION.cameraFocus);
    }
  }, []);

  const openMarketing = useCallback((agentId?: string) => {
    setDivisionMenuOpen(false);
    setActivePanel('marketing');
    if (agentId) {
      setSelectedAgentId(agentId);
      const agent = MARKETING_DIVISION.agents.find((a) => a.id === agentId);
      if (agent) {
        viewportRef.current?.focusCamera(agent.focusCamera);
      }
    } else {
      setSelectedAgentId(null);
      viewportRef.current?.focusCamera(MARKETING_DIVISION.cameraFocus);
    }
  }, []);

  const openCrm = useCallback((agentId?: string) => {
    setDivisionMenuOpen(false);
    setActivePanel('crm');
    if (agentId) {
      setSelectedAgentId(agentId);
      const agent = CRM_DIVISION.agents.find((a) => a.id === agentId);
      if (agent) {
        viewportRef.current?.focusCamera(agent.focusCamera);
      }
    } else {
      setSelectedAgentId(null);
      viewportRef.current?.focusCamera(CRM_DIVISION.cameraFocus);
    }
  }, []);

  const handleSelectTarget = useCallback(
    (target: InteractiveTargetInfo) => {
      if (target.divisionId === CRM_DIVISION.id) {
        openCrm(target.kind === 'agent' ? target.agentId : undefined);
      } else if (target.divisionId === MARKETING_DIVISION.id) {
        openMarketing(target.kind === 'agent' ? target.agentId : undefined);
      } else if (target.divisionId === FINANCE_DIVISION.id) {
        openFinance(target.kind === 'agent' ? target.agentId : undefined);
      } else if (target.kind === 'agent' && target.agentId) {
        openOperasional(target.agentId);
      } else {
        openOperasional();
      }
    },
    [openCrm, openFinance, openMarketing, openOperasional],
  );

  const handleClosePanel = useCallback(() => {
    setActivePanel('none');
    setSelectedAgentId(null);
  }, []);

  const handleResetCamera = useCallback(() => {
    setDivisionMenuOpen(false);
    setActivePanel('none');
    setSelectedAgentId(null);
    viewportRef.current?.resetCamera();
  }, []);

  const handleTestTelegram = useCallback(async () => {
    setTelegramPreviewOpen(true);
    setTelegramSending(true);
    setTelegramResult(null);

    const message = buildTelegramReportMessage(dataset, selectedSummary);
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const payload = (await res.json()) as TelegramTestResponse;
      setTelegramResult(payload);
    } catch {
      setTelegramResult({
        ok: true,
        mode: 'simulation',
        sentAt: new Date().toISOString(),
        message: 'Mode simulasi: menampilkan pratinjau laporan Telegram 10 detik secara lokal.',
      });
    } finally {
      setTelegramSending(false);
    }
  }, [dataset, selectedSummary]);

  const panelOpen = activePanel !== 'none';

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#EFEBE3] text-[#1D2421]">
      {/* Clean Single-Row Top Bar matching reference layout */}
      <header className="relative z-20 flex h-14 items-center justify-between gap-4 border-b border-[#CFD8E2] bg-[#E8EEF3]/92 px-4 sm:gap-8 sm:px-6">
        <button
          type="button"
          onClick={handleResetCamera}
          className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-[#0F172A] hover:text-[#11223A] focus-visible:outline-2 focus-visible:outline-[#11223A]"
        >
          {OFFICE_BRAND.shortTitle}
        </button>

        {/* Pagi / Siang / Sore / Malam Lighting Selector */}
        <div
          role="group"
          aria-label="Pengaturan waktu pencahayaan"
          className="hidden items-center gap-1 rounded-lg bg-[#D7E0E9]/85 p-1 sm:flex"
        >
          {TIME_PRESETS.map((preset) => {
            const active = timeOfDay === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={`${preset.label} (${preset.rangeLabel})`}
                onClick={() => {
                  setAutoTimeEnabled(false);
                  setTimeOfDay(preset.id);
                }}
                className={`h-8 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div ref={dropdownRef} className="relative shrink-0">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={divisionMenuOpen}
            onClick={() => setDivisionMenuOpen((v) => !v)}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#11223A] sm:text-sm ${
              panelOpen || divisionMenuOpen
                ? 'border border-[#CFD8E2] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                : 'bg-[#11223A] text-white hover:bg-[#1E3354]'
            }`}
          >
            <span>All Divisi</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-150 ${
                divisionMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {divisionMenuOpen && (
            <div
              role="menu"
              aria-label="Pilih divisi kantor"
              className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-[#D4DCE5] bg-white/95 py-1.5 shadow-[0_14px_34px_rgba(15,23,42,0.16)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={handleResetCamera}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'none' ? 'bg-[#F8FAFC] font-semibold text-[#0F172A]' : 'text-[#334155]'
                }`}
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">Semua Ruangan (3D)</div>
                  <div className="text-[11px] text-[#64748B]">
                    {TOTAL_AI_AGENTS} Karyawan AI · {ACTIVE_DIVISIONS.length} divisi aktif
                  </div>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => openOperasional()}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'operasional' ? 'bg-[#F0F7F5] text-[#0F5C4D]' : 'text-[#334155]'
                }`}
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">Divisi Operasional</div>
                  <div className="text-[11px] text-[#64748B]">Raka · Dina · Sinta</div>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => openFinance()}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'finance' ? 'bg-[#ECF8FA] text-[#0E7490]' : 'text-[#334155]'
                }`}
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">Divisi Finance</div>
                  <div className="text-[11px] text-[#64748B]">Ardi · Mila · Arus kas & alarm</div>
                </div>
                <span
                  className={`font-mono text-[11px] font-bold tabular-nums ${
                    financeSummary.isAlarmActive ? 'text-[#DC2626]' : 'text-[#0E7490]'
                  }`}
                >
                  {financeSummary.expenseRatioToOmzetPct}%
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => openMarketing()}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'marketing' ? 'bg-[#FFF7ED] text-[#9A3412]' : 'text-[#334155]'
                }`}
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">Divisi Marketing</div>
                  <div className="text-[11px] text-[#64748B]">Nadia · Reno · AI Sosmed</div>
                </div>
                <span className="font-mono text-[11px] font-bold tabular-nums text-[#C2410C]">
                  {marketingStats.photosReady}/5
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => openCrm()}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'crm' ? 'bg-[#F0FDFA] text-[#0F766E]' : 'text-[#334155]'
                }`}
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">Divisi CRM</div>
                  <div className="text-[11px] text-[#64748B]">Tari · Budi · 3 Pengaman WA</div>
                </div>
                <span className="font-mono text-[11px] font-bold tabular-nums text-[#0F766E]">
                  {crmStats.safeguardsActiveCount}/3
                </span>
              </button>

              <div className="my-1 border-t border-[#E2E8F0]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDivisionMenuOpen(false);
                  setActivePanel('training');
                }}
                className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'training' ? 'bg-[#ECF8FA] text-[#0E7490]' : 'text-[#475569]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Training & Estimator Token</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDivisionMenuOpen(false);
                  setActivePanel('vps');
                }}
                className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'vps' ? 'bg-[#ECFDF5] text-[#047857]' : 'text-[#475569]'
                }`}
              >
                <Server className="h-3.5 w-3.5" />
                <span>Cek VPS 24 Jam</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setDivisionMenuOpen(false);
                  setActivePanel('tes-baca');
                }}
                className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium transition-colors hover:bg-[#F1F5F9] ${
                  activePanel === 'tes-baca' ? 'text-[#11223A]' : 'text-[#475569]'
                }`}
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>Tes Baca Angka</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Full Unobstructed 3D Isometric Office Viewport */}
      <main className="relative h-[calc(100dvh-3.5rem)] w-full">
        <OfficeViewport
          ref={viewportRef}
          summaries={allSummaries}
          selectedSummary={selectedSummary}
          financeSummary={financeSummary}
          marketingStats={marketingStats}
          crmStats={crmStats}
          source={dataset.source}
          selectedAgentId={selectedAgentId}
          timeOfDay={timeOfDay}
          onSelectTarget={handleSelectTarget}
        />

        {/* Quiet Top-Left Scene Caption (no pills, no telemetry dots) */}
        <div className="pointer-events-none absolute left-4 top-4 z-10 sm:left-6 sm:top-5">
          <h1 className="text-lg font-semibold tracking-tight text-[#1D2421] sm:text-xl">
            {OFFICE_BRAND.title}
          </h1>
          <p className="mt-0.5 text-xs text-[#52605A]">
            {dataset.source === 'google_sheet' ? 'Google Sheet Publik' : 'Data cadangan'}
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            Klik meja atau avatar untuk membuka panel
          </p>
        </div>

        {/* Collapsible Bottom Control Dock (hidden cleanly when drawer is open on mobile) */}
        <div
          className={`absolute bottom-4 left-1/2 z-10 -translate-x-1/2 transition-transform duration-200 ${
            panelOpen ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex flex-col items-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              aria-label={dockCollapsed ? 'Tampilkan kontrol kamera' : 'Sembunyikan kontrol kamera'}
              className="mb-1 inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-t-lg border border-b-0 border-[#DCD5C9] bg-[#FAF8F4] px-3 text-[11px] font-medium text-[#52605A] hover:text-[#1D2421]"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Tampilkan Kontrol
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Sembunyikan
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div className="flex max-w-[94vw] items-center gap-2 rounded-xl border border-[#DCD5C9] bg-[#FAF8F4] px-3 py-2 shadow-sm">
                <button
                  type="button"
                  onClick={() => viewportRef.current?.zoomBy(0.82)}
                  aria-label="Perbesar tampilan kantor"
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 text-xs font-medium text-[#1D2421] transition-colors hover:bg-[#F0ECE4] focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Perbesar</span>
                </button>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.zoomBy(1.22)}
                  aria-label="Perkecil tampilan kantor"
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 text-xs font-medium text-[#1D2421] transition-colors hover:bg-[#F0ECE4] focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Perkecil</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 text-xs font-medium text-[#1D2421] transition-colors hover:bg-[#F0ECE4] focus-visible:outline-2 focus-visible:outline-[#11223A]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Kamera
                </button>

                <span
                  aria-hidden="true"
                  className="h-5 w-px bg-[#DCD5C9]"
                />
                <button
                  type="button"
                  onClick={() => setActivePanel('tes-baca')}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#11223A] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1E3354] focus-visible:outline-2 focus-visible:outline-[#11223A]"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  Tes Baca Angka
                </button>

                <span
                  aria-hidden="true"
                  className="hidden h-5 w-px bg-[#DCD5C9] sm:inline-block"
                />
                <span className="hidden whitespace-nowrap text-xs text-[#52605A] sm:inline">
                  Seret untuk putar · Gulir untuk zoom
                </span>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Slide-over / Mobile Bottom-Sheet Work Panels */}
      {activePanel === 'operasional' && (
        <OperationalPanel
          dataset={dataset}
          availableDates={availableDates}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          summary={selectedSummary}
          selectedAgentId={selectedAgentId}
          onSelectAgent={(id) => openOperasional(id)}
          onOpenDivisionAgent={(divisionId, agentId) => {
            if (divisionId === CRM_DIVISION.id) {
              openCrm(agentId);
            } else if (divisionId === MARKETING_DIVISION.id) {
              openMarketing(agentId);
            } else if (divisionId === FINANCE_DIVISION.id) {
              openFinance(agentId);
            } else {
              openOperasional(agentId);
            }
          }}
          isSyncing={isSyncing}
          onCheckRevenue={() => void fetchSheetData()}
          onClose={handleClosePanel}
          telegramPreviewOpen={telegramPreviewOpen}
          telegramSending={telegramSending}
          telegramResult={telegramResult}
          onTestTelegram={() => void handleTestTelegram()}
          onCloseTelegramPreview={() => setTelegramPreviewOpen(false)}
        />
      )}

      {activePanel === 'finance' && (
        <FinancePanel
          dataset={dataset}
          availableDates={availableDates}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          finance={financeSummary}
          selectedAgentId={selectedAgentId}
          onSelectAgent={(id) => openFinance(id)}
          onOpenDivisionAgent={(divisionId, agentId) => {
            if (divisionId === CRM_DIVISION.id) {
              openCrm(agentId);
            } else if (divisionId === MARKETING_DIVISION.id) {
              openMarketing(agentId);
            } else if (divisionId === FINANCE_DIVISION.id) {
              openFinance(agentId);
            } else {
              openOperasional(agentId);
            }
          }}
          isSyncing={isSyncing}
          onRefreshData={() => void fetchSheetData()}
          onOpenOperasional={() => openOperasional()}
          onClose={handleClosePanel}
        />
      )}

      {activePanel === 'marketing' && (
        <MarketingPanel
          onClose={handleClosePanel}
          onStatsChange={setMarketingStats}
          onSelectAgent={(id) => openMarketing(id)}
        />
      )}

      {activePanel === 'crm' && (
        <CrmPanel
          onClose={handleClosePanel}
          onStatsChange={setCrmStats}
          initialAgentId={selectedAgentId}
        />
      )}

      {activePanel === 'tes-baca' && (
        <NumberCheckPage
          configuredSheetId={dataset.configuredSheetId ?? dataset.sheetId}
          defaultSheetId={dataset.defaultSheetId ?? OFFICE_BRAND.sheetId}
          isCustomSheetEnv={Boolean(dataset.isCustomSheetEnv)}
          onClose={handleClosePanel}
        />
      )}

      {activePanel === 'training' && (
        <TokenEstimatorPanel onClose={handleClosePanel} />
      )}

      {activePanel === 'vps' && (
        <VpsCheckPanel onClose={handleClosePanel} />
      )}
    </div>
  );
}
