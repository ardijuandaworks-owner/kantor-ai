export type CrmLockCategory = 'keluarga' | 'pribadi' | 'grup';

export interface CrmLockedEntry {
  id: string;
  label: string;
  phoneOrGroupId: string;
  category: CrmLockCategory;
  enabled: boolean;
  note?: string;
}

export interface CrmSafeguards {
  inboundOnlyNoBlast: boolean; // Pengaman 1: Hanya balas orang yang chat duluan (0% blast)
  lockFamilyPersonalGroups: boolean; // Pengaman 2: Kunci nomor keluarga, pribadi & semua grup WA
  lockAllGroups: boolean; // Pengaman 2b: Semua grup WA (@g.us) dikunci otomatis
  antiBanEnabled: boolean; // Pengaman 3: Jeda ketik alami & batasan 1-2 kalimat
  typingDelayMinSec: number; // Minimal 3 detik
  typingDelayMaxSec: number; // Maksimal 6 detik
  maxReplySentences: 1 | 2; // Tetap 1-2 kalimat
}

export interface CrmProductStock {
  id: string;
  sku: string;
  name: string;
  variant: string;
  priceRupiah: number;
  stockQty: number;
  unit: string;
  available: boolean;
  updatedAt: string;
  note?: string;
}

export type CrmMessageSender = 'buyer' | 'tari' | 'system_blocked';

export type CrmConversationStatus =
  | 'perlu_balas'
  | 'terjawab_otomatis'
  | 'dikunci_pengaman';

export interface CrmMessageItem {
  id: string;
  sender: CrmMessageSender;
  text: string;
  timestamp: string;
  delayAppliedSec?: number;
  sentenceCount?: number;
  blockedReason?: string;
}

export interface CrmConversation {
  id: string;
  contactName: string;
  phoneMasked: string;
  rawIdentifier: string;
  isGroup: boolean;
  initiatedByBuyer: boolean;
  status: CrmConversationStatus;
  lockCategory?: CrmLockCategory;
  lockReason?: string;
  productInterestId?: string;
  lastMessageAt: string;
  unreadCount: number;
  isPlaceholder?: boolean;
  messages: CrmMessageItem[];
}

export interface CrmQuickReplyTemplate {
  id: string;
  label: string;
  category: 'harga' | 'stok' | 'ongkir' | 'pesan';
  text: string;
}

export interface CrmBoardStats {
  totalInbound: number;
  repliedCount: number;
  blockedCount: number;
  lockedEntriesActive: number;
  safeguardsActiveCount: number; // 0..3
  delayRangeLabel: string;
  productsTracked: number;
  lowStockCount: number;
  waConnectionStatus: 'siap_qr' | 'offline';
}

export interface CrmStateResponse {
  ok: boolean;
  safeguards: CrmSafeguards;
  lockedEntries: CrmLockedEntry[];
  products: CrmProductStock[];
  conversations: CrmConversation[];
  quickReplies: CrmQuickReplyTemplate[];
  stats: CrmBoardStats;
  connectionPlan: {
    method: 'chrome_laptop_qr';
    status: 'siap_qr';
    autoSendEnabled: false;
    note: string;
  };
}
