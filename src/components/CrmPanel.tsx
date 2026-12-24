import {
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  MessageSquare,
  Package,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CRM_DIVISION, OFFICE_BRAND } from '../config/divisions';
import { CRM_SAMPLE_PRODUCT_IMAGE } from '../data/crmSeed';
import type {
  CrmBoardStats,
  CrmConversation,
  CrmLockCategory,
  CrmProductStock,
  CrmStateResponse,
} from '../types/crm';
import { formatWibTime } from '../utils/format';

type CrmTab = 'ringkasan' | 'pesan' | 'stok' | 'pengaman';

interface CrmPanelProps {
  onClose: () => void;
  onStatsChange?: (stats: CrmBoardStats) => void;
  initialAgentId?: string | null;
}

function formatRupiahCompactPlain(value: number): string {
  return `Rp${Math.max(0, Math.round(value)).toLocaleString('id-ID')}`;
}

export function CrmPanel({ onClose, onStatsChange, initialAgentId }: CrmPanelProps) {
  const [activeTab, setActiveTab] = useState<CrmTab>(
    initialAgentId === 'budi' ? 'stok' : 'ringkasan',
  );
  const [transparentMode, setTransparentMode] = useState(false);
  const [state, setState] = useState<CrmStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedConvId, setSelectedConvId] = useState<string>('conv-buyer-1');
  const [draftReply, setDraftReply] = useState('');
  const [typingSimSec, setTypingSimSec] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);

  // Simulator pesan masuk
  const [showSimulator, setShowSimulator] = useState(false);
  const [simName, setSimName] = useState('Calon Pembeli');
  const [simPhone, setSimPhone] = useState('6285712345678');
  const [simText, setSimText] = useState('Halo kak, Sambal Cumi Asin 200gr Rp38.000 ready?');
  const [simMode, setSimMode] = useState<'inbound' | 'group' | 'family' | 'blast'>('inbound');

  // Form tambah kontak/grup dikunci
  const [lockLabel, setLockLabel] = useState('');
  const [lockValue, setLockValue] = useState('');
  const [lockCategory, setLockCategory] = useState<CrmLockCategory>('keluarga');

  // Form tambah produk (Budi)
  const [newProdName, setNewProdName] = useState('');
  const [newProdVariant, setNewProdVariant] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('38000');
  const [newProdStock, setNewProdStock] = useState('20');
  const [newProdUnit, setNewProdUnit] = useState('botol');

  const timerRef = useRef<number | null>(null);

  const notify = useCallback((kind: 'ok' | 'err' | 'info', text: string) => {
    setNotice({ kind, text });
  }, []);

  const applyServerState = useCallback(
    (next: CrmStateResponse) => {
      setState(next);
      onStatsChange?.(next.stats);
      setSelectedConvId((prev) =>
        next.conversations.some((c) => c.id === prev) ? prev : next.conversations[0]?.id || '',
      );
    },
    [onStatsChange],
  );

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/crm/state', { cache: 'no-store' });
      if (!res.ok) throw new Error('Gagal memuat data CRM');
      const data = (await res.json()) as CrmStateResponse;
      applyServerState(data);
    } catch {
      notify('err', 'Tidak dapat memuat data Divisi CRM dari server.');
    } finally {
      setLoading(false);
    }
  }, [applyServerState, notify]);

  useEffect(() => {
    void fetchState();
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [fetchState]);

  useEffect(() => {
    if (initialAgentId === 'budi') setActiveTab('stok');
    else if (initialAgentId === 'tari') setActiveTab('pesan');
  }, [initialAgentId]);

  const selectedConv: CrmConversation | undefined = useMemo(
    () => state?.conversations.find((c) => c.id === selectedConvId) ?? state?.conversations[0],
    [selectedConvId, state?.conversations],
  );

  const handleToggleSafeguard = async (patch: Record<string, boolean | number>) => {
    setNotice(null);
    try {
      const res = await fetch('/api/crm/safeguards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Gagal mengubah pengaman');
      const data = (await res.json()) as CrmStateResponse;
      applyServerState(data);
      notify('ok', 'Pengaturan 3 Pengaman WA berhasil diperbarui di server.');
    } catch {
      notify('err', 'Gagal memperbarui pengaman WA.');
    }
  };

  const handleAddLockedEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const res = await fetch('/api/crm/locked-entries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: lockLabel,
          phoneOrGroupId: lockValue,
          category: lockCategory,
        }),
      });
      const data = (await res.json()) as CrmStateResponse & { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Gagal menambah kontak terkunci.');
        return;
      }
      applyServerState(data);
      setLockLabel('');
      setLockValue('');
      notify('ok', 'Nomor/grup berhasil dikunci — AI Tari tidak akan pernah membalasnya.');
    } catch {
      notify('err', 'Gagal menghubungi server.');
    }
  };

  const handleToggleLockedEntry = async (id: string, nextEnabled: boolean) => {
    try {
      const res = await fetch(`/api/crm/locked-entries/${encodeURIComponent(id)}/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: nextEnabled }),
      });
      if (!res.ok) throw new Error('Gagal');
      applyServerState((await res.json()) as CrmStateResponse);
    } catch {
      notify('err', 'Gagal mengubah status kunci kontak.');
    }
  };

  const handleDeleteLockedEntry = async (id: string) => {
    try {
      const res = await fetch(`/api/crm/locked-entries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as CrmStateResponse & { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Tidak bisa menghapus aturan bawaan.');
        return;
      }
      applyServerState(data);
      notify('info', 'Entri daftar kunci dihapus.');
    } catch {
      notify('err', 'Gagal menghapus entri kunci.');
    }
  };

  const handleUpdateProduct = async (product: CrmProductStock, patch: Partial<CrmProductStock>) => {
    try {
      const res = await fetch(`/api/crm/products/${encodeURIComponent(product.id)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error('Gagal');
      applyServerState((await res.json()) as CrmStateResponse);
      notify('ok', `Data Budi diperbarui untuk ${product.name}.`);
    } catch {
      notify('err', 'Gagal memperbarui harga/stok produk.');
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/crm/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newProdName,
          variant: newProdVariant,
          priceRupiah: Number(newProdPrice),
          stockQty: Number(newProdStock),
          unit: newProdUnit,
        }),
      });
      const data = (await res.json()) as CrmStateResponse & { error?: string };
      if (!res.ok) {
        notify('err', data.error || 'Gagal menambah produk.');
        return;
      }
      applyServerState(data);
      setNewProdName('');
      setNewProdVariant('');
      notify('ok', 'Produk baru ditambahkan ke penjagaan Budi.');
    } catch {
      notify('err', 'Gagal menghubungi server.');
    }
  };

  const handleSimulateInbound = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    let phoneOrGroupId = simPhone;
    let isGroup = false;
    let initiatedByBuyer = true;
    let contactName = simName;

    if (simMode === 'group') {
      phoneOrGroupId = '120363999001@g.us';
      isGroup = true;
      contactName = simName === 'Calon Pembeli' ? 'Grup WA Uji Coba' : simName;
    } else if (simMode === 'family') {
      phoneOrGroupId = '6281200001111';
      contactName = 'Nomor Keluarga (Rumah)';
    } else if (simMode === 'blast') {
      initiatedByBuyer = false;
      contactName = 'Target Blast (Uji Pengaman)';
    }

    try {
      const res = await fetch('/api/crm/simulate-inbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactName,
          phoneOrGroupId,
          isGroup,
          initiatedByBuyer,
          text: simText,
        }),
      });
      const data = (await res.json()) as CrmStateResponse & {
        createdConversationId?: string;
        blocked?: boolean;
        blockedReason?: string | null;
        error?: string;
      };
      if (!res.ok) {
        notify('err', data.error || 'Gagal menjalankan simulasi.');
        return;
      }
      applyServerState(data);
      if (data.createdConversationId) setSelectedConvId(data.createdConversationId);
      setShowSimulator(false);
      if (data.blocked) {
        notify('info', `Berhasil diuji — ditahan pengaman: ${data.blockedReason}`);
      } else {
        notify('ok', 'Simulasi chat pembeli masuk diterima. Silakan coba tombol Balas Cepat.');
      }
    } catch {
      notify('err', 'Gagal menghubungi server simulasi.');
    }
  };

  const handleSimulatedReply = async (opts: { text?: string; autoFromBudi?: boolean }) => {
    if (!selectedConv || !state) return;
    if (typingSimSec !== null) return;
    setNotice(null);

    const minDelay = state.safeguards.antiBanEnabled ? state.safeguards.typingDelayMinSec : 0;
    const maxDelay = state.safeguards.antiBanEnabled ? state.safeguards.typingDelayMaxSec : 0;
    const visualDelay =
      state.safeguards.antiBanEnabled
        ? minDelay + Math.floor(Math.random() * (maxDelay - minDelay + 1))
        : 0;

    // Jika terkunci oleh pengaman, biarkan server menolak segera tanpa delay
    const isLikelyBlocked = selectedConv.status === 'dikunci_pengaman';
    const waitMs = isLikelyBlocked ? 0 : Math.min(2500, visualDelay * 350);

    if (waitMs > 0) {
      setTypingSimSec(visualDelay);
      await new Promise<void>((resolve) => {
        timerRef.current = window.setTimeout(resolve, waitMs);
      });
      setTypingSimSec(null);
    }

    try {
      const res = await fetch(
        `/api/crm/conversations/${encodeURIComponent(selectedConv.id)}/reply`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(opts),
        },
      );
      const data = (await res.json()) as CrmStateResponse & {
        error?: string;
        replyMeta?: {
          delayAppliedSec: number;
          trimmedToMaxSentences: boolean;
          sentenceCount: number;
        };
      };
      if (!res.ok) {
        notify('err', data.error || 'Balasan ditahan oleh pengaman WA.');
        return;
      }
      applyServerState(data);
      setDraftReply('');
      const meta = data.replyMeta;
      notify(
        'ok',
        `Balasan simulasi selesai (tidak mengirim WA sungguhan) · jeda alami ${meta?.delayAppliedSec ?? 0} dtk · ${meta?.sentenceCount ?? 1} kalimat${
          meta?.trimmedToMaxSentences ? ' (dirapikan ke maks. 2 kalimat)' : ''
        }.`,
      );
    } catch {
      notify('err', 'Gagal memproses balasan cepat simulasi.');
    }
  };

  const surfaceShellClass = transparentMode
    ? 'bg-[#EAEFF4]/64 border-white/60'
    : 'bg-[#E5EBF1]/95 border-white/70';

  const cardSurfaceClass = transparentMode
    ? 'bg-white/74 border-white/70'
    : 'bg-[#F8FAFC] border-[#D8E0E8]';

  const tabs: Array<{ id: CrmTab; label: string }> = [
    { id: 'ringkasan', label: '1. Ringkasan Chat' },
    { id: 'pesan', label: '2. Pesan Masuk & Balas Cepat' },
    { id: 'stok', label: '3. Harga & Stok (Budi)' },
    { id: 'pengaman', label: '4. 3 Pengaman WA & QR' },
  ];

  const guards = state?.safeguards;
  const stats = state?.stats;

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      <button
        type="button"
        aria-label="Tutup panel Divisi CRM kembali ke tampilan 3D"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />

      <section
        aria-label="Panel Kerja Divisi CRM WhatsApp"
        className={`relative z-10 flex max-h-full w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] transition-colors duration-200 ${surfaceShellClass}`}
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              {CRM_DIVISION.name} — {OFFICE_BRAND.company}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              Tari (CS WA 24 jam · jeda 3–6 dtk) &amp; Budi (Penjaga Harga &amp; Stok) · Mode aman QR Chrome laptop (0% kirim massal)
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTransparentMode((v) => !v)}
              className="h-9 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white/85 px-3.5 text-xs font-semibold text-[#1E293B] transition-colors hover:bg-white"
            >
              {transparentMode ? 'Solid' : 'Transparan'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-9 whitespace-nowrap rounded-lg bg-[#0F172A] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
            >
              Tutup ke 3D
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 overflow-x-auto border-y border-[#CBD5E1]/70 bg-white/50 px-4 sm:px-6">
          <div role="tablist" aria-label="Menu Divisi CRM" className="flex min-w-max items-center gap-1 py-1.5">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-[13px] ${
                    active
                      ? 'bg-[#0F766E] text-white shadow-xs'
                      : 'text-[#334155] hover:bg-white/80 hover:text-[#0F172A]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Feedback Banner */}
        {notice && (
          <div
            className={`mx-4 mt-3 shrink-0 rounded-xl border px-3.5 py-2 text-xs font-medium sm:mx-6 ${
              notice.kind === 'ok'
                ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#115E59]'
                : notice.kind === 'err'
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Scroll Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {loading && !state ? (
            <div className="py-12 text-center text-sm text-[#475569]">
              Memuat data Divisi CRM…
            </div>
          ) : (
            <>
              {/* TAB 1: RINGKASAN CHAT */}
              {activeTab === 'ringkasan' && stats && guards && (
                <div className="space-y-4">
                  {/* 4 KPI Cards */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
                        <span>Chat Masuk</span>
                        <MessageSquare className="h-4 w-4 text-[#0F766E]" />
                      </div>
                      <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
                        {stats.totalInbound}
                      </div>
                      <div className="mt-1 text-[11px] text-[#64748B]">
                        Hanya orang yang chat duluan
                      </div>
                    </div>

                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
                        <span>Terjawab Otomatis</span>
                        <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                      </div>
                      <div className="mt-2 text-2xl font-bold tabular-nums text-[#065F46]">
                        {stats.repliedCount}
                      </div>
                      <div className="mt-1 text-[11px] text-[#64748B]">
                        Jeda ketik alami {stats.delayRangeLabel}
                      </div>
                    </div>

                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
                        <span>Ditahan Pengaman</span>
                        <Lock className="h-4 w-4 text-[#D97706]" />
                      </div>
                      <div className="mt-2 text-2xl font-bold tabular-nums text-[#B45309]">
                        {stats.blockedCount}
                      </div>
                      <div className="mt-1 text-[11px] text-[#64748B]">
                        {stats.lockedEntriesActive} kontak/grup terkunci
                      </div>
                    </div>

                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-center justify-between text-xs font-medium text-[#475569]">
                        <span>Produk Dijaga Budi</span>
                        <Package className="h-4 w-4 text-[#0E7490]" />
                      </div>
                      <div className="mt-2 text-2xl font-bold tabular-nums text-[#0F172A]">
                        {stats.productsTracked}
                      </div>
                      <div className="mt-1 text-[11px] text-[#64748B]">
                        Acuan tunggal harga &amp; stok
                      </div>
                    </div>
                  </div>

                  {/* Status 3 Pengaman WA */}
                  <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#0F172A]">
                          Status 3 Pengaman WA ({stats.safeguardsActiveCount}/3 Aktif)
                        </h3>
                        <p className="text-xs text-[#64748B]">
                          Semua pengaman bisa dihidup/matikan kapan saja di menu 4. 3 Pengaman WA &amp; QR.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('pengaman')}
                        className="rounded-lg border border-[#0F766E]/30 bg-[#F0FDFA] px-3 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#CCFBF1]/60"
                      >
                        Atur Pengaman &amp; QR
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
                      <div className="rounded-lg border border-[#CBD5E1]/70 bg-white/80 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F172A]">
                            1. Chat Masuk Duluan
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              guards.inboundOnlyNoBlast
                                ? 'bg-[#D1FAE5] text-[#065F46]'
                                : 'bg-[#FEE2E2] text-[#991B1B]'
                            }`}
                          >
                            {guards.inboundOnlyNoBlast ? 'ON' : 'OFF'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                          0% kirim pesan massal/blast. AI tidak pernah menyapa nomor asing duluan.
                        </p>
                      </div>

                      <div className="rounded-lg border border-[#CBD5E1]/70 bg-white/80 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F172A]">
                            2. Kunci Keluarga &amp; Grup
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              guards.lockFamilyPersonalGroups
                                ? 'bg-[#D1FAE5] text-[#065F46]'
                                : 'bg-[#FEE2E2] text-[#991B1B]'
                            }`}
                          >
                            {guards.lockFamilyPersonalGroups ? 'ON' : 'OFF'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                          Nomor keluarga, pribadi, dan seluruh grup WA dikunci supaya AI diam total.
                        </p>
                      </div>

                      <div className="rounded-lg border border-[#CBD5E1]/70 bg-white/80 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F172A]">
                            3. Anti-Blokir / Anti-Ban
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                              guards.antiBanEnabled
                                ? 'bg-[#D1FAE5] text-[#065F46]'
                                : 'bg-[#FEE2E2] text-[#991B1B]'
                            }`}
                          >
                            {guards.antiBanEnabled ? 'ON' : 'OFF'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
                          Tanpa blast, jeda ketik alami {guards.typingDelayMinSec}–{guards.typingDelayMaxSec} detik, jawaban tetap 1–2 kalimat.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Tim CRM + Info Mode Aman */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-[#0F172A]">Tari — CS WhatsApp 24 Jam</h4>
                        <Clock className="h-4 w-4 text-[#0F766E]" />
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                        Membalas chat pembeli yang masuk duluan dengan jeda ketik alami 3–6 detik dan format singkat 1–2 kalimat supaya terasa manusiawi dan aman.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('pesan')}
                        className="mt-3 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                      >
                        Buka Pesan Masuk &amp; Balas Cepat
                      </button>
                    </div>

                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-bold text-[#0F172A]">Budi — Penjaga Harga &amp; Stok</h4>
                        <ShieldCheck className="h-4 w-4 text-[#0E7490]" />
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                        Memastikan setiap balasan Tari mengambil harga &amp; stok resmi (contoh awal: <strong>Sambal Cumi Asin 200gr Rp38.000</strong>). Data awal bersifat placeholder dan bisa langsung diubah.
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('stok')}
                        className="mt-3 rounded-lg border border-[#0E7490]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#0E7490] hover:bg-[#ECFEFF]"
                      >
                        Kelola Data Harga &amp; Stok
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PESAN MASUK & BALAS CEPAT */}
              {activeTab === 'pesan' && state && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CCFBF1] bg-[#F0FDFA] px-4 py-2.5 text-xs text-[#115E59]">
                    <span>
                      Mode simulasi aman: tombol Balas Cepat menguji jeda 3–6 dtk &amp; 1–2 kalimat secara lokal — <strong>tidak mengirim pesan ke nomor WA mana pun.</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowSimulator((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 font-semibold text-white hover:bg-[#115E59]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Uji Pesan Masuk
                    </button>
                  </div>

                  {showSimulator && (
                    <form
                      onSubmit={(e) => void handleSimulateInbound(e)}
                      className={`grid grid-cols-1 gap-3 rounded-xl border p-4 sm:grid-cols-2 lg:grid-cols-4 ${cardSurfaceClass}`}
                    >
                      <div>
                        <label className="text-[11px] font-semibold text-[#334155]">Skenario Uji</label>
                        <select
                          value={simMode}
                          onChange={(e) =>
                            setSimMode(e.target.value as 'inbound' | 'group' | 'family' | 'blast')
                          }
                          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                        >
                          <option value="inbound">Pembeli Baru (Chat Duluan)</option>
                          <option value="family">Nomor Keluarga (Dikunci)</option>
                          <option value="group">Grup WA (Dikunci)</option>
                          <option value="blast">Coba Kirim Blast (Ditolak)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#334155]">Nama Pengirim</label>
                        <input
                          value={simName}
                          onChange={(e) => setSimName(e.target.value)}
                          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#334155]">Nomor Uji (Placeholder)</label>
                        <input
                          value={simPhone}
                          onChange={(e) => setSimPhone(e.target.value)}
                          disabled={simMode !== 'inbound' && simMode !== 'blast'}
                          className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A] disabled:bg-[#E2E8F0]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-[#334155]">Isi Chat</label>
                        <div className="mt-1 flex gap-2">
                          <input
                            value={simText}
                            onChange={(e) => setSimText(e.target.value)}
                            className="h-9 min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-[#0F172A]"
                          />
                          <button
                            type="submit"
                            className="h-9 shrink-0 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white hover:bg-[#115E59]"
                          >
                            Uji
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    {/* Daftar percakapan */}
                    <div className={`space-y-2 rounded-xl border p-3 lg:col-span-5 ${cardSurfaceClass}`}>
                      <div className="px-1 text-xs font-bold text-[#0F172A]">
                        Daftar Pesan Masuk ({state.conversations.length})
                      </div>
                      <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-0.5">
                        {state.conversations.map((conv) => {
                          const active = selectedConv?.id === conv.id;
                          const lastMsg = conv.messages[conv.messages.length - 1];
                          return (
                            <button
                              key={conv.id}
                              type="button"
                              onClick={() => setSelectedConvId(conv.id)}
                              className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                                active
                                  ? 'border-[#0F766E] bg-[#F0FDFA]'
                                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-bold text-[#0F172A]">
                                    {conv.contactName}
                                  </div>
                                  <div className="text-[10px] text-[#64748B]">
                                    {conv.phoneMasked} · {formatWibTime(conv.lastMessageAt)}
                                  </div>
                                </div>
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    conv.status === 'dikunci_pengaman'
                                      ? 'bg-[#FEF3C7] text-[#92400E]'
                                      : conv.status === 'terjawab_otomatis'
                                        ? 'bg-[#D1FAE5] text-[#065F46]'
                                        : 'bg-[#DBEAFE] text-[#1E40AF]'
                                  }`}
                                >
                                  {conv.status === 'dikunci_pengaman'
                                    ? 'Dikunci'
                                    : conv.status === 'terjawab_otomatis'
                                      ? 'Terjawab'
                                      : 'Perlu Balas'}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-[11px] text-[#475569]">
                                {lastMsg?.text}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Area chat + balas cepat */}
                    <div className={`flex flex-col rounded-xl border p-4 lg:col-span-7 ${cardSurfaceClass}`}>
                      {selectedConv ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                            <div>
                              <div className="text-sm font-bold text-[#0F172A]">
                                {selectedConv.contactName}{' '}
                                {selectedConv.isPlaceholder && (
                                  <span className="ml-1 text-[10px] font-medium text-[#64748B]">
                                    (contoh awal)
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#64748B]">
                                {selectedConv.phoneMasked}
                                {selectedConv.isGroup ? ' · Grup WA' : ' · Chat Pribadi'}
                              </div>
                            </div>

                            {selectedConv.status === 'dikunci_pengaman' && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-semibold text-[#92400E]">
                                <Lock className="h-3.5 w-3.5" />
                                AI Dikunci (Tidak Membalas)
                              </span>
                            )}
                          </div>

                          <div className="my-3 max-h-[240px] space-y-2.5 overflow-y-auto pr-1">
                            {selectedConv.messages.map((msg) => (
                              <div
                                key={msg.id}
                                className={`flex ${msg.sender === 'tari' ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                                    msg.sender === 'tari'
                                      ? 'bg-[#0F766E] text-white'
                                      : msg.sender === 'system_blocked'
                                        ? 'border border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                                        : 'border border-[#CBD5E1] bg-white text-[#0F172A]'
                                  }`}
                                >
                                  <p>{msg.text}</p>
                                  <div
                                    className={`mt-1 text-[10px] ${
                                      msg.sender === 'tari' ? 'text-[#CCFBF1]' : 'text-[#64748B]'
                                    }`}
                                  >
                                    {msg.sender === 'tari'
                                      ? `Tari · jeda ${msg.delayAppliedSec ?? 0} dtk · ${msg.sentenceCount ?? 1} kalimat`
                                      : msg.sender === 'system_blocked'
                                        ? 'Pengaman WA aktif'
                                        : formatWibTime(msg.timestamp)}
                                  </div>
                                </div>
                              </div>
                            ))}

                            {typingSimSec !== null && (
                              <div className="flex justify-end">
                                <div className="rounded-xl bg-[#CCFBF1] px-3 py-2 text-xs font-medium text-[#115E59]">
                                  Tari sedang mengetik alami (simulasi jeda {typingSimSec} detik)…
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Tombol Balas Cepat */}
                          <div className="mt-auto border-t border-[#E2E8F0] pt-3">
                            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[#334155]">
                              <span>Tombol Balas Cepat (maks. {state.safeguards.maxReplySentences} kalimat)</span>
                              <button
                                type="button"
                                disabled={typingSimSec !== null}
                                onClick={() => void handleSimulatedReply({ autoFromBudi: true })}
                                className="rounded-md bg-[#0E7490] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#155E75] disabled:opacity-50"
                              >
                                Balas Otomatis (Data Budi)
                              </button>
                            </div>

                            <div className="mb-2.5 flex flex-wrap gap-1.5">
                              {state.quickReplies.map((tpl) => (
                                <button
                                  key={tpl.id}
                                  type="button"
                                  disabled={typingSimSec !== null}
                                  onClick={() => void handleSimulatedReply({ text: tpl.text })}
                                  className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1E293B] hover:border-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-50"
                                >
                                  {tpl.label}
                                </button>
                              ))}
                            </div>

                            <div className="flex gap-2">
                              <input
                                value={draftReply}
                                onChange={(e) => setDraftReply(e.target.value)}
                                placeholder="Ketik balasan simulasi (otomatis dibatasi 1–2 kalimat)…"
                                className="h-9 min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                              />
                              <button
                                type="button"
                                disabled={typingSimSec !== null || !draftReply.trim()}
                                onClick={() => void handleSimulatedReply({ text: draftReply })}
                                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-50"
                              >
                                <Send className="h-3.5 w-3.5" />
                                Uji Balas
                              </button>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="py-12 text-center text-xs text-[#64748B]">
                          Pilih pesan di sebelah kiri.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: DATA HARGA & STOK (BUDI) */}
              {activeTab === 'stok' && state && (
                <div className="space-y-4">
                  <div className={`flex flex-wrap items-center gap-4 rounded-xl border p-4 ${cardSurfaceClass}`}>
                    <img
                      src={CRM_SAMPLE_PRODUCT_IMAGE}
                      alt="Sambal Cumi Asin 200gr"
                      className="h-20 w-24 shrink-0 rounded-lg border border-[#CBD5E1] object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-bold text-[#0F172A]">
                        Gudang Data Resmi Budi (Acuan Harga &amp; Stok Tari)
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#475569]">
                        Setiap kali pembeli bertanya harga atau ketersediaan, Tari selalu mengambil angka dari tabel Budi ini. Contoh awal memakai <strong>Sambal Cumi Asin 200gr Rp38.000</strong> (placeholder, bisa langsung diubah).
                      </p>
                    </div>
                  </div>

                  <div className={`overflow-x-auto rounded-xl border ${cardSurfaceClass}`}>
                    <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#CBD5E1] bg-white/70 text-[11px] font-bold uppercase tracking-wide text-[#475569]">
                          <th className="px-4 py-2.5">Produk &amp; Varian</th>
                          <th className="px-3 py-2.5">Harga Resmi</th>
                          <th className="px-3 py-2.5">Stok</th>
                          <th className="px-3 py-2.5">Status</th>
                          <th className="px-4 py-2.5 text-right">Ubah Cepat</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0]">
                        {state.products.map((prod) => (
                          <tr key={prod.id} className="bg-white/60">
                            <td className="px-4 py-3">
                              <div className="font-bold text-[#0F172A]">{prod.name}</div>
                              <div className="text-[11px] text-[#64748B]">
                                {prod.variant} · SKU {prod.sku}
                              </div>
                            </td>
                            <td className="px-3 py-3 font-mono font-bold tabular-nums text-[#0F766E]">
                              {formatRupiahCompactPlain(prod.priceRupiah)}
                            </td>
                            <td className="px-3 py-3 font-mono font-semibold tabular-nums text-[#0F172A]">
                              {prod.stockQty} {prod.unit}
                            </td>
                            <td className="px-3 py-3">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateProduct(prod, { available: !prod.available })
                                }
                                className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                                  prod.available && prod.stockQty > 0
                                    ? 'bg-[#D1FAE5] text-[#065F46]'
                                    : 'bg-[#FEE2E2] text-[#991B1B]'
                                }`}
                              >
                                {prod.available && prod.stockQty > 0 ? 'Ready' : 'Habis'}
                              </button>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleUpdateProduct(prod, {
                                      stockQty: Math.max(0, prod.stockQty - 1),
                                    })
                                  }
                                  className="h-7 w-7 rounded border border-[#CBD5E1] bg-white text-xs font-bold text-[#1E293B] hover:bg-[#F1F5F9]"
                                >
                                  -
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleUpdateProduct(prod, {
                                      stockQty: prod.stockQty + 1,
                                    })
                                  }
                                  className="h-7 w-7 rounded border border-[#CBD5E1] bg-white text-xs font-bold text-[#1E293B] hover:bg-[#F1F5F9]"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleUpdateProduct(prod, {
                                      stockQty: prod.stockQty + 10,
                                    })
                                  }
                                  className="h-7 rounded border border-[#CBD5E1] bg-white px-2 text-[11px] font-semibold text-[#0F766E] hover:bg-[#F0FDFA]"
                                >
                                  +10
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Form tambah produk baru */}
                  <form
                    onSubmit={(e) => void handleAddProduct(e)}
                    className={`rounded-xl border p-4 ${cardSurfaceClass}`}
                  >
                    <h4 className="mb-3 text-xs font-bold text-[#0F172A]">
                      Tambah Produk ke Daftar Budi
                    </h4>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                      <input
                        value={newProdName}
                        onChange={(e) => setNewProdName(e.target.value)}
                        placeholder="Nama produk"
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                      <input
                        value={newProdVariant}
                        onChange={(e) => setNewProdVariant(e.target.value)}
                        placeholder="Varian (mis. 200gr)"
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                      <input
                        type="number"
                        min={1}
                        value={newProdPrice}
                        onChange={(e) => setNewProdPrice(e.target.value)}
                        placeholder="Harga (Rp)"
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={newProdStock}
                          onChange={(e) => setNewProdStock(e.target.value)}
                          placeholder="Stok"
                          className="h-9 min-w-0 flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                        />
                        <input
                          value={newProdUnit}
                          onChange={(e) => setNewProdUnit(e.target.value)}
                          placeholder="Unit"
                          className="h-9 w-16 rounded-lg border border-[#CBD5E1] bg-white px-2 text-xs text-[#0F172A]"
                        />
                      </div>
                      <button
                        type="submit"
                        className="h-9 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white hover:bg-[#115E59]"
                      >
                        Tambah Produk
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* TAB 4: 3 PENGAMAN WA & KONEKSI QR CHROME */}
              {activeTab === 'pengaman' && state && guards && (
                <div className="space-y-4">
                  {/* 3 Saklar Utama */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Ban className="h-4 w-4 text-[#0F766E]" />
                          <h3 className="text-xs font-bold text-[#0F172A]">
                            Pengaman 1: 0% Blast
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleSafeguard({
                              inboundOnlyNoBlast: !guards.inboundOnlyNoBlast,
                            })
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            guards.inboundOnlyNoBlast
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#CBD5E1] text-[#334155]'
                          }`}
                        >
                          {guards.inboundOnlyNoBlast ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-[#475569]">
                        Hanya membalas orang yang chat duluan. Menolak otomatis setiap percobaan kirim pesan massal/blast.
                      </p>
                    </div>

                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-[#0F766E]" />
                          <h3 className="text-xs font-bold text-[#0F172A]">
                            Pengaman 2: Kunci Kontak
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleSafeguard({
                              lockFamilyPersonalGroups: !guards.lockFamilyPersonalGroups,
                            })
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            guards.lockFamilyPersonalGroups
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#CBD5E1] text-[#334155]'
                          }`}
                        >
                          {guards.lockFamilyPersonalGroups ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <p className="mt-2 text-[11px] leading-relaxed text-[#475569]">
                        Nomor keluarga, nomor pribadi, dan semua grup WA dikunci supaya Tari tidak pernah ikut membalas.
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleSafeguard({ lockAllGroups: !guards.lockAllGroups })
                        }
                        className="mt-2.5 inline-flex w-full items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1E293B]"
                      >
                        <span>Kunci Semua Grup WA</span>
                        <span className={guards.lockAllGroups ? 'text-[#059669]' : 'text-[#DC2626]'}>
                          {guards.lockAllGroups ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>

                    <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
                          <h3 className="text-xs font-bold text-[#0F172A]">
                            Pengaman 3: Anti-Ban
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleSafeguard({
                              antiBanEnabled: !guards.antiBanEnabled,
                            })
                          }
                          className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                            guards.antiBanEnabled
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#CBD5E1] text-[#334155]'
                          }`}
                        >
                          {guards.antiBanEnabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <div className="mt-2.5 space-y-2 text-[11px] text-[#334155]">
                        <div className="flex items-center justify-between">
                          <span>Jeda ketik alami</span>
                          <select
                            value={`${guards.typingDelayMinSec}-${guards.typingDelayMaxSec}`}
                            onChange={(e) => {
                              const [minV, maxV] = e.target.value.split('-').map(Number);
                              void handleToggleSafeguard({
                                typingDelayMinSec: minV,
                                typingDelayMaxSec: maxV,
                              });
                            }}
                            className="rounded border border-[#CBD5E1] bg-white px-2 py-0.5 font-semibold"
                          >
                            <option value="3-6">3–6 detik (Disarankan)</option>
                            <option value="3-5">3–5 detik</option>
                            <option value="4-6">4–6 detik (Ekstra aman)</option>
                          </select>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Panjang jawaban</span>
                          <select
                            value={guards.maxReplySentences}
                            onChange={(e) =>
                              void handleToggleSafeguard({
                                maxReplySentences: Number(e.target.value) as 1 | 2,
                              })
                            }
                            className="rounded border border-[#CBD5E1] bg-white px-2 py-0.5 font-semibold"
                          >
                            <option value={2}>Maks. 2 kalimat</option>
                            <option value={1}>Maks. 1 kalimat</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Daftar nomor/kelompok dikunci */}
                  <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                    <h4 className="text-sm font-bold text-[#0F172A]">
                      Daftar Nomor Keluarga, Pribadi &amp; Grup WA yang Dikunci
                    </h4>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Data contoh bersifat placeholder — ganti dengan nomor keluarga/pribadi Anda sebelum mengaktifkan koneksi QR nanti.
                    </p>

                    <div className="mt-3 space-y-2">
                      {state.lockedEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-[#0F172A]">{entry.label}</div>
                            <div className="text-[11px] text-[#64748B]">
                              <span className="capitalize">{entry.category}</span> ·{' '}
                              <span className="font-mono">{entry.phoneOrGroupId}</span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleLockedEntry(entry.id, !entry.enabled)}
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                                entry.enabled
                                  ? 'bg-[#D1FAE5] text-[#065F46]'
                                  : 'bg-[#E2E8F0] text-[#475569]'
                              }`}
                            >
                              {entry.enabled ? 'Terkunci (ON)' : 'Nonaktif (OFF)'}
                            </button>
                            {entry.id !== 'lock-grup-semua' && (
                              <button
                                type="button"
                                aria-label={`Hapus ${entry.label}`}
                                onClick={() => void handleDeleteLockedEntry(entry.id)}
                                className="rounded-md border border-[#FECACA] bg-[#FEF2F2] p-1 text-[#DC2626] hover:bg-[#FEE2E2]"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => void handleAddLockedEntry(e)}
                      className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4"
                    >
                      <input
                        value={lockLabel}
                        onChange={(e) => setLockLabel(e.target.value)}
                        placeholder="Label (mis. Nomor Ibu)"
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                      <input
                        value={lockValue}
                        onChange={(e) => setLockValue(e.target.value)}
                        placeholder="Nomor WA (62812...)"
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                      <select
                        value={lockCategory}
                        onChange={(e) => setLockCategory(e.target.value as CrmLockCategory)}
                        className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      >
                        <option value="keluarga">Nomor Keluarga</option>
                        <option value="pribadi">Nomor Pribadi</option>
                        <option value="grup">Grup WA</option>
                      </select>
                      <button
                        type="submit"
                        className="h-9 rounded-lg bg-[#0F766E] px-3 text-xs font-semibold text-white hover:bg-[#115E59]"
                      >
                        + Tambah Kunci
                      </button>
                    </form>
                  </div>

                  {/* Skema Koneksi WA QR Resmi Chrome Laptop */}
                  <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="max-w-2xl">
                        <h4 className="text-sm font-bold text-[#115E59]">
                          Skema Koneksi WhatsApp QR Resmi di Chrome Laptop (Mode Standby Aman)
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-[#134E4A]">
                          Koneksi asli nanti memakai QR resmi WhatsApp Web di Chrome laptop (sesi tersimpan lokal di komputer Anda) — <strong>tanpa Meta Graph API, tanpa Facebook Page, tanpa Cloudflare R2, tanpa Cloudinary.</strong> Skrip standby ini mengunci auto-kirim ke <code>false</code> sehingga tidak ada pesan terkirim ke nomor mana pun sebelum Anda memintanya.
                        </p>
                      </div>
                      <a
                        href="/api/crm/wa-script"
                        download="wa_qr_chrome_aman.mjs"
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Unduh Skrip WA QR Aman
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
