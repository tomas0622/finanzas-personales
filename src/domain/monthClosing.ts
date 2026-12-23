import {
  FinancialState,
  LiquidAccount,
  MonthlySnapshot,
} from '@/types/finance';
import {
  calculateCurrentMonth,
  getConsolidatedCards,
  getConsolidatedDebts,
  getCurrentMonthKey,
  getMonthLabelFromDate,
} from '@/domain/financialEngine';
import {
  computeNetWorthV4,
  recordDebtPaymentV4,
  transferBetweenCajitasV4,
} from '@/domain/cajitasEngine';
import { applyInitialBankAccounts, migrateV3ToV4 } from '@/domain/stateMigrator';

export type SurplusAction = 'KEEP_UNASSIGNED' | 'TO_GOAL' | 'TO_DEBT';

export interface CloseMonthOptions {
  reconciledAccounts?: LiquidAccount[];
  surplusAction: SurplusAction;
  targetGoalCajitaId?: string;
  targetDebtId?: string;
  surplusAmountToAllocate?: number;
}

function advanceMonthKey(monthKey?: string): { nextKey: string; nextLabel: string } {
  const base = monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : getCurrentMonthKey();
  const [y, m] = base.split('-').map(Number);
  const d = new Date(y, m, 15); // next month (m is 1-based, so Date(y, m, 15) is next month!)
  const nextKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const formatted = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    month: 'long',
    year: 'numeric',
  }).format(d);
  return {
    nextKey,
    nextLabel: formatted.charAt(0).toUpperCase() + formatted.slice(1),
  };
}

/**
 * Pure 3-step Month Closing service:
 * 1. Reconciles real bank balances (preserving Σ accounts === unassigned + Σ cajitas).
 * 2. Captures frozen MonthlySnapshot & advances card/debt installment counters.
 * 3. Allocates remaining surplus to Goal Cajita, Debt, or keeps in Unassigned.
 */
export function closeMonthV4(
  rawState: FinancialState,
  options: CloseMonthOptions
): { state: FinancialState; snapshot: MonthlySnapshot } {
  let state = migrateV3ToV4(rawState);

  // Step 1: Reconcile bank balances if provided
  if (options.reconciledAccounts && options.reconciledAccounts.length > 0) {
    state = applyInitialBankAccounts(state, options.reconciledAccounts);
  }

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  // Step 2: Capture snapshot from current transactions or fallback calculation
  const txs = state.transactions || [];
  const txIncome = txs
    .filter((t) => t.kind === 'INCOME' && t.status !== 'PENDING')
    .reduce((s, t) => s + t.amount, 0);
  const txExpenses = txs
    .filter((t) => t.kind.startsWith('EXPENSE'))
    .reduce((s, t) => s + t.amount, 0);
  const txDebtPays = txs
    .filter((t) => t.kind === 'DEBT_PAYMENT' || t.kind === 'CREDIT_CARD_PAYMENT')
    .reduce((s, t) => s + t.amount, 0);

  const currentFallback = calculateCurrentMonth(state);
  const nw = computeNetWorthV4(state);

  const snapshot: MonthlySnapshot = {
    monthKey: state.activeMonthKey || getCurrentMonthKey(),
    monthLabel: state.currentMonthLabel || getMonthLabelFromDate(0),
    totalIncome: txIncome > 0 ? txIncome : currentFallback.totalIncome,
    totalExpenses: txExpenses > 0 ? txExpenses : currentFallback.pocketSpent + currentFallback.activeFixedExpenses,
    totalDebtPayments: txDebtPays > 0 ? txDebtPays : currentFallback.nuPayment + currentFallback.cuotasAndDebtsTotal,
    netWorth: nw.netWorth,
    closingLiquidBalance: nw.liquidAssets,
    createdAt: new Date().toISOString(),
  };

  // Advance card installments and statement cycle
  const nextCards = getConsolidatedCards(state).map((card) => {
    const updatedPurchases = (card.purchases || [])
      .map((p) => {
        const nextInst = p.currentInstallment + 1;
        const nextBal = Math.max(0, p.remainingBalance - p.monthlyAmount);
        return {
          ...p,
          currentInstallment: nextInst,
          remainingBalance: nextBal,
        };
      })
      .filter((p) => p.currentInstallment <= p.totalInstallments && p.remainingBalance > 0);

    const nextStatements =
      card.statements && card.statements.length > 1
        ? card.statements.slice(1)
        : card.statements || [];

    return {
      ...card,
      purchases: updatedPurchases,
      statements: nextStatements,
    };
  });

  // Advance debt installment counters & reset extraPaymentThisMonth
  const nextDebts = getConsolidatedDebts(state).map((d) => ({
    ...d,
    remainingInstallments:
      typeof d.remainingInstallments === 'number' && d.remainingInstallments > 0
        ? d.remainingInstallments - 1
        : d.remainingInstallments,
    extraPaymentThisMonth: 0,
  }));

  // Archive completed EVENT cajitas & reset monthly spent/funded counters
  const nextCajitas = (state.cajitas || []).map((c) => {
    if (c.cajitaType === 'EVENT' && c.balance <= 0) {
      return { ...c, isActive: false, spentThisMonth: 0, fundedThisMonth: 0 };
    }
    if (c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE' || c.cajitaType === 'POCKET') {
      return { ...c, spentThisMonth: 0, fundedThisMonth: 0, isPaid: false };
    }
    if (c.cajitaType === 'SINKING_FUND') {
      return { ...c, fundedThisMonth: 0 };
    }
    if (c.cajitaType === 'CREDIT_CARD_RESERVE') {
      const nextReserve = Math.max(0, c.reservedNextStatement || 0);
      const curReserve =
        typeof c.reservedCurrentStatement === 'number'
          ? c.reservedCurrentStatement
          : Math.max(0, c.balance - nextReserve);
      return {
        ...c,
        fundedThisMonth: 0,
        reservedCurrentStatement: curReserve + nextReserve,
        reservedNextStatement: 0,
      };
    }
    return c;
  });

  const { nextKey, nextLabel } = advanceMonthKey(state.activeMonthKey);

  state = {
    ...state,
    activeMonthKey: nextKey,
    currentMonthLabel: nextLabel,
    cards: nextCards,
    customDebts: nextDebts,
    cajitas: nextCajitas,
    fixedExpenses: (state.fixedExpenses || []).map((f) => ({ ...f, isPaid: false, spentAmount: 0 })),
    pocketExpenses: [],
    monthlySnapshots: [snapshot, ...(state.monthlySnapshots || [])],
  };

  // Step 3: Allocate surplus if requested
  const availUnassigned = Math.max(0, state.unassignedBalance || 0);
  const allocAmt = Math.min(
    availUnassigned,
    Math.max(0, Math.round(options.surplusAmountToAllocate ?? availUnassigned))
  );

  if (allocAmt > 0) {
    if (options.surplusAction === 'TO_GOAL' && options.targetGoalCajitaId) {
      state = transferBetweenCajitasV4(state, {
        fromId: 'UNASSIGNED',
        toId: options.targetGoalCajitaId,
        amount: allocAmt,
        description: `Cierre ${snapshot.monthLabel} → Meta`,
        date: today,
      });
    } else if (options.surplusAction === 'TO_DEBT' && options.targetDebtId) {
      state = recordDebtPaymentV4(state, {
        debtId: options.targetDebtId,
        amount: allocAmt,
        fromBucketId: 'UNASSIGNED',
        date: today,
      });
    }
  }

  return { state, snapshot };
}
