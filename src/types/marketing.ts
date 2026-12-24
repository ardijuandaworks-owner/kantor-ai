export interface MarketingProductData {
  brandName: string;
  productName: string;
  packaging: string;
  priceRupiah: number;
  weightLabel: string;
  targetAudience: string;
  mainBenefit: string;
  usp: string;
  ctaLink: string;
  toneLocked: boolean;
  toneRules: string[];
}

export interface MarketingIdeaItem {
  id: string;
  title: string;
  angle: string;
  hook: string;
  painPointRef: string;
  caption: string;
  hashtags: string;
}

export interface MarketingPhotoIdea {
  id: string;
  title: string;
  angle: string;
  props: string;
  lighting: string;
  prompt: string;
}

export interface MarketingVideoClipPlan {
  clipNumber: 1 | 2;
  timeRange: string;
  title: string;
  action: string;
  camera: string;
  spokenHint: string;
  prompt: string;
}

export interface MarketingPhotoAsset {
  id: string;
  slot: number; // 1..5
  label: string;
  angleLabel: string;
  prompt: string;
  imageUrl: string;
  filename?: string;
  source: 'studio_seed' | 'manual_upload' | 'markas_ai';
  aspectRatio: '4:3' | '1:1' | '9:16';
  selectedForTelegram: boolean;
  updatedAt: string;
}

export interface MarketingVideoClipState {
  clipNumber: 1 | 2;
  status: 'empty' | 'uploading' | 'queued' | 'running' | 'ready' | 'failed';
  videoUrl: string | null;
  filename: string | null;
  source: 'manual_upload' | 'markas_ai' | null;
  jobId: string | null;
  progressText: string | null;
  error: string | null;
  refunded?: boolean;
  creditsUsed?: number;
  prompt: string;
  refImageSlot?: number | null;
  updatedAt: string | null;
}

export interface MarketingMergedVideo {
  videoUrl: string;
  filename: string;
  durationSec: number;
  sizeBytes: number;
  aspectRatio: '9:16' | '16:9';
  mergedAt: string;
}

export interface MarketingApiKeyStatus {
  geminiConfigured: boolean;
  geminiSource: 'session' | 'env' | 'none';
  markasConfigured: boolean;
  markasSource: 'session' | 'env' | 'none';
  markasPrefix: string | null;
  telegramConfigured: boolean;
}

export interface MarkasAccountInfo {
  ok: boolean;
  customer?: {
    email?: string;
    name?: string;
  };
  apiKeyPrefix?: string;
  credits: {
    balance: number;
    units?: number;
  };
  pricing?: {
    t2i: number;
    i2i: number;
    video: number;
  };
  topupUrl: string;
  checkedAt: string;
  error?: string;
}

export type MarketingQueueStatus = 'pending_acc' | 'approved' | 'revision' | 'posted';

export interface MarketingQueueItem {
  id: string;
  createdAt: string;
  scheduledSlot: string;
  ideaTitle: string;
  caption: string;
  hashtags: string;
  mediaType: 'photo' | 'video';
  mediaUrl: string;
  filename: string;
  status: MarketingQueueStatus;
  telegramMessageId?: number;
  telegramNote?: string;
  approvedAt?: string;
  postedAt?: string;
}

export interface MarketingBoardStats {
  brandName: string;
  productName: string;
  photosReady: number;
  clipsReady: number;
  mergedReady: boolean;
  dailyTarget: number;
  approvedToday: number;
  pendingAcc: number;
}
