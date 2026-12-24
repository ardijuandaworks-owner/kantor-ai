export type PaymentStatus = 'Lunas' | 'Pending';

export type DataSourceMode = 'google_sheet' | 'fallback';

export type TransactionFilter = 'Semua' | PaymentStatus;

export type TimeOfDayPreset = 'pagi' | 'siang' | 'sore' | 'malam';

export interface SaleRecord {
  id: string;
  date: string; // YYYY-MM-DD
  time?: string;
  customer: string;
  item: string;
  qty?: number;
  unitPrice?: number;
  channel: string;
  amount: number;
  status: PaymentStatus;
  paymentMethod: string;
  note?: string;
}

export interface TargetRecord {
  date: string; // YYYY-MM-DD
  target: number;
  targetTransactions?: number;
  pic?: string;
  note?: string;
}

export interface ExpenseRecord {
  id: string;
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  amount: number;
  status?: string;
}

export interface TabSyncStatus {
  name: string;
  ok: boolean;
  rowCount: number;
  error?: string;
}

export interface SheetDatasetResponse {
  source: DataSourceMode;
  sheetId: string;
  sheetUrl: string;
  configuredSheetId?: string;
  defaultSheetId?: string;
  isCustomSheetEnv?: boolean;
  checkedAt: string;
  reason?: string;
  tabs: TabSyncStatus[];
  sales: SaleRecord[];
  targets: TargetRecord[];
  expenses: ExpenseRecord[];
}

export interface SheetVerifyDateStats {
  date: string;
  totalOmzet: number;
  lunas: number;
  pending: number;
  paidCount: number;
  pendingCount: number;
  totalTransactions: number;
  totalQty: number;
  totalExpenses: number;
  expenseCount: number;
  target: number;
  targetTransactions: number;
  pic: string;
}

export interface SheetVerifyResponse {
  ok: boolean;
  source: 'google_sheet' | 'error';
  sheetId: string;
  sheetUrl: string;
  configuredSheetId: string;
  defaultSheetId: string;
  isCustomSheetEnv: boolean;
  checkedAt: string;
  error?: string;
  tabs: TabSyncStatus[];
  dates: string[];
  byDate: SheetVerifyDateStats[];
}

export interface DailySummary {
  date: string;
  revenuePaid: number;
  revenuePending: number;
  revenueTotal: number;
  target: number;
  targetTransactions: number;
  pic: string;
  ownerNote: string;
  expenses: number;
  netProfit: number; // Arus kas lunas bersih (Lunas - Pengeluaran)
  grossMinusExpenses: number; // Selisih total omzet - pengeluaran
  paidCount: number;
  pendingCount: number;
  totalTransactions: number;
  totalQty: number;
  expenseCount: number;
  targetAchievementPct: number; // Omzet lunas / target (%)
  grossAchievementPct: number; // Total omzet / target (%)
  paidAchievementPct: number; // Omzet lunas / target (%) dengan 1 desimal
  prevDate: string | null;
  prevRevenueTotal: number | null;
  vsPrevPct: number | null;
}

export interface TelegramTestResponse {
  ok: boolean;
  mode: 'telegram_api' | 'simulation';
  sentAt: string;
  message: string;
  telegramStatus?: number;
  hint?: string;
}

export interface VpsStatusResponse {
  ok: boolean;
  status: 'up' | 'down';
  url: string;
  source: 'vps_url' | 'app_url' | 'local_host';
  httpStatus?: number;
  latencyMs: number;
  checkedAt: string;
  message: string;
}

export interface FinanceExpenseItem extends ExpenseRecord {
  shareOfExpensesPct: number;
  shareOfOmzetPct: number;
  exceedsLimit: boolean;
  limitReason: string | null;
}

export interface FinanceSummary {
  date: string;
  revenuePaid: number;
  revenuePending: number;
  revenueTotal: number;
  expenses: number;
  netCash: number;
  grossMinusExpenses: number;
  expenseRatioToOmzetPct: number;
  expenseRatioToPaidPct: number;
  expenseRatioLimitPct: number;
  isAlarmActive: boolean;
  paidCount: number;
  pendingCount: number;
  totalTransactions: number;
  pendingItems: SaleRecord[];
  expenseItems: FinanceExpenseItem[];
  overLimitCount: number;
  itemLimitAmount: number;
  itemLimitSharePct: number;
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export interface AgentConfig {
  id: string;
  name: string;
  role: string;
  shortTask: string;
  deskPosition: [number, number, number];
  deskRotationY: number;
  shirtColor: string;
  accentColor: string;
  skinTone: string;
  hairColor: string;
  screenTheme:
    | 'revenue'
    | 'pending'
    | 'telegram'
    | 'cashflow'
    | 'expense_alarm'
    | 'copywriting'
    | 'studio_media'
    | 'crm_cs'
    | 'crm_stock';
  focusCamera: CameraPreset;
  capabilities: string[];
}

export interface DivisionConfig {
  id: string;
  name: string;
  subtitle: string;
  status: 'active' | 'planned';
  zoneLabel: string;
  bounds: {
    x: number;
    z: number;
    width: number;
    depth: number;
  };
  accentColor: string;
  cameraFocus: CameraPreset;
  agents: AgentConfig[];
  plannedModules?: string[];
}
