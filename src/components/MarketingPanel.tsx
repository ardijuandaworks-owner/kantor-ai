import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MARKETING_DIVISION, OFFICE_BRAND } from '../config/divisions';
import {
  INITIAL_CONTENT_IDEAS,
  INITIAL_MARKETING_PRODUCT,
  INITIAL_PAIN_POINTS,
  INITIAL_PHOTO_ASSETS,
  INITIAL_PHOTO_IDEAS,
  INITIAL_VIDEO_CLIPS_PLAN,
  INITIAL_VIDEO_CLIP_STATES,
} from '../data/marketingSeed';
import type {
  MarkasAccountInfo,
  MarketingApiKeyStatus,
  MarketingBoardStats,
  MarketingIdeaItem,
  MarketingMergedVideo,
  MarketingPhotoAsset,
  MarketingPhotoIdea,
  MarketingProductData,
  MarketingQueueItem,
  MarketingVideoClipPlan,
  MarketingVideoClipState,
} from '../types/marketing';
import { formatRupiahSpaced, formatWibTime } from '../utils/format';
import { MarketingApiKeyModal } from './MarketingApiKeyModal';

type MarketingTab = 'produk' | 'skenario' | 'foto' | 'video' | 'acc';

interface MarketingPanelProps {
  onClose: () => void;
  onStatsChange?: (stats: MarketingBoardStats) => void;
  onSelectAgent?: (agentId: string) => void;
}

const DEFAULT_KEY_STATUS: MarketingApiKeyStatus = {
  geminiConfigured: false,
  geminiSource: 'none',
  markasConfigured: false,
  markasSource: 'none',
  markasPrefix: null,
  telegramConfigured: false,
};

async function imageUrlToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function MarketingPanel({ onClose, onStatsChange }: MarketingPanelProps) {
  const [activeTab, setActiveTab] = useState<MarketingTab>('produk');
  const [transparentMode, setTransparentMode] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyStatus, setKeyStatus] = useState<MarketingApiKeyStatus>(DEFAULT_KEY_STATUS);

  // Menu 1: Produk, 5 Keluhan, 15 Ide & Kunci Gaya Bahasa
  const [product, setProduct] = useState<MarketingProductData>(INITIAL_MARKETING_PRODUCT);
  const [painPoints, setPainPoints] = useState<string[]>(INITIAL_PAIN_POINTS);
  const [ideas, setIdeas] = useState<MarketingIdeaItem[]>(INITIAL_CONTENT_IDEAS);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string>(INITIAL_CONTENT_IDEAS[0].id);
  const [captionLoading, setCaptionLoading] = useState(false);
  const [ideasLoading, setIdeasLoading] = useState(false);

  // Menu 2: 3 Ide Foto & Urutan Adegan Video 2x10 detik
  const [photoIdeas, setPhotoIdeas] = useState<MarketingPhotoIdea[]>(INITIAL_PHOTO_IDEAS);
  const [videoPlans, setVideoPlans] = useState<MarketingVideoClipPlan[]>(INITIAL_VIDEO_CLIPS_PLAN);

  // Menu 3: 5 Kartu Aset Foto Seragam + Unggah Manual
  const [photoAssets, setPhotoAssets] = useState<MarketingPhotoAsset[]>(INITIAL_PHOTO_ASSETS);
  const [busyPhotoSlot, setBusyPhotoSlot] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Menu 4: Video 20 Detik (Saldo MarkasAI + 2 Klip x 10 dtk + Gabung Video)
  const [markasAccount, setMarkasAccount] = useState<MarkasAccountInfo | null>(null);
  const [checkingSaldo, setCheckingSaldo] = useState(false);
  const [clips, setClips] = useState<[MarketingVideoClipState, MarketingVideoClipState]>(
    INITIAL_VIDEO_CLIP_STATES,
  );
  const [videoAspect, setVideoAspect] = useState<'9:16' | '16:9'>('9:16');
  const [mergingVideo, setMergingVideo] = useState(false);
  const [mergedVideo, setMergedVideo] = useState<MarketingMergedVideo | null>(null);

  // Menu 5: Target Harian, ACC Telegram & Upload IG Gratis Chrome
  const [dailyTarget, setDailyTarget] = useState<number>(2);
  const [scheduleText, setScheduleText] = useState<string>('10.00 WIB & 19.00 WIB');
  const [accMediaType, setAccMediaType] = useState<'photo' | 'video'>('photo');
  const [sendingTelegram, setSendingTelegram] = useState(false);
  const [checkingAcc, setCheckingAcc] = useState(false);
  const [queue, setQueue] = useState<MarketingQueueItem[]>([]);

  // Shared toast/feedback banner
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const pollTimersRef = useRef<Record<number, number>>({});

  const selectedIdea = useMemo(
    () => ideas.find((i) => i.id === selectedIdeaId) ?? ideas[0],
    [ideas, selectedIdeaId],
  );

  const selectedTelegramPhoto = useMemo(
    () => photoAssets.find((a) => a.selectedForTelegram) ?? photoAssets[0],
    [photoAssets],
  );

  const notify = useCallback((kind: 'ok' | 'err' | 'info', text: string) => {
    setNotice({ kind, text });
  }, []);

  const copyText = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      notify('err', 'Gagal menyalin teks. Silakan blok dan salin manual.');
    }
  }, [notify]);

  const fetchKeyStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/marketing/keys', { cache: 'no-store' });
      if (res.ok) {
        setKeyStatus((await res.json()) as MarketingApiKeyStatus);
      }
    } catch {
      // Abaikan bila server belum siap
    }
  }, []);

  const fetchQueue = useCallback(async () => {
    try {
      const res = await fetch('/api/marketing/queue', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { items?: MarketingQueueItem[] };
        setQueue(data.items ?? []);
      }
    } catch {
      // Abaikan
    }
  }, []);

  useEffect(() => {
    void fetchKeyStatus();
    void fetchQueue();
    const timers = pollTimersRef.current;
    return () => {
      Object.values(timers).forEach((id) => window.clearTimeout(id));
    };
  }, [fetchKeyStatus, fetchQueue]);

  // Push live stats to 3D wall board
  useEffect(() => {
    if (!onStatsChange) return;
    onStatsChange({
      brandName: product.brandName,
      productName: product.productName,
      photosReady: photoAssets.filter((a) => Boolean(a.imageUrl)).length,
      clipsReady: clips.filter((c) => c.status === 'ready').length,
      mergedReady: Boolean(mergedVideo),
      dailyTarget,
      approvedToday: queue.filter((q) => q.status === 'approved' || q.status === 'posted').length,
      pendingAcc: queue.filter((q) => q.status === 'pending_acc').length,
    });
  }, [clips, dailyTarget, mergedVideo, onStatsChange, photoAssets, product.brandName, product.productName, queue]);

  // === MENU 1: GEMINI HANDLERS ===
  const handleGenerateIdeasWithGemini = async () => {
    setIdeasLoading(true);
    setNotice(null);
    try {
      const res = await fetch('/api/marketing/gemini/generate-ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        painPoints?: string[];
        ideas?: MarketingIdeaItem[];
        photoIdeas?: MarketingPhotoIdea[];
        videoClips?: MarketingVideoClipPlan[];
      };
      if (!res.ok || !data.ok) {
        notify('err', data.error || 'Gagal menyusun ide dengan Gemini.');
        return;
      }
      if (data.painPoints?.length) setPainPoints(data.painPoints);
      if (data.ideas?.length) {
        setIdeas(data.ideas);
        setSelectedIdeaId(data.ideas[0].id);
      }
      if (data.photoIdeas?.length) setPhotoIdeas(data.photoIdeas);
      if (data.videoClips?.length) {
        setVideoPlans(data.videoClips);
        setClips((prev) => [
          { ...prev[0], prompt: data.videoClips![0]?.prompt || prev[0].prompt },
          { ...prev[1], prompt: data.videoClips![1]?.prompt || prev[1].prompt },
        ]);
      }
      notify('ok', 'Berhasil memperbarui 5 keluhan, 15 ide konten, 3 ide foto & skenario video 2x10 detik.');
    } catch {
      notify('err', 'Tidak dapat menghubungi server untuk generate Gemini.');
    } finally {
      setIdeasLoading(false);
    }
  };

  const handleGenerateCaption = async () => {
    if (!selectedIdea) return;
    setCaptionLoading(true);
    setNotice(null);
    try {
      const res = await fetch('/api/marketing/gemini/generate-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product,
          ideaTitle: selectedIdea.title,
          painPointRef: selectedIdea.painPointRef,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        hook?: string;
        caption?: string;
        hashtags?: string;
      };
      if (!res.ok || !data.ok) {
        notify('err', data.error || 'Gagal membuat caption.');
        return;
      }
      setIdeas((prev) =>
        prev.map((item) =>
          item.id === selectedIdea.id
            ? {
                ...item,
                hook: data.hook || item.hook,
                caption: data.caption || item.caption,
                hashtags: data.hashtags || item.hashtags,
              }
            : item,
        ),
      );
      notify('ok', 'Caption maks. 2 paragraf berhasil diperbarui sesuai gaya bahasa terkunci.');
    } catch {
      notify('err', 'Gagal menghubungi layanan Gemini server.');
    } finally {
      setCaptionLoading(false);
    }
  };

  // === MENU 3: PHOTO MANUAL UPLOAD & MARKASAI ===
  const handleManualPhotoUpload = async (slot: number, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('err', 'Pilih file gambar JPG, PNG, atau WebP.');
      return;
    }
    setBusyPhotoSlot(slot);
    setNotice(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Gagal membaca file'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/marketing/upload-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot, dataUrl }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        filename?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        notify('err', data.error || 'Gagal mengunggah foto manual.');
        return;
      }

      setFailedImages((prev) => ({ ...prev, [`asset-0${slot}`]: false }));
      setPhotoAssets((prev) =>
        prev.map((asset) =>
          asset.slot === slot
            ? {
                ...asset,
                imageUrl: data.url!,
                filename: data.filename,
                source: 'manual_upload',
                updatedAt: new Date().toISOString(),
              }
            : asset,
        ),
      );
      notify('ok', `Foto #0${slot} berhasil diunggah manual ke server lokal (gratis, tanpa R2/Cloudinary).`);
    } catch {
      notify('err', 'Terjadi kesalahan saat mengunggah foto manual.');
    } finally {
      setBusyPhotoSlot(null);
    }
  };

  const handleGenerateMarkasPhoto = async (asset: MarketingPhotoAsset) => {
    setBusyPhotoSlot(asset.slot);
    setNotice(null);
    try {
      const res = await fetch('/api/marketing/markas/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot: asset.slot,
          prompt: asset.prompt,
          aspectRatio: '16:9',
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        filename?: string;
        creditsUsed?: number;
        creditsRemaining?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        notify('err', data.error || 'Gagal membuat foto via MarkasAI.');
        return;
      }

      setFailedImages((prev) => ({ ...prev, [asset.id]: false }));
      setPhotoAssets((prev) =>
        prev.map((item) =>
          item.slot === asset.slot
            ? {
                ...item,
                imageUrl: data.url!,
                filename: data.filename,
                source: 'markas_ai',
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      notify(
        'ok',
        `Foto #0${asset.slot} dibuat via MarkasAI (terpakai ${data.creditsUsed ?? 0.1} kredit${
          typeof data.creditsRemaining === 'number' ? `, sisa ${data.creditsRemaining}` : ''
        }).`,
      );
    } catch {
      notify('err', 'Gagal menghubungi MarkasAI Image API.');
    } finally {
      setBusyPhotoSlot(null);
    }
  };

  // === MENU 4: MARKASAI SALDO, UPLOAD VIDEO, GENERATE 2x10s & MERGE 20s ===
  const handleCheckMarkasSaldo = async () => {
    setCheckingSaldo(true);
    setNotice(null);
    try {
      const res = await fetch('/api/marketing/markas/me', { cache: 'no-store' });
      const data = (await res.json()) as MarkasAccountInfo;
      setMarkasAccount(data);
      if (data.ok) {
        notify('ok', `Saldo MarkasAI aktif: ${data.credits.balance} kredit.`);
      } else {
        notify('err', data.error || 'Gagal mengecek saldo MarkasAI.');
      }
    } catch {
      notify('err', 'Tidak dapat menghubungi server untuk cek saldo MarkasAI.');
    } finally {
      setCheckingSaldo(false);
    }
  };

  const pollMarkasVideo = useCallback(
    (clipNumber: 1 | 2, jobId: string) => {
      const idx = clipNumber - 1;
      const runPoll = async () => {
        try {
          const res = await fetch(
            `/api/marketing/markas/video/${encodeURIComponent(jobId)}?clip=${clipNumber}`,
            { cache: 'no-store' },
          );
          const data = (await res.json()) as {
            ok?: boolean;
            status?: string;
            queuePosition?: number | null;
            localUrl?: string;
            filename?: string;
            refunded?: boolean;
            creditsRemaining?: number;
            error?: string | null;
          };

          if (data.status === 'succeeded' && data.localUrl) {
            setClips((prev) => {
              const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
              next[idx] = {
                ...next[idx],
                status: 'ready',
                videoUrl: data.localUrl!,
                filename: data.filename || null,
                source: 'markas_ai',
                progressText: 'Selesai & diunduh ke server lokal (10 detik).',
                error: null,
                updatedAt: new Date().toISOString(),
              };
              return next;
            });
            notify('ok', `Klip ${clipNumber} (10 detik) selesai dibuat via MarkasAI!`);
            return;
          }

          if (data.status === 'failed' || data.status === 'canceled') {
            setClips((prev) => {
              const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
              next[idx] = {
                ...next[idx],
                status: 'failed',
                progressText: null,
                refunded: Boolean(data.refunded),
                error:
                  data.error ||
                  (data.status === 'canceled'
                    ? 'Job dibatalkan (auto-refund kredit).'
                    : 'Render video gagal (auto-refund kredit).'),
              };
              return next;
            });
            return;
          }

          setClips((prev) => {
            const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
            next[idx] = {
              ...next[idx],
              status: data.status === 'running' ? 'running' : 'queued',
              progressText:
                data.status === 'running'
                  ? 'Sedang merender video 10 detik di MarkasAI…'
                  : `Dalam antrean MarkasAI${data.queuePosition ? ` (#${data.queuePosition})` : ''}…`,
            };
            return next;
          });

          pollTimersRef.current[clipNumber] = window.setTimeout(() => void runPoll(), 6000);
        } catch {
          pollTimersRef.current[clipNumber] = window.setTimeout(() => void runPoll(), 8000);
        }
      };

      window.clearTimeout(pollTimersRef.current[clipNumber]);
      pollTimersRef.current[clipNumber] = window.setTimeout(() => void runPoll(), 5000);
    },
    [notify],
  );

  const handleGenerateMarkasVideo = async (clipNumber: 1 | 2) => {
    const idx = clipNumber - 1;
    const clip = clips[idx];
    setNotice(null);

    setClips((prev) => {
      const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
      next[idx] = {
        ...next[idx],
        status: 'queued',
        error: null,
        progressText: 'Mengirim permintaan video 10 detik ke MarkasAI…',
      };
      return next;
    });

    // Optional I2V reference image from selected photo slot
    let inputImage: string | undefined;
    if (clip.refImageSlot) {
      const refAsset = photoAssets.find((a) => a.slot === clip.refImageSlot);
      if (refAsset?.imageUrl) {
        const converted = await imageUrlToDataUrl(refAsset.imageUrl);
        if (converted) inputImage = converted;
      }
    }

    try {
      const res = await fetch('/api/marketing/markas/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clipNumber,
          prompt: clip.prompt,
          aspectRatio: videoAspect,
          ...(inputImage ? { inputImage } : {}),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        jobId?: string;
        creditsUsed?: number;
        creditsRemaining?: number;
        queuePosition?: number | null;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.jobId) {
        setClips((prev) => {
          const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
          next[idx] = {
            ...next[idx],
            status: 'failed',
            progressText: null,
            error: data.error || 'Gagal memulai video MarkasAI.',
          };
          return next;
        });
        notify('err', data.error || 'Gagal memulai video MarkasAI.');
        return;
      }

      setClips((prev) => {
        const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
        next[idx] = {
          ...next[idx],
          status: 'queued',
          jobId: data.jobId!,
          creditsUsed: data.creditsUsed ?? 0.5,
          progressText: `Job dimulai (${data.jobId})${data.queuePosition ? ` · antrean #${data.queuePosition}` : ''}`,
        };
        return next;
      });
      pollMarkasVideo(clipNumber, data.jobId);
      notify(
        'info',
        `Klip ${clipNumber} mulai diproses MarkasAI (0,5 kredit). Hasil akan otomatis diunduh saat selesai.`,
      );
    } catch {
      setClips((prev) => {
        const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
        next[idx] = {
          ...next[idx],
          status: 'failed',
          progressText: null,
          error: 'Gagal menghubungi server untuk render video.',
        };
        return next;
      });
    }
  };

  const handleCancelMarkasVideo = async (clipNumber: 1 | 2) => {
    const idx = clipNumber - 1;
    const jobId = clips[idx].jobId;
    if (!jobId) return;
    window.clearTimeout(pollTimersRef.current[clipNumber]);
    try {
      const res = await fetch(`/api/marketing/markas/video/${encodeURIComponent(jobId)}/cancel`, {
        method: 'POST',
      });
      if (res.ok) {
        setClips((prev) => {
          const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
          next[idx] = {
            ...next[idx],
            status: 'empty',
            jobId: null,
            progressText: null,
            error: null,
            refunded: true,
          };
          return next;
        });
        notify('ok', `Job Klip ${clipNumber} dibatalkan dan 0,5 kredit dikembalikan otomatis.`);
      }
    } catch {
      notify('err', 'Gagal membatalkan job video.');
    }
  };

  const handleManualVideoUpload = async (clipNumber: 1 | 2, file: File | undefined) => {
    if (!file) return;
    const idx = clipNumber - 1;
    setNotice(null);
    setClips((prev) => {
      const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
      next[idx] = {
        ...next[idx],
        status: 'uploading',
        progressText: `Mengunggah ${file.name}…`,
        error: null,
      };
      return next;
    });

    try {
      const res = await fetch(`/api/marketing/upload-video?clip=${clipNumber}`, {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'video/mp4',
        },
        body: file,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        filename?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        setClips((prev) => {
          const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
          next[idx] = {
            ...next[idx],
            status: 'failed',
            progressText: null,
            error: data.error || 'Gagal mengunggah video manual.',
          };
          return next;
        });
        return;
      }

      setMergedVideo(null);
      setClips((prev) => {
        const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
        next[idx] = {
          ...next[idx],
          status: 'ready',
          videoUrl: data.url!,
          filename: data.filename || null,
          source: 'manual_upload',
          progressText: 'Video manual siap digabung.',
          error: null,
          updatedAt: new Date().toISOString(),
        };
        return next;
      });
      notify('ok', `Klip ${clipNumber} berhasil diunggah manual (gratis dari Gemini / Flow / Kling).`);
    } catch {
      setClips((prev) => {
        const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
        next[idx] = {
          ...next[idx],
          status: 'failed',
          progressText: null,
          error: 'Koneksi terputus saat mengunggah video.',
        };
        return next;
      });
    }
  };

  const handleMerge20sVideo = async () => {
    if (!clips[0].filename || !clips[1].filename) {
      notify('err', 'Lengkapi Klip 1 (10 dtk) dan Klip 2 (10 dtk) terlebih dahulu sebelum digabung.');
      return;
    }
    setMergingVideo(true);
    setNotice(null);
    try {
      const res = await fetch('/api/marketing/merge-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clip1Filename: clips[0].filename,
          clip2Filename: clips[1].filename,
          aspectRatio: videoAspect,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        url?: string;
        filename?: string;
        durationSec?: number;
        sizeBytes?: number;
        aspectRatio?: '9:16' | '16:9';
        mergedAt?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        notify('err', data.error || 'Gagal menggabungkan video 20 detik.');
        return;
      }

      setMergedVideo({
        videoUrl: data.url,
        filename: data.filename || 'video-20dtk.mp4',
        durationSec: data.durationSec || 20,
        sizeBytes: data.sizeBytes || 0,
        aspectRatio: data.aspectRatio || videoAspect,
        mergedAt: data.mergedAt || new Date().toISOString(),
      });
      setAccMediaType('video');
      notify('ok', 'Video 20 detik (2 × 10 detik) berhasil digabung dengan FFmpeg dan siap dikirim ke Telegram ACC.');
    } catch {
      notify('err', 'Terjadi kesalahan saat menggabungkan video.');
    } finally {
      setMergingVideo(false);
    }
  };

  // === MENU 5: TELEGRAM ACC & FREE CHROME IG QUEUE ===
  const handleSendAccToTelegram = async () => {
    if (!selectedIdea) return;
    setSendingTelegram(true);
    setNotice(null);
    try {
      const isVideo = accMediaType === 'video' && Boolean(mergedVideo?.filename);
      let mediaDataUrl: string | undefined;
      if (!isVideo && selectedTelegramPhoto && !selectedTelegramPhoto.filename) {
        const converted = await imageUrlToDataUrl(selectedTelegramPhoto.imageUrl);
        if (converted) mediaDataUrl = converted;
      }

      const res = await fetch('/api/marketing/telegram/send-acc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ideaTitle: selectedIdea.title,
          caption: selectedIdea.caption,
          hashtags: selectedIdea.hashtags,
          scheduledSlot: `Target ${dailyTarget}/hari · ${scheduleText}`,
          mediaType: isVideo ? 'video' : 'photo',
          mediaFilename: isVideo ? mergedVideo?.filename : selectedTelegramPhoto?.filename,
          mediaDataUrl,
          fallbackUrl: isVideo ? mergedVideo?.videoUrl : selectedTelegramPhoto?.imageUrl,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        item?: MarketingQueueItem;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        notify('err', data.error || 'Gagal mengirim contoh konten ke Telegram.');
        return;
      }
      if (data.item) {
        setQueue((prev) => [data.item!, ...prev.filter((i) => i.id !== data.item!.id)]);
      }
      notify('ok', data.message || 'Konten ACC berhasil dikirim ke Telegram.');
    } catch {
      notify('err', 'Tidak dapat menghubungi server Telegram.');
    } finally {
      setSendingTelegram(false);
    }
  };

  const handleCheckTelegramAcc = async () => {
    setCheckingAcc(true);
    try {
      const res = await fetch('/api/marketing/telegram/check-acc', { cache: 'no-store' });
      const data = (await res.json()) as {
        ok?: boolean;
        updated?: number;
        items?: MarketingQueueItem[];
      };
      if (data.items) setQueue(data.items);
      if (data.updated && data.updated > 0) {
        notify('ok', `${data.updated} status ACC dari Telegram HP berhasil diperbarui!`);
      } else {
        notify('info', 'Belum ada klik tombol ACC baru dari Telegram.');
      }
    } catch {
      notify('err', 'Gagal mengecek balasan ACC Telegram.');
    } finally {
      setCheckingAcc(false);
    }
  };

  const handleUpdateQueueStatus = async (
    id: string,
    status: MarketingQueueItem['status'],
  ) => {
    try {
      const res = await fetch(`/api/marketing/queue/${encodeURIComponent(id)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { ok?: boolean; item?: MarketingQueueItem };
      if (data.ok && data.item) {
        setQueue((prev) => prev.map((it) => (it.id === id ? data.item! : it)));
      }
    } catch {
      notify('err', 'Gagal memperbarui status antrean.');
    }
  };

  const handleDeleteQueueItem = async (id: string) => {
    try {
      const res = await fetch(`/api/marketing/queue/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setQueue((prev) => prev.filter((it) => it.id !== id));
      }
    } catch {
      notify('err', 'Gagal menghapus item antrean.');
    }
  };

  const surfaceShellClass = transparentMode
    ? 'bg-[#EAEFF4]/64 border-white/60'
    : 'bg-[#E5EBF1]/95 border-white/70';

  const cardSurfaceClass = transparentMode
    ? 'bg-white/74 border-white/70'
    : 'bg-[#F8FAFC] border-[#D8E0E8]';

  const tabs: Array<{ id: MarketingTab; label: string }> = [
    { id: 'produk', label: '1. Produk & Ide' },
    { id: 'skenario', label: '2. Ide Foto & Video' },
    { id: 'foto', label: '3. Aset Foto (5)' },
    { id: 'video', label: '4. Video 20 Detik' },
    { id: 'acc', label: '5. ACC Telegram & IG' },
  ];

  const captionParagraphCount = useMemo(() => {
    if (!selectedIdea?.caption) return 0;
    return selectedIdea.caption
      .split(/\n{2,}/)
      .map((s) => s.trim())
      .filter(Boolean).length;
  }, [selectedIdea?.caption]);

  return (
    <div className="fixed inset-x-0 bottom-0 top-14 z-30 flex items-center justify-center p-2 sm:p-4 lg:p-6">
      <button
        type="button"
        aria-label="Tutup panel Divisi Marketing kembali ke tampilan 3D"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#0F172A]/12"
      />

      <section
        aria-label="Panel Kerja Divisi Marketing AI Sosmed"
        className={`relative z-10 flex max-h-full w-full max-w-[1120px] flex-col overflow-hidden rounded-2xl border shadow-[0_18px_50px_rgba(15,23,42,0.18)] transition-colors duration-200 ${surfaceShellClass}`}
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          <div className="min-w-0">
            <h2 className="text-lg font-bold tracking-tight text-[#111827] sm:text-[21px]">
              {MARKETING_DIVISION.name} — {OFFICE_BRAND.company}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569] sm:text-[13px]">
              {product.brandName} · {product.productName} ({formatRupiahSpaced(product.priceRupiah)}) · Upload IG gratis lewat Chrome laptop
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setKeyModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FDBA74] bg-[#FFF7ED] px-3.5 text-xs font-semibold text-[#9A3412] transition-colors hover:bg-[#FFEDD5] focus-visible:outline-2 focus-visible:outline-[#C2410C]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Pengaturan Kunci (API)
            </button>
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

        {/* 5-Menu Tab Bar */}
        <div className="flex min-h-[44px] shrink-0 items-end gap-1 overflow-x-auto overflow-y-hidden border-b border-[#CDD6E0] px-4 sm:px-6">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 whitespace-nowrap rounded-t-lg px-3.5 py-2.5 text-xs leading-normal font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[#C2410C] sm:text-[13px] ${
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

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {notice && (
            <div
              className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs font-medium ${
                notice.kind === 'ok'
                  ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]'
                  : notice.kind === 'err'
                    ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                    : 'border-[#BAE6FD] bg-[#F0F9FF] text-[#0C4A6E]'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="shrink-0 font-semibold underline opacity-80 hover:opacity-100"
              >
                Tutup
              </button>
            </div>
          )}

          {/* ==================== MENU 1: PRODUK, 5 KELUHAN, 15 IDE & KUNCI GAYA BAHASA ==================== */}
          {activeTab === 'produk' && (
            <div className="space-y-4">
              {/* Data Produk + Generate Ulang */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">Data Produk Usaha</h3>
                    <p className="text-xs text-[#64748B]">
                      Contoh awal siap pakai — ubah sesuai usaha Anda lalu klik Buat Ulang dengan Gemini bila perlu.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={ideasLoading}
                    onClick={() => void handleGenerateIdeasWithGemini()}
                    className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#C2410C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-60"
                  >
                    {ideasLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {ideasLoading ? 'Menyusun Ide…' : 'Susun Ulang Ide (Gemini)'}
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569]">Nama Brand</label>
                    <input
                      type="text"
                      value={product.brandName}
                      onChange={(e) => setProduct((p) => ({ ...p, brandName: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569]">Nama Produk</label>
                    <input
                      type="text"
                      value={product.productName}
                      onChange={(e) => setProduct((p) => ({ ...p, productName: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569]">Kemasan / Berat</label>
                    <input
                      type="text"
                      value={product.packaging}
                      onChange={(e) => setProduct((p) => ({ ...p, packaging: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569]">Harga Jual (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={product.priceRupiah}
                      onChange={(e) =>
                        setProduct((p) => ({ ...p, priceRupiah: Math.max(0, Number(e.target.value) || 0) }))
                      }
                      className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 font-mono text-xs tabular-nums text-[#0F172A]"
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569]">Keunggulan Utama</label>
                    <input
                      type="text"
                      value={product.mainBenefit}
                      onChange={(e) => setProduct((p) => ({ ...p, mainBenefit: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#475569]">Ajakan Pesan (CTA)</label>
                    <input
                      type="text"
                      value={product.ctaLink}
                      onChange={(e) => setProduct((p) => ({ ...p, ctaLink: e.target.value }))}
                      className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </div>
                </div>
              </div>

              {/* 5 Keluhan Pembeli & Kunci Aturan Gaya Bahasa */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    5 Keluhan Nyata Pembeli
                  </h3>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Dasar agar setiap konten terasa relevan dan langsung menjawab keraguan calon pembeli.
                  </p>
                  <div className="mt-3 space-y-2">
                    {painPoints.map((pt, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <span className="mt-2 font-mono text-[11px] font-semibold text-[#C2410C]">
                          0{idx + 1}.
                        </span>
                        <input
                          type="text"
                          value={pt}
                          onChange={(e) =>
                            setPainPoints((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v)),
                            )
                          }
                          className="h-9 flex-1 rounded-lg border border-[#DCE4EC] bg-white px-3 text-xs text-[#1E293B]"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                        <Lock className="h-3.5 w-3.5 text-[#0F5C4D]" />
                        Kunci Aturan Gaya Bahasa Brand
                      </h3>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        Aturan tetap: maks. 2 paragraf HP, alur keluhan → solusi → hasil, jaga citra tim &amp; tanpa &ldquo;DM/komen&rdquo; di suara video.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProduct((p) => ({ ...p, toneLocked: !p.toneLocked }))}
                      className={`h-8 shrink-0 rounded-lg border px-3 text-[11px] font-semibold ${
                        product.toneLocked
                          ? 'border-[#0F5C4D] bg-[#ECFDF5] text-[#0F5C4D]'
                          : 'border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      {product.toneLocked ? 'Terkunci' : 'Buka Edit'}
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {product.toneRules.map((rule, idx) => (
                      <textarea
                        key={idx}
                        rows={2}
                        disabled={product.toneLocked}
                        value={rule}
                        onChange={(e) =>
                          setProduct((p) => ({
                            ...p,
                            toneRules: p.toneRules.map((r, i) => (i === idx ? e.target.value : r)),
                          }))
                        }
                        className="w-full rounded-lg border border-[#DCE4EC] bg-white px-3 py-2 text-xs leading-relaxed text-[#334155] disabled:bg-[#F1F5F9]"
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* 15 Ide Konten + Editor Caption Maks. 2 Paragraf */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className={`rounded-xl border p-4 lg:col-span-5 ${cardSurfaceClass}`}>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    15 Ide Konten ({ideas.length})
                  </h3>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Klik salah satu ide untuk membuka draf tulisan maks. 2 paragrafnya.
                  </p>
                  <div className="mt-3 max-h-[360px] divide-y divide-[#E2E8F0] overflow-y-auto rounded-lg border border-[#E2E8F0] bg-white">
                    {ideas.map((item, idx) => {
                      const active = item.id === selectedIdea?.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedIdeaId(item.id)}
                          className={`w-full px-3 py-2.5 text-left transition-colors ${
                            active ? 'bg-[#FFF7ED]' : 'hover:bg-[#F8FAFC]'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                active ? 'text-[#9A3412]' : 'text-[#0F172A]'
                              }`}
                            >
                              {String(idx + 1).padStart(2, '0')}. {item.title}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                            {item.angle} · Menjawab: {item.painPointRef}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className={`rounded-xl border p-4 lg:col-span-7 ${cardSurfaceClass}`}>
                  {selectedIdea && (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-[#64748B]">
                            Pratinjau HP · {selectedIdea.angle} · {captionParagraphCount} paragraf
                            {captionParagraphCount > 2 ? ' (ringkas jadi maks. 2 paragraf)' : ' (ideal)'}
                          </p>
                          <h3 className="mt-0.5 text-sm font-bold text-[#0F172A]">
                            {selectedIdea.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={captionLoading}
                            onClick={() => void handleGenerateCaption()}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FDBA74] bg-[#FFF7ED] px-3 text-xs font-semibold text-[#9A3412] hover:bg-[#FFEDD5] disabled:opacity-60"
                          >
                            {captionLoading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            Tulis Ulang
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                'caption-active',
                                `${selectedIdea.caption}\n\n${selectedIdea.hashtags}`,
                              )
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#11223A] px-3 text-xs font-semibold text-white hover:bg-[#1E3354]"
                          >
                            {copiedId === 'caption-active' ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            {copiedId === 'caption-active' ? 'Disalin' : 'Salin Caption'}
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 space-y-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#475569]">
                            Kalimat Pembuka Jujur (Anti-Brosur / Hook)
                          </label>
                          <input
                            type="text"
                            value={selectedIdea.hook}
                            onChange={(e) =>
                              setIdeas((prev) =>
                                prev.map((it) =>
                                  it.id === selectedIdea.id ? { ...it, hook: e.target.value } : it,
                                ),
                              )
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#475569]">
                            Tulisan / Caption (maks. 2 paragraf enak dibaca di HP)
                          </label>
                          <textarea
                            rows={6}
                            value={selectedIdea.caption}
                            onChange={(e) =>
                              setIdeas((prev) =>
                                prev.map((it) =>
                                  it.id === selectedIdea.id ? { ...it, caption: e.target.value } : it,
                                ),
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[13px] leading-relaxed text-[#0F172A]"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-[#475569]">
                            Hashtag
                          </label>
                          <input
                            type="text"
                            value={selectedIdea.hashtags}
                            onChange={(e) =>
                              setIdeas((prev) =>
                                prev.map((it) =>
                                  it.id === selectedIdea.id ? { ...it, hashtags: e.target.value } : it,
                                ),
                              )
                            }
                            className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#334155]"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== MENU 2: 3 IDE FOTO & URUTAN ADEGAN VIDEO 2x10 DETIK ==================== */}
          {activeTab === 'skenario' && (
            <div className="space-y-4">
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <h3 className="text-sm font-bold text-[#0F172A]">
                  3 Ide Foto Usaha Seragam ({product.brandName})
                </h3>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Salin prompt ini untuk membuat foto gratis di Google Gemini / Flow / Kling, atau langsung pakai di menu 3. Aset Foto (5).
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-3">
                  {photoIdeas.map((pIdea, idx) => (
                    <div
                      key={pIdea.id}
                      className="flex flex-col justify-between rounded-xl border border-[#DCE4EC] bg-white p-4"
                    >
                      <div>
                        <p className="font-mono text-[11px] font-semibold text-[#C2410C]">
                          Ide Foto 0{idx + 1}
                        </p>
                        <h4 className="mt-0.5 text-sm font-bold text-[#0F172A]">{pIdea.title}</h4>
                        <dl className="mt-2.5 space-y-1.5 text-xs text-[#475569]">
                          <div>
                            <dt className="font-semibold text-[#1E293B]">Sudut kamera:</dt>
                            <dd>{pIdea.angle}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#1E293B]">Properti wajar:</dt>
                            <dd>{pIdea.props}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#1E293B]">Pencahayaan:</dt>
                            <dd>{pIdea.lighting}</dd>
                          </div>
                        </dl>
                        <textarea
                          rows={4}
                          value={pIdea.prompt}
                          onChange={(e) =>
                            setPhotoIdeas((prev) =>
                              prev.map((x) => (x.id === pIdea.id ? { ...x, prompt: e.target.value } : x)),
                            )
                          }
                          className="mt-3 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] leading-relaxed text-[#334155]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(pIdea.id, pIdea.prompt)}
                        className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                      >
                        {copiedId === pIdea.id ? (
                          <Check className="h-3.5 w-3.5 text-[#0F5C4D]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === pIdea.id ? 'Prompt Disalin' : 'Salin Prompt Foto'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Strictly 2 x 10 seconds video plan */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Urutan Adegan Video 20 Detik (Tepat 2 Potongan × 10 Detik)
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Alur makan wajar bersama nasi hangat + lauk harian agar realistis dan hemat biaya kredit (bukan 4 atau 5 klip).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('video')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#C2410C] px-3 text-xs font-semibold text-white hover:bg-[#9A3412]"
                  >
                    <Film className="h-3.5 w-3.5" />
                    Buka Studio Video 20 Detik
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                  {videoPlans.map((plan) => (
                    <div
                      key={plan.clipNumber}
                      className="flex flex-col justify-between rounded-xl border border-[#DCE4EC] bg-white p-4"
                    >
                      <div>
                        <p className="font-mono text-[11px] font-semibold text-[#C2410C]">
                          {plan.timeRange} · Vertikal 9:16
                        </p>
                        <h4 className="mt-0.5 text-sm font-bold text-[#0F172A]">{plan.title}</h4>
                        <dl className="mt-2.5 space-y-1.5 text-xs text-[#475569]">
                          <div>
                            <dt className="font-semibold text-[#1E293B]">Adegan wajar:</dt>
                            <dd>{plan.action}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#1E293B]">Gerak kamera:</dt>
                            <dd>{plan.camera}</dd>
                          </div>
                          <div>
                            <dt className="font-semibold text-[#1E293B]">Kalimat suara / teks layar:</dt>
                            <dd>&ldquo;{plan.spokenHint}&rdquo;</dd>
                          </div>
                        </dl>
                        <textarea
                          rows={4}
                          value={plan.prompt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setVideoPlans((prev) =>
                              prev.map((x) =>
                                x.clipNumber === plan.clipNumber ? { ...x, prompt: val } : x,
                              ),
                            );
                            setClips((prev) => {
                              const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
                              next[plan.clipNumber - 1] = {
                                ...next[plan.clipNumber - 1],
                                prompt: val,
                              };
                              return next;
                            });
                          }}
                          className="mt-3 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-[11px] leading-relaxed text-[#334155]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(`vid-plan-${plan.clipNumber}`, plan.prompt)}
                        className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                      >
                        {copiedId === `vid-plan-${plan.clipNumber}` ? (
                          <Check className="h-3.5 w-3.5 text-[#0F5C4D]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedId === `vid-plan-${plan.clipNumber}`
                          ? 'Prompt Disalin'
                          : 'Salin Prompt (Gemini / Flow / Kling)'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== MENU 3: ASET FOTO 5 KARTU SERAGAM + UNGGAH MANUAL ==================== */}
          {activeTab === 'foto' && (
            <div className="space-y-4">
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      5 Kartu Aset Foto Usaha Seragam
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Foto asli bergaya pencahayaan dapur seragam. Anda bebas mengganti tiap kartu lewat tombol <strong>Unggah Manual</strong> (dari Gemini/Flow/HP) atau generate otomatis via <strong>MarkasAI</strong> (0,1 kredit).
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#0F5C4D] tabular-nums">
                    {photoAssets.filter((a) => Boolean(a.imageUrl)).length}/5 siap
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photoAssets.map((asset) => {
                  const isBusy = busyPhotoSlot === asset.slot;
                  const isBroken = Boolean(failedImages[asset.id]);
                  const inputId = `manual-photo-${asset.slot}`;
                  return (
                    <article
                      key={asset.id}
                      className={`flex flex-col overflow-hidden rounded-xl border bg-white ${
                        asset.selectedForTelegram ? 'border-[#C2410C] ring-1 ring-[#C2410C]/40' : 'border-[#DCE4EC]'
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#EDE8E0]">
                        {!isBroken && asset.imageUrl ? (
                          <img
                            src={asset.imageUrl}
                            alt={asset.label}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [asset.id]: true }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-[#64748B]">
                            <ImageIcon className="h-7 w-7 opacity-60" />
                            <span className="mt-2 text-xs font-medium">{asset.label}</span>
                            <span className="mt-0.5 text-[11px]">Unggah foto manual</span>
                          </div>
                        )}

                        {isBusy && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0F172A]/60 text-white">
                            <Loader2 className="h-6 w-6 animate-spin" />
                            <span className="mt-2 text-xs font-semibold">Memproses foto…</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-3.5">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="text-xs font-bold text-[#0F172A]">{asset.label}</h4>
                            <span className="shrink-0 text-[10px] font-medium text-[#64748B]">
                              {asset.source === 'manual_upload'
                                ? 'Manual'
                                : asset.source === 'markas_ai'
                                  ? 'MarkasAI'
                                  : 'Studio'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#64748B]">{asset.angleLabel}</p>
                        </div>

                        <div className="mt-3 space-y-2">
                          <label className="flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#334155]">
                            <input
                              type="radio"
                              name="telegram-photo-choice"
                              checked={asset.selectedForTelegram}
                              onChange={() =>
                                setPhotoAssets((prev) =>
                                  prev.map((a) => ({
                                    ...a,
                                    selectedForTelegram: a.slot === asset.slot,
                                  })),
                                )
                              }
                              className="accent-[#C2410C]"
                            />
                            Pakai untuk sampel ACC Telegram
                          </label>

                          <div className="grid grid-cols-2 gap-2">
                            <label
                              htmlFor={inputId}
                              className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[11px] font-semibold text-[#1E293B] transition-colors hover:bg-[#F1F5F9] ${
                                isBusy ? 'pointer-events-none opacity-50' : ''
                              }`}
                            >
                              <Upload className="h-3 w-3" />
                              Unggah Manual
                            </label>
                            <input
                              id={inputId}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                void handleManualPhotoUpload(asset.slot, file);
                                e.target.value = '';
                              }}
                            />

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleGenerateMarkasPhoto(asset)}
                              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[#11223A] px-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#1E3354] disabled:opacity-50"
                            >
                              <Sparkles className="h-3 w-3" />
                              MarkasAI
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== MENU 4: VIDEO 20 DETIK (SALDO + 2x10 dtk + GABUNG) ==================== */}
          {activeTab === 'video' && (
            <div className="space-y-4">
              {/* Kartu Cek Saldo MarkasAI */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="flex items-center gap-1.5 text-sm font-bold text-[#0F172A]">
                      <Wallet className="h-4 w-4 text-[#C2410C]" />
                      Saldo MarkasAI Gateway (https://api.markasai.id)
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Tarif resmi: 0,1 kredit/foto T2I · 0,5 kredit/video 10 detik · Auto-refund 100% jika gagal. Atau unggah video gratis dari Google Flow / Kling.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={markasAccount?.topupUrl || 'https://markasai.id/akun/kredit/topup?app=markas-api'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                    >
                      Top-Up Kredit
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={checkingSaldo}
                      onClick={() => void handleCheckMarkasSaldo()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#11223A] px-3.5 text-xs font-semibold text-white hover:bg-[#1E3354] disabled:opacity-60"
                    >
                      {checkingSaldo ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Cek Saldo
                    </button>
                  </div>
                </div>

                {markasAccount && (
                  <div
                    className={`mt-3 grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-3 ${
                      markasAccount.ok
                        ? 'border-[#A7F3D0] bg-[#ECFDF5]'
                        : 'border-[#FECACA] bg-[#FEF2F2]'
                    }`}
                  >
                    {markasAccount.ok ? (
                      <>
                        <div>
                          <p className="text-[11px] font-medium text-[#065F46]">Sisa Saldo Kredit</p>
                          <p className="font-mono text-lg font-bold tabular-nums text-[#064E3B]">
                            {markasAccount.credits.balance} kredit
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-[#065F46]">Cukup Untuk</p>
                          <p className="font-mono text-sm font-semibold tabular-nums text-[#064E3B]">
                            ±{Math.floor(markasAccount.credits.balance / 0.5)} video 10 dtk ·{' '}
                            {Math.floor(markasAccount.credits.balance / 0.1)} foto
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-[#065F46]">Akun / Kunci</p>
                          <p className="truncate text-xs font-semibold text-[#064E3B]">
                            {markasAccount.customer?.name || markasAccount.customer?.email || 'Aktif'} ·{' '}
                            {markasAccount.apiKeyPrefix}
                          </p>
                        </div>
                      </>
                    ) : (
                      <div className="sm:col-span-3 text-xs font-medium text-[#991B1B]">
                        {markasAccount.error}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Aspect ratio switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <p className="text-xs font-medium text-[#475569]">
                  Format output video 20 detik (tepat 2 potongan × 10 detik):
                </p>
                <div className="flex items-center gap-1 rounded-lg bg-[#D7E0E9]/85 p-1">
                  {(['9:16', '16:9'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setVideoAspect(ratio)}
                      className={`h-7 rounded-md px-3 font-mono text-[11px] font-semibold transition-colors ${
                        videoAspect === ratio
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {ratio === '9:16' ? '9:16 Reels' : '16:9 Landscape'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Strictly 2 Clips x 10s */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {clips.map((clip, idx) => {
                  const plan = videoPlans[idx];
                  const isWorking = clip.status === 'uploading' || clip.status === 'queued' || clip.status === 'running';
                  const inputId = `manual-video-${clip.clipNumber}`;
                  return (
                    <div key={clip.clipNumber} className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-[11px] font-semibold text-[#C2410C]">
                            Klip {clip.clipNumber} · {plan?.timeRange || (clip.clipNumber === 1 ? '00–10 detik' : '10–20 detik')}
                          </p>
                          <h4 className="mt-0.5 text-sm font-bold text-[#0F172A]">
                            {plan?.title || `Potongan Video ${clip.clipNumber}`}
                          </h4>
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            clip.status === 'ready'
                              ? 'text-[#0F5C4D]'
                              : clip.status === 'failed'
                                ? 'text-[#B91C1C]'
                                : 'text-[#64748B]'
                          }`}
                        >
                          {clip.status === 'ready'
                            ? 'Siap 10 dtk'
                            : clip.status === 'running'
                              ? 'Merender…'
                              : clip.status === 'queued'
                                ? 'Antrean…'
                                : clip.status === 'uploading'
                                  ? 'Mengunggah…'
                                  : clip.status === 'failed'
                                    ? 'Gagal'
                                    : 'Belum ada'}
                        </span>
                      </div>

                      {/* Preview box */}
                      <div className="mt-3 flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border border-[#DCE4EC] bg-[#1E293B]/5">
                        {clip.videoUrl ? (
                          <video
                            src={clip.videoUrl}
                            controls
                            className="h-full w-full bg-black object-contain"
                          />
                        ) : isWorking ? (
                          <div className="flex flex-col items-center p-4 text-center text-[#334155]">
                            <Loader2 className="h-6 w-6 animate-spin text-[#C2410C]" />
                            <p className="mt-2 text-xs font-medium">{clip.progressText || 'Memproses…'}</p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center p-4 text-center text-[#64748B]">
                            <Film className="h-7 w-7 opacity-60" />
                            <p className="mt-2 text-xs font-medium">
                              Belum ada klip {clip.clipNumber} (10 detik)
                            </p>
                            <p className="mt-0.5 text-[11px]">
                              Unggah MP4 dari Flow/Kling atau buat otomatis lewat MarkasAI
                            </p>
                          </div>
                        )}
                      </div>

                      {clip.error && (
                        <p className="mt-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] font-medium text-[#991B1B]">
                          {clip.error}
                        </p>
                      )}

                      <div className="mt-3 space-y-2">
                        <label className="block text-[11px] font-semibold text-[#475569]">
                          Prompt Video 10 Detik (Adegan Nasi Hangat + Lauk)
                        </label>
                        <textarea
                          rows={3}
                          value={clip.prompt}
                          onChange={(e) => {
                            const val = e.target.value;
                            setClips((prev) => {
                              const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
                              next[idx] = { ...next[idx], prompt: val };
                              return next;
                            });
                          }}
                          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-[11px] leading-relaxed text-[#1E293B]"
                        />

                        <div className="flex items-center gap-2 text-[11px] text-[#475569]">
                          <span>Foto acuan MarkasAI (I2V):</span>
                          <select
                            value={clip.refImageSlot ?? ''}
                            onChange={(e) => {
                              const val = e.target.value ? Number(e.target.value) : null;
                              setClips((prev) => {
                                const next: [MarketingVideoClipState, MarketingVideoClipState] = [...prev];
                                next[idx] = { ...next[idx], refImageSlot: val };
                                return next;
                              });
                            }}
                            className="h-7 rounded-md border border-[#CBD5E1] bg-white px-2 text-[11px] text-[#0F172A]"
                          >
                            <option value="">Tanpa foto (T2V)</option>
                            {photoAssets.map((a) => (
                              <option key={a.slot} value={a.slot}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                          <label
                            htmlFor={inputId}
                            className={`inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] ${
                              isWorking ? 'pointer-events-none opacity-50' : ''
                            }`}
                          >
                            <Upload className="h-3.5 w-3.5" />
                            Unggah Video Manual
                          </label>
                          <input
                            id={inputId}
                            type="file"
                            accept="video/mp4,video/webm,video/quicktime"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              void handleManualVideoUpload(clip.clipNumber, file);
                              e.target.value = '';
                            }}
                          />

                          {isWorking && clip.jobId ? (
                            <button
                              type="button"
                              onClick={() => void handleCancelMarkasVideo(clip.clipNumber)}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Batalkan Job
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isWorking}
                              onClick={() => void handleGenerateMarkasVideo(clip.clipNumber)}
                              className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#11223A] px-3 text-xs font-semibold text-white hover:bg-[#1E3354] disabled:opacity-50"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Buat MarkasAI (0,5)
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Gabung Video 20 Detik */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Gabung Video 20 Detik (Klip 1 + Klip 2 via FFmpeg)
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Otomatis menyamakan ukuran ({videoAspect}) dan menggabungkan tepat 2 × 10 detik menjadi 1 file MP4 siap kirim ke Telegram ACC &amp; Instagram Reels.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={mergingVideo || !clips[0].filename || !clips[1].filename}
                    onClick={() => void handleMerge20sVideo()}
                    className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-lg bg-[#C2410C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-50"
                  >
                    {mergingVideo ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Film className="h-4 w-4" />
                    )}
                    {mergingVideo ? 'Menggabungkan Video…' : 'Gabung Video 20 Detik'}
                  </button>
                </div>

                {mergedVideo && (
                  <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-4 md:grid-cols-12">
                    <div className="md:col-span-6">
                      <video
                        src={mergedVideo.videoUrl}
                        controls
                        className="aspect-video w-full rounded-lg bg-black object-contain"
                      />
                    </div>
                    <div className="flex flex-col justify-between md:col-span-6">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
                          <CheckCircle2 className="h-4 w-4" />
                          Video 20 Detik Siap Tayang!
                        </p>
                        <p className="mt-1 text-xs text-[#064E3B]">
                          File: <span className="font-mono">{mergedVideo.filename}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-[#064E3B]">
                          Durasi: {mergedVideo.durationSec} detik · Rasio {mergedVideo.aspectRatio} · Ukuran{' '}
                          {(mergedVideo.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <a
                          href={mergedVideo.videoUrl}
                          download={mergedVideo.filename}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#059669] bg-white px-3.5 text-xs font-semibold text-[#065F46] hover:bg-[#D1FAE5]"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Unduh MP4 20 Detik
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setAccMediaType('video');
                            setActiveTab('acc');
                          }}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-3.5 text-xs font-semibold text-white hover:bg-[#0B473B]"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Kirim ke Telegram ACC
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== MENU 5: TARGET HARIAN, ACC TELEGRAM & UPLOAD IG GRATIS CHROME ==================== */}
          {activeTab === 'acc' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Target Harian & Kirim Sampel Media ke Telegram */}
                <div className={`rounded-xl border p-4 lg:col-span-7 ${cardSurfaceClass}`}>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    Target Harian &amp; Kirim Media ACC ke Telegram
                  </h3>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Atur target harian lalu kirim contoh foto/video + tombol <strong>ACC &amp; Tayang IG</strong> langsung ke Telegram HP Anda.
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#475569]">
                        Target Konten per Hari
                      </label>
                      <select
                        value={dailyTarget}
                        onChange={(e) => setDailyTarget(Number(e.target.value))}
                        className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A]"
                      >
                        <option value={1}>1 konten / hari</option>
                        <option value={2}>2 konten / hari (Disarankan)</option>
                        <option value={3}>3 konten / hari</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#475569]">
                        Jadwal Kirim Contoh ACC
                      </label>
                      <input
                        type="text"
                        value={scheduleText}
                        onChange={(e) => setScheduleText(e.target.value)}
                        className="mt-1 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                      />
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[#334155]">Pilih media yang dikirim:</span>
                    <button
                      type="button"
                      onClick={() => setAccMediaType('photo')}
                      className={`h-8 rounded-lg border px-3 text-xs font-semibold ${
                        accMediaType === 'photo'
                          ? 'border-[#C2410C] bg-[#FFF7ED] text-[#9A3412]'
                          : 'border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      Foto ({selectedTelegramPhoto?.label || 'Foto 01'})
                    </button>
                    <button
                      type="button"
                      disabled={!mergedVideo}
                      onClick={() => setAccMediaType('video')}
                      className={`h-8 rounded-lg border px-3 text-xs font-semibold disabled:opacity-45 ${
                        accMediaType === 'video'
                          ? 'border-[#C2410C] bg-[#FFF7ED] text-[#9A3412]'
                          : 'border-[#CBD5E1] bg-white text-[#475569]'
                      }`}
                    >
                      Video 20 Detik {mergedVideo ? '(Siap)' : '(Belum digabung)'}
                    </button>
                  </div>

                  <div className="mt-3 rounded-lg border border-[#DCE4EC] bg-white p-3">
                    <p className="text-[11px] font-semibold text-[#475569]">
                      Konten Aktif: {selectedIdea?.title}
                    </p>
                    <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-[#0F172A]">
                      {selectedIdea?.caption}
                    </p>
                    <p className="mt-1.5 text-[11px] text-[#64748B]">{selectedIdea?.hashtags}</p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={sendingTelegram}
                      onClick={() => void handleSendAccToTelegram()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#C2410C] px-4 text-xs font-semibold text-white hover:bg-[#9A3412] disabled:opacity-60"
                    >
                      {sendingTelegram ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      {sendingTelegram ? 'Mengirim…' : 'Kirim Media + Tombol ACC ke Telegram'}
                    </button>

                    <button
                      type="button"
                      disabled={checkingAcc}
                      onClick={() => void handleCheckTelegramAcc()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-semibold text-[#1E293B] hover:bg-[#F1F5F9] disabled:opacity-60"
                    >
                      {checkingAcc ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Cek Balasan ACC Telegram
                    </button>
                  </div>
                </div>

                {/* Upload IG GRATIS lewat Chrome Laptop */}
                <div className={`flex flex-col justify-between rounded-xl border p-4 lg:col-span-5 ${cardSurfaceClass}`}>
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Upload Instagram GRATIS (Chrome Laptop)
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                      100% gratis tanpa Meta Graph API, tanpa Facebook Page, tanpa Cloudinary, dan tanpa Cloudflare R2. Cukup jalankan script Chrome di laptop Anda saat ada konten berstatus ACC.
                    </p>
                    <ol className="mt-3 space-y-2 border-t border-[#DCE4EC] pt-3 text-xs leading-relaxed text-[#334155]">
                      <li>
                        <strong>1.</strong> Unduh file <span className="font-mono">upload_ig_chrome.mjs</span> di bawah.
                      </li>
                      <li>
                        <strong>2.</strong> Sekali pasang di folder laptop:{' '}
                        <span className="font-mono text-[11px]">npm install playwright</span>
                      </li>
                      <li>
                        <strong>3.</strong> Jalankan:{' '}
                        <span className="font-mono text-[11px]">node upload_ig_chrome.mjs</span> — login IG cukup sekali, konten ACC dari Telegram langsung terisi siap tayang!
                      </li>
                    </ol>
                  </div>

                  <div className="mt-4 space-y-2">
                    <a
                      href="/api/marketing/ig-script"
                      download="upload_ig_chrome.mjs"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#11223A] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1E3354]"
                    >
                      <Download className="h-4 w-4" />
                      Unduh Script Upload IG Gratis (Chrome)
                    </a>
                    <p className="text-center text-[11px] text-[#64748B]">
                      Antrean API untuk Chrome laptop:{' '}
                      <span className="font-mono">/api/marketing/ig-queue</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Antrean ACC & Auto-Upload IG */}
              <div className={`rounded-xl border p-4 ${cardSurfaceClass}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Antrean Persetujuan ACC &amp; Tayang Instagram ({queue.length})
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Begitu tombol ACC ditekan dari Telegram HP, status berubah ke <strong>Disetujui (ACC)</strong> dan langsung terbaca oleh script Chrome laptop.
                    </p>
                  </div>
                </div>

                {queue.length === 0 ? (
                  <p className="mt-3 rounded-lg border border-dashed border-[#CBD5E1] bg-white px-4 py-8 text-center text-xs text-[#64748B]">
                    Belum ada konten yang dikirim ke Telegram ACC. Pilih foto atau video 20 detik lalu klik <strong>Kirim Media + Tombol ACC ke Telegram</strong>.
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto rounded-lg border border-[#DCE4EC] bg-white">
                    <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]">
                          <th className="px-3.5 py-2.5 font-semibold">Waktu / Media</th>
                          <th className="px-3 py-2.5 font-semibold">Judul Konten</th>
                          <th className="px-3 py-2.5 font-semibold">Status</th>
                          <th className="px-3.5 py-2.5 text-right font-semibold">Tindakan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDF2F7]">
                        {queue.map((item) => (
                          <tr key={item.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-3.5 py-2.5 align-top whitespace-nowrap">
                              <div className="font-mono text-[11px] font-medium text-[#1E293B] tabular-nums">
                                {formatWibTime(item.createdAt)}
                              </div>
                              <div className="text-[11px] text-[#64748B]">
                                {item.mediaType === 'video' ? 'Video 20 dtk' : 'Foto produk'}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 align-top">
                              <div className="font-semibold text-[#0F172A]">{item.ideaTitle}</div>
                              <div className="mt-0.5 line-clamp-2 text-[11px] text-[#64748B]">
                                {item.caption}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 align-top whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  item.status === 'approved'
                                    ? 'text-[#0F5C4D]'
                                    : item.status === 'posted'
                                      ? 'text-[#1D4ED8]'
                                      : item.status === 'revision'
                                        ? 'text-[#B91C1C]'
                                        : 'text-[#B45309]'
                                }`}
                              >
                                {item.status === 'approved'
                                  ? 'Disetujui (ACC)'
                                  : item.status === 'posted'
                                    ? 'Sudah Tayang IG'
                                    : item.status === 'revision'
                                      ? 'Minta Revisi'
                                      : 'Menunggu ACC'}
                              </span>
                            </td>
                            <td className="px-3.5 py-2.5 text-right align-top whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {item.status !== 'approved' && item.status !== 'posted' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleUpdateQueueStatus(item.id, 'approved')}
                                    className="h-7 rounded-md bg-[#0F5C4D] px-2.5 text-[11px] font-semibold text-white hover:bg-[#0B473B]"
                                  >
                                    ACC
                                  </button>
                                )}
                                {item.status === 'approved' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleUpdateQueueStatus(item.id, 'posted')}
                                    className="h-7 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-semibold text-[#1E293B] hover:bg-[#F1F5F9]"
                                  >
                                    Tandai Tayang
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void copyText(item.id, `${item.caption}\n\n${item.hashtags}`)}
                                  title="Salin caption"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#CBD5E1] bg-white text-[#475569] hover:bg-[#F1F5F9]"
                                >
                                  {copiedId === item.id ? (
                                    <Check className="h-3.5 w-3.5 text-[#0F5C4D]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteQueueItem(item.id)}
                                  title="Hapus"
                                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {keyModalOpen && (
        <MarketingApiKeyModal
          status={keyStatus}
          onClose={() => setKeyModalOpen(false)}
          onUpdated={(next) => {
            setKeyStatus(next);
            void fetchKeyStatus();
          }}
        />
      )}
    </div>
  );
}
