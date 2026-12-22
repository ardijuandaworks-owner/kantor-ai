import { Check, Copy, Pause, Play, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { OFFICE_BRAND } from '../config/divisions';
import type { TelegramTestResponse } from '../types/office';

interface TelegramPreviewModalProps {
  message: string;
  sending: boolean;
  result: TelegramTestResponse | null;
  onClose: () => void;
  onResend: () => void;
}

export function TelegramPreviewModal({
  message,
  sending,
  result,
  onClose,
  onResend,
}: TelegramPreviewModalProps) {
  const duration = OFFICE_BRAND.telegramPreviewSeconds;
  const [remaining, setRemaining] = useState(duration);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setRemaining(duration);
    setPaused(false);
  }, [message, duration]);

  useEffect(() => {
    if (paused || remaining <= 0) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [paused, remaining]);

  const progressPct = Math.max(0, Math.min(100, (remaining / duration) * 100));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#C9D3CE] bg-[#F7FAF8] p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#1D2421]">
            Pratinjau Laporan Telegram ({OFFICE_BRAND.telegramPreviewSeconds} detik)
          </h3>
          <p className="mt-0.5 text-xs text-[#52605A]">
            Jadwal otomatis: 08.00 WIB · 17.30 WIB · Hitung mundur:{' '}
            <span className="font-mono font-semibold tabular-nums text-[#0F5C4D]">
              {remaining}d
            </span>
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Lanjutkan pratinjau' : 'Jeda pratinjau'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4DDD8] bg-white text-[#33413C] transition-colors hover:bg-[#EDF3F0] focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau Telegram"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4DDD8] bg-white text-[#33413C] transition-colors hover:bg-[#EDF3F0] focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Countdown bar */}
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE6E1]">
        <div
          className="h-full bg-[#0F5C4D] transition-[width] duration-300 ease-linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Telegram-style message body */}
      <pre className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-[#DCE3DF] bg-white p-3 font-mono text-[12px] leading-relaxed text-[#1D2421]">
        {message}
      </pre>

      {result && (
        <div
          className={`mt-2.5 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
            result.ok
              ? result.mode === 'telegram_api'
                ? 'border-[#C6DFD7] bg-[#EFF7F4] text-[#0F5C4D]'
                : 'border-[#EBD8B5] bg-[#FEF9EE] text-[#92400E]'
              : 'border-[#F2C6C6] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <p className="font-medium">{result.message}</p>
          {result.hint && (
            <p className="mt-1 whitespace-pre-line font-normal opacity-90">{result.hint}</p>
          )}
        </div>
      )}

      {remaining === 0 && !sending && (
        <p className="mt-1.5 text-xs font-medium text-[#52605A]">
          Pratinjau 10 detik selesai. Anda dapat menyalin pesan atau mengirim ulang uji coba.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CFD8D3] bg-white px-3 text-xs font-medium text-[#1D2421] transition-colors hover:bg-[#EFF4F1] focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#0F5C4D]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Tersalin' : 'Salin Pesan'}
        </button>
        <button
          type="button"
          disabled={sending}
          onClick={onResend}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#0B473B] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#0F5C4D]"
        >
          <Send className="h-3.5 w-3.5" />
          {sending ? 'Mengirim…' : 'Uji Kirim Lagi'}
        </button>
      </div>
    </div>
  );
}
