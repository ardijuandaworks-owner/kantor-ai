import { KeyRound, Loader2, ShieldCheck, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { MarketingApiKeyStatus } from '../types/marketing';

interface MarketingApiKeyModalProps {
  status: MarketingApiKeyStatus;
  onClose: () => void;
  onUpdated: (next: MarketingApiKeyStatus) => void;
}

export function MarketingApiKeyModal({
  status,
  onClose,
  onUpdated,
}: MarketingApiKeyModalProps) {
  const [geminiKey, setGeminiKey] = useState('');
  const [markasKey, setMarkasKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleSave = async (payload: {
    geminiApiKey?: string;
    markasApiKey?: string;
    clearGemini?: boolean;
    clearMarkas?: boolean;
  }) => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/marketing/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        status?: MarketingApiKeyStatus;
      };
      if (!res.ok || !data.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Gagal menyimpan pengaturan kunci.' });
        return;
      }
      if (data.status) onUpdated(data.status);
      if (payload.geminiApiKey) setGeminiKey('');
      if (payload.markasApiKey) setMarkasKey('');
      setFeedback({ kind: 'ok', text: data.message || 'Kunci tersimpan aman di memori server.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Tidak dapat menghubungi server lokal.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Tutup pengaturan kunci API"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/40"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pengaturan Kunci API Marketing"
        className="relative z-10 w-full max-w-lg rounded-2xl border border-white/70 bg-[#F8FAFC]/96 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.28)] sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
              <KeyRound className="h-4 w-4 text-[#C2410C]" />
              Pengaturan Kunci (API)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              Kunci disimpan sementara hanya di memori server (tidak ditulis ke browser maupun kode sumber). Kosongkan bila sudah diatur di panel Secrets.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Google Gemini Key */}
          <div className="rounded-xl border border-[#DCE4EC] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="mkt-gemini-key" className="text-xs font-bold text-[#0F172A]">
                Kunci Google Gemini
              </label>
              <span
                className={`text-[11px] font-semibold ${
                  status.geminiConfigured ? 'text-[#0F5C4D]' : 'text-[#92400E]'
                }`}
              >
                {status.geminiConfigured
                  ? status.geminiSource === 'session'
                    ? 'Aktif (disimpan di sesi ini)'
                    : 'Aktif (dari Secrets server)'
                  : 'Belum diisi'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Dipakai untuk membuat ulang 5 keluhan pembeli, 15 ide konten, &amp; caption maks. 2 paragraf.
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                id="mkt-gemini-key"
                type="password"
                autoComplete="off"
                placeholder="Tempel kunci Gemini (opsional bila Secrets aktif)"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-xs text-[#0F172A] focus:border-[#C2410C] focus:outline-none"
              />
              {status.geminiSource === 'session' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave({ clearGemini: true })}
                  title="Hapus kunci sesi"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* MarkasAI Key */}
          <div className="rounded-xl border border-[#DCE4EC] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="mkt-markas-key" className="text-xs font-bold text-[#0F172A]">
                Kunci MarkasAI (mk_api_...)
              </label>
              <span
                className={`text-[11px] font-semibold ${
                  status.markasConfigured ? 'text-[#0F5C4D]' : 'text-[#92400E]'
                }`}
              >
                {status.markasConfigured
                  ? `Aktif (${status.markasPrefix || 'tersambung'})`
                  : 'Belum diisi (opsional)'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#64748B]">
              Opsional untuk generate foto (0,1 kredit) &amp; video 10 detik (0,5 kredit). Tanpa kunci ini, semua tombol <strong>Unggah Manual</strong> tetap bisa dipakai gratis.
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                id="mkt-markas-key"
                type="password"
                autoComplete="off"
                placeholder="mk_api_xxxxxxxx_..."
                value={markasKey}
                onChange={(e) => setMarkasKey(e.target.value)}
                className="h-9 min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 font-mono text-xs text-[#0F172A] focus:border-[#C2410C] focus:outline-none"
              />
              {status.markasSource === 'session' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave({ clearMarkas: true })}
                  title="Hapus kunci sesi"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-[#EDF2F7] px-3 py-2.5 text-[11px] leading-relaxed text-[#475569]">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F5C4D]" />
            <span>
              Status Telegram ACC:{' '}
              <strong className={status.telegramConfigured ? 'text-[#0F5C4D]' : 'text-[#92400E]'}>
                {status.telegramConfigured
                  ? 'Siap mengirim media & tombol ACC'
                  : 'Mode antrean lokal (atur TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID di Secrets)'}
              </strong>
              . Tanpa Meta Graph API, tanpa Facebook Page, tanpa R2/Cloudinary.
            </span>
          </div>

          {feedback && (
            <p
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                feedback.kind === 'ok'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
              }`}
            >
              {feedback.text}
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-4 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={saving || (!geminiKey.trim() && !markasKey.trim())}
            onClick={() =>
              void handleSave({
                geminiApiKey: geminiKey.trim() || undefined,
                markasApiKey: markasKey.trim() || undefined,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C2410C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-50"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Simpan Kunci
          </button>
        </div>
      </div>
    </div>
  );
}
