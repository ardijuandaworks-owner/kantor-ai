import { FINANCE_RULES, OFFICE_BRAND } from '../config/divisions';
import type {
  DailySummary,
  FinanceExpenseItem,
  FinanceSummary,
  SheetDatasetResponse,
} from '../types/office';
import { formatDateLong, formatRupiah } from './format';

export function getAvailableDates(dataset: SheetDatasetResponse): string[] {
  const set = new Set<string>(OFFICE_BRAND.defaultDates);
  for (const s of dataset.sales) if (s.date) set.add(s.date);
  for (const e of dataset.expenses) if (e.date) set.add(e.date);
  return Array.from(set).sort();
}

export function computeDailySummary(
  dataset: SheetDatasetResponse,
  date: string,
): DailySummary {
  const daySales = dataset.sales.filter((s) => s.date === date);
  const dayExpenses = dataset.expenses.filter((e) => e.date === date);
  const targetRow = dataset.targets.find((t) => t.date === date);

  let revenuePaid = 0;
  let revenuePending = 0;
  let paidCount = 0;
  let pendingCount = 0;
  let totalQty = 0;

  for (const row of daySales) {
    totalQty += row.qty && row.qty > 0 ? row.qty : 1;
    if (row.status === 'Lunas') {
      revenuePaid += row.amount;
      paidCount += 1;
    } else {
      revenuePending += row.amount;
      pendingCount += 1;
    }
  }

  const revenueTotal = revenuePaid + revenuePending;
  const expenses = dayExpenses.reduce((sum, item) => sum + item.amount, 0);
  const target = targetRow?.target ?? 0;
  const netProfit = revenuePaid - expenses;
  const grossMinusExpenses = revenueTotal - expenses;
  const targetAchievementPct = target > 0 ? Math.round((revenuePaid / target) * 100) : 0;
  const grossAchievementPct = target > 0 ? Math.round((revenueTotal / target) * 100) : 0;
  const paidAchievementPct = target > 0 ? Math.round((revenuePaid / target) * 1000) / 10 : 0;

  // Compare with previous available date in dataset
  const dates = getAvailableDates(dataset);
  const idx = dates.indexOf(date);
  let prevDate: string | null = null;
  let prevRevenueTotal: number | null = null;
  let vsPrevPct: number | null = null;

  if (idx > 0) {
    prevDate = dates[idx - 1];
    const prevSales = dataset.sales.filter((s) => s.date === prevDate);
    const prevSum = prevSales.reduce((acc, row) => acc + row.amount, 0);
    if (prevSum > 0) {
      prevRevenueTotal = prevSum;
      vsPrevPct = Math.round(((revenueTotal - prevSum) / prevSum) * 1000) / 10;
    }
  }

  return {
    date,
    revenuePaid,
    revenuePending,
    revenueTotal,
    target,
    targetTransactions: targetRow?.targetTransactions ?? 0,
    pic: targetRow?.pic ?? '',
    ownerNote: targetRow?.note ?? '',
    expenses,
    netProfit,
    grossMinusExpenses,
    paidCount,
    pendingCount,
    totalTransactions: daySales.length,
    totalQty,
    expenseCount: dayExpenses.length,
    targetAchievementPct,
    grossAchievementPct,
    paidAchievementPct,
    prevDate,
    prevRevenueTotal,
    vsPrevPct,
  };
}

export function computeAllDailySummaries(dataset: SheetDatasetResponse): DailySummary[] {
  const dates = getAvailableDates(dataset);
  return dates.map((d) => computeDailySummary(dataset, d));
}

export function buildTelegramReportMessage(
  dataset: SheetDatasetResponse,
  summary: DailySummary,
): string {
  const sourceLabel =
    dataset.source === 'google_sheet'
      ? 'Google Sheet Publik'
      : 'Data cadangan (contoh simulasi)';

  const pendingItems = dataset.sales
    .filter((s) => s.date === summary.date && s.status === 'Pending')
    .slice(0, 3);

  const lines = [
    `LAPORAN HARIAN — AYYAGROUP`,
    `Tanggal: ${formatDateLong(summary.date)}`,
    `Jadwal: 08.00 & 17.30 WIB`,
    `Sumber: ${sourceLabel}`,
    ``,
    `Omzet Lunas: ${formatRupiah(summary.revenuePaid)} (${summary.paidCount} transaksi)`,
    `Omzet Pending: ${formatRupiah(summary.revenuePending)} (${summary.pendingCount} transaksi)`,
    `Target Harian: ${formatRupiah(summary.target)} (${summary.targetAchievementPct}%)`,
    `Pengeluaran: ${formatRupiah(summary.expenses)} (${summary.expenseCount} item)`,
    `Laba Bersih: ${formatRupiah(summary.netProfit)}`,
  ];

  if (pendingItems.length > 0) {
    lines.push('', `Prioritas Pending:`);
    for (const item of pendingItems) {
      lines.push(`- ${item.customer}: ${formatRupiah(item.amount)} (${item.id})`);
    }
  } else {
    lines.push('', `Status Pending: Tidak ada transaksi tertahan.`);
  }

  lines.push('', `Disusun oleh: Raka, Dina & Sinta (Divisi Operasional)`);
  return lines.join('\n');
}

export function computeFinanceSummary(
  dataset: SheetDatasetResponse,
  date: string,
): FinanceSummary {
  const daySales = dataset.sales.filter((s) => s.date === date);
  const dayExpenses = dataset.expenses.filter((e) => e.date === date);

  let revenuePaid = 0;
  let revenuePending = 0;
  let paidCount = 0;
  const pendingItems = daySales.filter((s) => s.status === 'Pending');

  for (const row of daySales) {
    if (row.status === 'Lunas') {
      revenuePaid += row.amount;
      paidCount += 1;
    } else {
      revenuePending += row.amount;
    }
  }

  const revenueTotal = revenuePaid + revenuePending;
  const expenses = dayExpenses.reduce((sum, item) => sum + item.amount, 0);
  const netCash = revenuePaid - expenses;
  const grossMinusExpenses = revenueTotal - expenses;

  const expenseRatioToOmzetPct =
    revenueTotal > 0
      ? Math.round((expenses / revenueTotal) * 1000) / 10
      : expenses > 0
        ? 100
        : 0;

  const expenseRatioToPaidPct =
    revenuePaid > 0
      ? Math.round((expenses / revenuePaid) * 1000) / 10
      : expenses > 0
        ? 100
        : 0;

  const isAlarmActive = expenseRatioToOmzetPct > FINANCE_RULES.maxExpenseRatioPct;

  const expenseItems: FinanceExpenseItem[] = dayExpenses.map((item) => {
    const shareOfExpensesPct =
      expenses > 0 ? Math.round((item.amount / expenses) * 1000) / 10 : 0;
    const shareOfOmzetPct =
      revenueTotal > 0 ? Math.round((item.amount / revenueTotal) * 1000) / 10 : 0;

    const overAmount = item.amount > FINANCE_RULES.maxSingleExpenseAmount;
    const overShare = shareOfExpensesPct > FINANCE_RULES.maxSingleExpenseSharePct;
    const exceedsLimit = overAmount || overShare;

    let limitReason: string | null = null;
    if (overAmount && overShare) {
      limitReason = `> Rp 300 rb & > ${FINANCE_RULES.maxSingleExpenseSharePct}% biaya`;
    } else if (overAmount) {
      limitReason = 'Nominal > Rp 300.000';
    } else if (overShare) {
      limitReason = `Porsi > ${FINANCE_RULES.maxSingleExpenseSharePct}% total biaya`;
    }

    return {
      ...item,
      shareOfExpensesPct,
      shareOfOmzetPct,
      exceedsLimit,
      limitReason,
    };
  });

  const overLimitCount = expenseItems.filter((item) => item.exceedsLimit).length;

  return {
    date,
    revenuePaid,
    revenuePending,
    revenueTotal,
    expenses,
    netCash,
    grossMinusExpenses,
    expenseRatioToOmzetPct,
    expenseRatioToPaidPct,
    expenseRatioLimitPct: FINANCE_RULES.maxExpenseRatioPct,
    isAlarmActive,
    paidCount,
    pendingCount: pendingItems.length,
    totalTransactions: daySales.length,
    pendingItems,
    expenseItems,
    overLimitCount,
    itemLimitAmount: FINANCE_RULES.maxSingleExpenseAmount,
    itemLimitSharePct: FINANCE_RULES.maxSingleExpenseSharePct,
  };
}
