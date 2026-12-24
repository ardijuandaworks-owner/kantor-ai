import { CheckCircle2, ExternalLink, Loader2, RefreshCw, Server, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { OFFICE_BRAND } from '../config/divisions';
import type { VpsStatusResponse } from '../types/office';
import { formatWibTime } from '../utils/format';

interface VpsCheckPanelProps {
  embedded?: boolean;
  transparentMode?: boolean;
  onClose?: () => void;
}

export function VpsCheckPanel({
  embedded = false,
  transparentMode: parentTransparent = false,
  onClose,
}: VpsCheckPanelProps) {
  const [localTransparent, setLocalTransparent] = useState(false);
  const transparentMode = embedded ? parentTransparent : localTransparent;

  const [checking, setChecking] = useState(false);
  const [statusData, setStatusData] = useState<VpsStatusResponse | null>(null);

  const fallbackOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';

  const runCheck = useCallback(async () => {
    setChecking(true);
    const startMs = Date.now();
    try {
      const res = await fetch('/api/vps-status', { cache: 'no-store' });
      const data = (await res.json()) as VpsStatusResponse;
      const elapsed = Date.now() - startMs;
      if (elapsed < 450) {
        await new Promise((resolve) => window.setTimeout(resolve, 450 - elapsed));
      }
      setStatusData(data);
    } catch {
      const elapsed = Date.now() - startMs;
      if (elapsed < 450) {
        await new Promise((resolve) => window.setTimeout(resolve, 450 - elapsed));
      }
      setStatusData({
        ok: false,
        status: 'down',
        url: fallbackOrigin,
        source: 'local_host',
        latencyMs: Math.max(1, elapsed),
        checkedAt: new Date().toISOString(),
        message: 'Tidak dapat menghubungi layanan pemeriksaan server. Silakan coba beberapa saat lagi.',
      });
    } finally {
      setChecking(false);
    }
  }, [fallbackOrigin]);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  const cardSurfaceClass = transparentMode
    ? 'bg-white/74 border-white/70'
    : 'bg-[#F8FAFC] border-[#D8E0E8]';

  const displayUrl = statusData?.url || fallbackOrigin || '-';
  const isUp = statusData?.status === 'up';
  const isDown = statusData?.status === 'down';

  const bannerClass = checking
    ? 'border-[#CBD5E1] bg-[#EDF2F7] text-[#1E293B]'
    : isUp
      ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
      : isDown
        ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B]'
        : 'border-[#D0D9E3] bg-[#EDF2F7] text-[#334155]';

  const sourceHint =
    statusData?.source === 'vps_url'
      ? 'Sumber URL: env VPS_URL'
      : statusData?.source === 'app_url'
        ? 'Sumber URL: env APP_URL'
        : 'Sumber URL: alamat server aktif';

  const innerContent = (
    <div className="space-y-4">
      {/* Status Banner + Primary Action */}
      <div className={`rounded-xl border p-4 transition-colors duration-200 ${bannerClass}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            {checking ? (
              <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-[#0E7490]" />
            ) : isUp ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#16A34A]" />
            ) : isDown ? (
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" />
            ) : (
              <Server className="mt-0.5 h-5 w-5 shrink-0 text-[#475569]" />
            )}
            <div className="min-w-0">
              <p className="text-sm font-bold">
                {checking
                  ? 'Sedang memeriksa koneksi server live…'
                  : isUp
                    ? 'Server Aktif (UP) — Siap 24 Jam'
                    : isDown
                      ? 'Server Gangguan / Tidak Terjangkau (DOWN)'
                      : 'Belum ada pemeriksaan'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed opacity-90">
                {checking
                  ? 'Menghubungi endpoint kesehatan server dan mengukur waktu respons…'
                  : statusData?.message || 'Tekan "Cek Sekarang" untuk memeriksa kondisi server live.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={checking}
            onClick={() => void runCheck()}
            className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-[#11223A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3354] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-2 focus-visible:outline-[#11223A]"
          >
            {checking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {checking ? 'Memeriksa…' : 'Cek Sekarang'}
          </button>
        </div>

        {/* Loading bar animation while checking */}
        {checking && (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#CBD5E1]/70">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-[#0E7490]" />
          </div>
        )}
      </div>

      {/* Main Status Cards */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Card 1: URL Live */}
        <div className={`rounded-xl border p-4 md:col-span-2 ${cardSurfaceClass}`}>
          <p className="text-xs font-medium text-[#475569]">URL Live Dashboard</p>
          <p className="mt-2 break-all font-mono text-sm font-bold text-[#0F172A] sm:text-base">
            {displayUrl}
          </p>
          <p className="mt-1.5 text-[11px] text-[#64748B]">{sourceHint}</p>
        </div>

        {/* Card 2: Status Server Up/Down */}
        <div
          className={`rounded-xl border p-4 transition-colors duration-200 ${
            checking
              ? cardSurfaceClass
              : isUp
                ? 'border-[#86EFAC] bg-[#F0FDF4]'
                : isDown
                  ? 'border-[#FCA5A5] bg-[#FEF2F2]'
                  : cardSurfaceClass
          }`}
        >
          <p className="text-xs font-medium text-[#475569]">Status Server</p>
          <div className="mt-2 flex items-center gap-2">
            {checking ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#0E7490]" />
            ) : isUp ? (
              <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
            ) : isDown ? (
              <XCircle className="h-5 w-5 text-[#DC2626]" />
            ) : null}
            <span
              className={`font-mono text-xl font-bold tracking-tight ${
                checking
                  ? 'text-[#0E7490]'
                  : isUp
                    ? 'text-[#15803D]'
                    : isDown
                      ? 'text-[#DC2626]'
                      : 'text-[#334155]'
              }`}
            >
              {checking ? 'CHECKING' : isUp ? 'UP' : isDown ? 'DOWN' : '-'}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-[#64748B]">
            {checking
              ? 'Mengukur respons…'
              : statusData
                ? `${statusData.httpStatus ? `HTTP ${statusData.httpStatus} · ` : ''}${statusData.latencyMs} ms`
                : 'Belum dicek'}
          </p>
        </div>
      </div>

      {/* Bottom Row: Waktu Terakhir Cek + Tombol Buka Dashboard */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
          <p className="text-xs font-medium text-[#475569]">Waktu Terakhir Cek</p>
          <p className="mt-1.5 font-mono text-lg font-bold tabular-nums text-[#0F172A]">
            {statusData ? formatWibTime(statusData.checkedAt) : '-'}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">Zona waktu Indonesia Barat (WIB)</p>
        </div>

        <div className={`flex flex-col justify-between rounded-xl border p-4 ${cardSurfaceClass}`}>
          <div>
            <p className="text-xs font-medium text-[#475569]">Akses Langsung Dashboard</p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#64748B]">
              Buka alamat live dashboard pada tab browser baru.
            </p>
          </div>
          <a
            href={displayUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0E7490] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0B5F76] focus-visible:outline-2 focus-visible:outline-[#0E7490]"
          >
            <span>Buka Dashboard</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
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
        aria-label="Tutup Cek VPS 24 Jam kembali ke tampilan 3D"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />
      <section
        aria-label="Cek VPS 24 Jam"
        className={`relative z-10 flex max-h-full w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] transition-colors duration-200 ${shellClass}`}
      >
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 border-b border-[#CDD6E0] px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              Cek VPS 24 Jam — {OFFICE_BRAND.company}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              Pemeriksaan cepat status hidup/mati server live dan akses dashboard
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
