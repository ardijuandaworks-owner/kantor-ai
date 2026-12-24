import sambalBotolImg from '../assets/images/sambal_cumi_01_botol_1798040298262.jpg';
import type { CrmBoardStats } from '../types/crm';

export const CRM_SAMPLE_PRODUCT_IMAGE = sambalBotolImg;

export const INITIAL_CRM_BOARD_STATS: CrmBoardStats = {
  totalInbound: 4,
  repliedCount: 1,
  blockedCount: 2,
  lockedEntriesActive: 4,
  safeguardsActiveCount: 3,
  delayRangeLabel: '3–6 dtk',
  productsTracked: 2,
  lowStockCount: 0,
  waConnectionStatus: 'siap_qr',
};
