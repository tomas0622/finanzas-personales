import {
  Cajita,
  CreditCardAccount,
  CreditPurchase,
  FinancialState,
  LedgerTransaction,
  LiquidAccount,
} from '@/types/finance';
import { calculateInstallmentPayment, getConsolidatedCards, getConsolidatedDebts } from '@/domain/financialEngine';

export interface LiquidityInvariantResult {
  ok: boolean;
  sumAccounts: number;
  unassignedBalance: number;
  sumCajitas: number;
  delta: number;
}

export function assertLiquidityInvariant(state: FinancialState): LiquidityInvariantResult {
  const sumAccounts = (state.accounts || []).reduce((s, a) => s + (a.balance || 0), 0);
  const unassignedBalance = state.unassignedBalance || 0;
  const sumCajitas = (state.cajitas || []).reduce((s, c) => s + (c.balance || 0), 0);
  const delta = Math.round(sumAccounts - (unassignedBalance + sumCajitas));
  return {
    ok: Math.abs(delta) <= 1,
    sumAccounts,
    unassignedBalance,
    sumCajitas,
    delta,
  };
}

function resolveDefaultAccount(accounts: LiquidAccount[]): LiquidAccount[] {
  if (accounts.length > 0) return accounts;
  return [
    {
      id: 'acc-principal',
      bankId: 'custom',
      name: 'Cuenta Principal',
      type: 'SAVINGS',
      balance: 0,
    },
  ];
}

export function getOrCreateCardReserveCajita(
  cajitas: Cajita[],
  card: CreditCardAccount
): { cajitas: Cajita[]; reserve: Cajita } {
  const existing = cajitas.find(
    (c) => c.cajitaType === 'CREDIT_CARD_RESERVE' && c.linkedCardId === card.id
  );
  if (existing) return { cajitas, reserve: existing };

  const created: Cajita = {
    id: `caj-res-${card.id}`,
    name: `Reserva Pago ${card.alias || card.bankName}`,
    cajitaType: 'CREDIT_CARD_RESERVE',
    balance: 0,
    monthlyTarget: card.statements?.[0]?.minimumPayment ?? card.minimumPayment ?? 0,
    linkedCardId: card.id,
    reservedCurrentStatement: 0,
    reservedNextStatement: 0,
    isActive: true,
  };
  return { cajitas: [...cajitas, created], reserve: created };
}

function getReserveBreakdown(c: Cajita): { current: number; next: number } {
  const next = Math.max(0, c.reservedNextStatement || 0);
  const current =
    typeof c.reservedCurrentStatement === 'number'
      ? c.reservedCurrentStatement
      : Math.max(0, c.balance - next);
  return { current, next };
}

export function recordIncomeV4(
  state: FinancialState,
  input: {
    amount: number;
    description: string;
    date: string;
    accountId?: string;
    status: 'RECEIVED' | 'PENDING';
    source: LedgerTransaction['source'];
  }
): FinancialState {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0) return state;

  const accounts = resolveDefaultAccount(state.accounts || []);
  const targetAccountId = input.accountId && accounts.some((a) => a.id === input.accountId)
    ? input.accountId
    : accounts[0].id;

  const tx: LedgerTransaction = {
    id: `tx-inc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'INCOME',
    amount,
    description: input.description,
    date: input.date,
    accountId: targetAccountId,
    status: input.status,
    source: input.source,
  };

  if (input.status === 'PENDING') {
    return {
      ...state,
      accounts,
      transactions: [tx, ...(state.transactions || [])],
    };
  }

  return {
    ...state,
    accounts: accounts.map((a) =>
      a.id === targetAccountId ? { ...a, balance: a.balance + amount } : a
    ),
    unassignedBalance: (state.unassignedBalance || 0) + amount,
    transactions: [tx, ...(state.transactions || [])],
  };
}

export function recordExpenseCashV4(
  state: FinancialState,
  input: {
    amount: number;
    description: string;
    date: string;
    accountId?: string;
    cajitaId: string;
    source: LedgerTransaction['source'];
    alreadyPaidAlert?: LedgerTransaction['alreadyPaidAlert'];
    isExtraAdvance?: boolean;
  }
): FinancialState {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0) return state;

  const accounts = resolveDefaultAccount(state.accounts || []);
  const targetAccountId = input.accountId && accounts.some((a) => a.id === input.accountId)
    ? input.accountId
    : accounts[0].id;

  const cajitas = state.cajitas || [];
  const destCajita = cajitas.find((c) => c.id === input.cajitaId);
  const pocketCajita = cajitas.find((c) => c.cajitaType === 'POCKET');

  let nextUnassigned = state.unassignedBalance || 0;
  let updatedCajitas = cajitas;
  let linkedFixedPaidId: string | undefined;

  if (input.cajitaId === 'UNASSIGNED') {
    nextUnassigned -= amount;
  } else if (
    destCajita &&
    destCajita.id !== pocketCajita?.id &&
    destCajita.overflowToPocket &&
    pocketCajita &&
    amount > Math.max(0, destCajita.balance)
  ) {
    const deductFromTarget = Math.max(0, destCajita.balance);
    const excessToPocket = amount - deductFromTarget;
    updatedCajitas = cajitas.map((c) => {
      if (c.id === destCajita.id) {
        const nextSpent = (c.spentThisMonth || 0) + amount;
        const autoPaid =
          c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE'
            ? c.monthlyTarget
              ? nextSpent >= c.monthlyTarget
              : true
            : c.isPaid;
        if (autoPaid && c.linkedFixedId) linkedFixedPaidId = c.linkedFixedId;
        return {
          ...c,
          balance: c.balance - deductFromTarget,
          spentThisMonth: nextSpent,
          isPaid: autoPaid,
        };
      }
      if (c.id === pocketCajita.id) {
        return {
          ...c,
          balance: c.balance - excessToPocket,
          spentThisMonth: (c.spentThisMonth || 0) + excessToPocket,
        };
      }
      return c;
    });
  } else {
    // Smart overdraft: Cajita can go negative; Σ accounts === unassigned + Σ cajitas remains exact
    updatedCajitas = cajitas.map((c) => {
      if (c.id !== input.cajitaId) return c;
      const nextBalance = c.balance - amount;
      const nextSpent = (c.spentThisMonth || 0) + amount;
      let nextPaid = c.isPaid;
      if (c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE') {
        if ((c.monthlyTarget && nextSpent >= c.monthlyTarget) || (c.cajitaType === 'FIXED_MONTHLY' && nextBalance <= 0)) {
          nextPaid = true;
          if (c.linkedFixedId) linkedFixedPaidId = c.linkedFixedId;
        }
      }
      return {
        ...c,
        balance: nextBalance,
        spentThisMonth: nextSpent,
        isPaid: nextPaid,
      };
    });
  }

  const nextFixedExpenses = linkedFixedPaidId
    ? (state.fixedExpenses || []).map((f) =>
        f.id === linkedFixedPaidId ? { ...f, isPaid: true } : f
      )
    : state.fixedExpenses;

  const tx: LedgerTransaction = {
    id: `tx-cash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'EXPENSE_CASH',
    amount,
    description: input.description,
    date: input.date,
    accountId: targetAccountId,
    fromCajitaId: input.cajitaId,
    alreadyPaidAlert: input.alreadyPaidAlert,
    isExtraAdvance: input.isExtraAdvance,
    source: input.source,
  };

  return {
    ...state,
    accounts: accounts.map((a) =>
      a.id === targetAccountId ? { ...a, balance: a.balance - amount } : a
    ),
    unassignedBalance: nextUnassigned,
    cajitas: updatedCajitas,
    fixedExpenses: nextFixedExpenses,
    transactions: [tx, ...(state.transactions || [])],
  };
}

export function recordExpenseCredit1xV4(
  state: FinancialState,
  input: {
    amount: number;
    description: string;
    date: string;
    cardId: string;
    cajitaId: string;
    source: LedgerTransaction['source'];
    alreadyPaidAlert?: LedgerTransaction['alreadyPaidAlert'];
    isExtraAdvance?: boolean;
    forceStatementTarget?: 'CURRENT' | 'NEXT';
  }
): FinancialState {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0) return state;

  const cards = getConsolidatedCards(state);
  const card = cards.find((c) => c.id === input.cardId);
  if (!card) return state;

  const dayOfMonth = Number((input.date || '').split('-')[2] || new Date().getDate());
  const statementTarget: 'CURRENT' | 'NEXT' =
    input.forceStatementTarget ?? (dayOfMonth <= card.cutDay ? 'CURRENT' : 'NEXT');

  const { cajitas: withReserve, reserve } = getOrCreateCardReserveCajita(state.cajitas || [], card);
  const fromCajita = input.cajitaId === 'UNASSIGNED'
    ? undefined
    : withReserve.find((c) => c.id === input.cajitaId);
  const availableInSource =
    input.cajitaId === 'UNASSIGNED'
      ? Math.max(0, state.unassignedBalance || 0)
      : Math.max(0, fromCajita?.balance || 0);
  const coveredToReserve = Math.min(availableInSource, amount);
  const uncoveredAmount = amount - coveredToReserve;
  let nextUnassigned = state.unassignedBalance || 0;
  let linkedFixedPaidId: string | undefined;

  if (input.cajitaId === 'UNASSIGNED') {
    nextUnassigned -= coveredToReserve;
  }

  const updatedCajitas = withReserve.map((c) => {
    if (c.id === input.cajitaId && c.id !== reserve.id) {
      const nextBal = c.balance - coveredToReserve;
      const nextSpent = (c.spentThisMonth || 0) + amount;
      let nextPaid = c.isPaid;
      if (c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE') {
        if ((c.monthlyTarget && nextSpent >= c.monthlyTarget) || (c.cajitaType === 'FIXED_MONTHLY' && nextBal <= 0 && coveredToReserve > 0)) {
          nextPaid = true;
          if (c.linkedFixedId) linkedFixedPaidId = c.linkedFixedId;
        }
      }
      return {
        ...c,
        balance: nextBal,
        spentThisMonth: nextSpent,
        isPaid: nextPaid,
      };
    }
    if (c.id === reserve.id) {
      const { current, next } = getReserveBreakdown(c);
      const nextCur = statementTarget === 'CURRENT' ? current + coveredToReserve : current;
      const nextNext = statementTarget === 'NEXT' ? next + coveredToReserve : next;
      return {
        ...c,
        balance: nextCur + nextNext,
        reservedCurrentStatement: nextCur,
        reservedNextStatement: nextNext,
      };
    }
    return c;
  });

  const nextFixedExpenses = linkedFixedPaidId
    ? (state.fixedExpenses || []).map((f) =>
        f.id === linkedFixedPaidId ? { ...f, isPaid: true } : f
      )
    : state.fixedExpenses;

  const updatedCards = cards.map((c) => {
    if (c.id !== card.id) return c;
    const stmts = [...(c.statements || [])];
    const targetIdx = statementTarget === 'CURRENT' ? 0 : 1;
    while (stmts.length <= targetIdx) {
      stmts.push({
        monthName: stmts.length === 0 ? 'Corte Actual' : 'Próximo Corte',
        cutDate: `Corte día ${c.cutDay}`,
        payDate: `Pago día ${c.payDay}`,
        minimumPayment: 0,
        isEstimated: true,
      });
    }
    stmts[targetIdx] = {
      ...stmts[targetIdx],
      minimumPayment: (stmts[targetIdx].minimumPayment || 0) + amount,
    };

    return {
      ...c,
      totalDebt: (c.totalDebt || 0) + amount,
      statements: stmts,
    };
  });

  const tx: LedgerTransaction = {
    id: `tx-cr1x-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'EXPENSE_CREDIT_1X',
    amount,
    description: input.description,
    date: input.date,
    fromCajitaId: input.cajitaId,
    toCajitaId: reserve.id,
    cardId: card.id,
    statementTarget,
    coveredToReserveAmount: coveredToReserve,
    uncoveredAmount,
    uncoveredResolution: uncoveredAmount > 0 ? 'UNRESOLVED' : undefined,
    alreadyPaidAlert: input.alreadyPaidAlert,
    isExtraAdvance: input.isExtraAdvance,
    source: input.source,
  };

  return {
    ...state,
    unassignedBalance: nextUnassigned,
    cajitas: updatedCajitas,
    fixedExpenses: nextFixedExpenses,
    cards: updatedCards,
    transactions: [tx, ...(state.transactions || [])],
  };
}

/**
 * Resolves a pending "Rubro ya cubierto este mes" alert in 1 tap:
 * 1) IGNORE -> dismisses without altering balances
 * 2) CHARGE_POCKET -> charges Bolsillo Libre cleanly
 * 3) ADVANCE_NEXT_MONTH -> pays from Unassigned / Next Cut without touching current pocket or fixed Cajita
 */
export function resolveAlreadyPaidAlertV4(
  state: FinancialState,
  txId: string,
  resolution: 'IGNORE' | 'CHARGE_POCKET' | 'ADVANCE_NEXT_MONTH'
): FinancialState {
  const tx = (state.transactions || []).find((t) => t.id === txId);
  if (!tx || tx.alreadyPaidAlert !== 'PENDING') return state;

  if (resolution === 'IGNORE') {
    return {
      ...state,
      transactions: (state.transactions || []).map((t) =>
        t.id === txId ? { ...t, alreadyPaidAlert: 'IGNORED' } : t
      ),
    };
  }

  const withoutPending: FinancialState = {
    ...state,
    transactions: (state.transactions || []).filter((t) => t.id !== txId),
  };

  const pocketCajita = (withoutPending.cajitas || []).find((c) => c.cajitaType === 'POCKET');
  const targetBucket =
    resolution === 'CHARGE_POCKET' && pocketCajita ? pocketCajita.id : 'UNASSIGNED';
  const alertFlag: LedgerTransaction['alreadyPaidAlert'] =
    resolution === 'CHARGE_POCKET' ? 'CHARGED_POCKET' : 'ADVANCED_NEXT_MONTH';

  if (tx.kind === 'EXPENSE_CREDIT_1X' && tx.cardId) {
    return recordExpenseCredit1xV4(withoutPending, {
      amount: tx.amount,
      description: tx.description,
      date: tx.date,
      cardId: tx.cardId,
      cajitaId: targetBucket,
      source: tx.source,
      alreadyPaidAlert: alertFlag,
      isExtraAdvance: resolution === 'ADVANCE_NEXT_MONTH',
      forceStatementTarget: resolution === 'ADVANCE_NEXT_MONTH' ? 'NEXT' : tx.statementTarget,
    });
  }

  return recordExpenseCashV4(withoutPending, {
    amount: tx.amount,
    description: tx.description,
    date: tx.date,
    accountId: tx.accountId,
    cajitaId: targetBucket,
    source: tx.source,
    alreadyPaidAlert: alertFlag,
    isExtraAdvance: resolution === 'ADVANCE_NEXT_MONTH',
  });
}

export function coverUncoveredCreditTxV4(
  state: FinancialState,
  txId: string,
  fromBucketId: string // 'UNASSIGNED' or cajita.id
): FinancialState {
  const tx = (state.transactions || []).find((t) => t.id === txId);
  if (!tx || !tx.uncoveredAmount || tx.uncoveredAmount <= 0 || !tx.toCajitaId) {
    return state;
  }

  const needed = tx.uncoveredAmount;
  let nextUnassigned = state.unassignedBalance || 0;
  let nextCajitas = [...(state.cajitas || [])];

  if (fromBucketId === 'UNASSIGNED') {
    if (nextUnassigned < needed) return state;
    nextUnassigned -= needed;
  } else {
    const src = nextCajitas.find((c) => c.id === fromBucketId);
    if (!src || src.balance < needed) return state;
    nextCajitas = nextCajitas.map((c) =>
      c.id === fromBucketId ? { ...c, balance: c.balance - needed } : c
    );
  }

  nextCajitas = nextCajitas.map((c) => {
    if (c.id !== tx.toCajitaId) return c;
    const { current, next } = getReserveBreakdown(c);
    const nextCur = tx.statementTarget === 'NEXT' ? current : current + needed;
    const nextNext = tx.statementTarget === 'NEXT' ? next + needed : next;
    return {
      ...c,
      balance: nextCur + nextNext,
      reservedCurrentStatement: nextCur,
      reservedNextStatement: nextNext,
    };
  });

  return {
    ...state,
    unassignedBalance: nextUnassigned,
    cajitas: nextCajitas,
    transactions: (state.transactions || []).map((t) =>
      t.id === txId
        ? {
            ...t,
            coveredToReserveAmount: (t.coveredToReserveAmount || 0) + needed,
            uncoveredAmount: 0,
            uncoveredResolution: 'COVERED',
          }
        : t
    ),
  };
}

export function deferUncoveredCreditTxV4(state: FinancialState, txId: string): FinancialState {
  return {
    ...state,
    transactions: (state.transactions || []).map((t) =>
      t.id === txId ? { ...t, uncoveredResolution: 'DEFERRED_NEXT_CUT' } : t
    ),
  };
}

export function convertCredit1xToInstallmentsV4(
  state: FinancialState,
  txId: string,
  installments: number,
  rateMv: number
): FinancialState {
  const tx = (state.transactions || []).find((t) => t.id === txId);
  if (!tx || tx.kind !== 'EXPENSE_CREDIT_1X' || !tx.cardId || installments < 2) {
    return state;
  }

  const covered = tx.coveredToReserveAmount || 0;
  const sim = calculateInstallmentPayment(tx.amount, installments, rateMv);
  const newPurchase: CreditPurchase = {
    id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    merchant: tx.description,
    monthlyAmount: sim.monthlyPayment,
    totalInstallments: installments,
    currentInstallment: 1,
    interestRateMv: rateMv,
    remainingBalance: tx.amount,
  };

  // 1. Reverse exact covered amount: Reserve -> source Cajita
  const updatedCajitas = (state.cajitas || []).map((c) => {
    if (c.id === tx.toCajitaId) {
      const { current, next } = getReserveBreakdown(c);
      const nextCur = tx.statementTarget === 'NEXT' ? current : Math.max(0, current - covered);
      const nextNext = tx.statementTarget === 'NEXT' ? Math.max(0, next - covered) : next;
      return {
        ...c,
        balance: c.balance - covered,
        reservedCurrentStatement: nextCur,
        reservedNextStatement: nextNext,
      };
    }
    if (c.id === tx.fromCajitaId) {
      return { ...c, balance: c.balance + covered };
    }
    return c;
  });

  // 2. Replace 1x statement charge with installment schedule
  const targetIdx = tx.statementTarget === 'CURRENT' ? 0 : 1;
  const updatedCards = getConsolidatedCards(state).map((c) => {
    if (c.id !== tx.cardId) return c;
    const stmts = [...(c.statements || [])];
    if (stmts[targetIdx]) {
      stmts[targetIdx] = {
        ...stmts[targetIdx],
        minimumPayment: Math.max(0, (stmts[targetIdx].minimumPayment || 0) - tx.amount),
      };
    }
    for (let k = 0; k < Math.min(installments, 12); k++) {
      const idx = targetIdx + k;
      while (stmts.length <= idx) {
        stmts.push({
          monthName: `Mes +${idx}`,
          cutDate: `Corte día ${c.cutDay}`,
          payDate: `Pago día ${c.payDay}`,
          minimumPayment: 0,
          isEstimated: true,
        });
      }
      stmts[idx] = {
        ...stmts[idx],
        minimumPayment: (stmts[idx].minimumPayment || 0) + sim.monthlyPayment,
      };
    }
    return {
      ...c,
      purchases: [newPurchase, ...c.purchases],
      statements: stmts,
    };
  });

  return {
    ...state,
    cajitas: updatedCajitas,
    cards: updatedCards,
    transactions: (state.transactions || []).map((t) =>
      t.id === txId
        ? {
            ...t,
            kind: 'EXPENSE_CREDIT_INSTALLMENTS',
            coveredToReserveAmount: 0,
            uncoveredAmount: 0,
            uncoveredResolution: 'CONVERTED_INSTALLMENTS',
          }
        : t
    ),
  };
}

export function payCreditCardFromReserveV4(
  state: FinancialState,
  input: {
    cardId: string;
    accountId?: string;
    amount: number;
    date: string;
  }
): FinancialState {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0) return state;

  const accounts = resolveDefaultAccount(state.accounts || []);
  const targetAccountId = input.accountId && accounts.some((a) => a.id === input.accountId)
    ? input.accountId
    : accounts[0].id;

  const cards = getConsolidatedCards(state);
  const card = cards.find((c) => c.id === input.cardId);
  if (!card) return state;

  const { cajitas: withReserve, reserve } = getOrCreateCardReserveCajita(state.cajitas || [], card);

  const tx: LedgerTransaction = {
    id: `tx-ccpay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'CREDIT_CARD_PAYMENT',
    amount,
    description: `Pago ${card.alias || card.bankName}`,
    date: input.date,
    accountId: targetAccountId,
    fromCajitaId: reserve.id,
    cardId: card.id,
    source: 'MANUAL',
  };

  const nextCards = cards.map((c) => {
    if (c.id !== card.id) return c;
    const stmts = [...(c.statements || [])];
    if (stmts[0]) {
      stmts[0] = {
        ...stmts[0],
        minimumPayment: Math.max(0, stmts[0].minimumPayment - amount),
      };
    }
    return {
      ...c,
      totalDebt: Math.max(0, c.totalDebt - amount),
      statements: stmts,
    };
  });

  const paidCard = nextCards.find((c) => c.id === card.id);
  const currentCleared = (paidCard?.statements?.[0]?.minimumPayment ?? 0) === 0;

  return {
    ...state,
    accounts: accounts.map((a) =>
      a.id === targetAccountId ? { ...a, balance: a.balance - amount } : a
    ),
    cajitas: withReserve.map((c) => {
      if (c.id !== reserve.id) return c;
      const { current, next } = getReserveBreakdown(c);
      const deductCur = Math.min(current, amount);
      const overflowNext = Math.max(0, amount - deductCur);
      const remCur = current - deductCur;
      const remNext = Math.max(0, next - overflowNext);
      const nextBalance = c.balance - amount;
      return {
        ...c,
        balance: nextBalance,
        reservedCurrentStatement: currentCleared ? Math.max(0, remCur + remNext) : remCur,
        reservedNextStatement: currentCleared ? 0 : remNext,
      };
    }),
    cards: nextCards,
    transactions: [tx, ...(state.transactions || [])],
  };
}

export function transferBetweenCajitasV4(
  state: FinancialState,
  input: {
    fromId: string; // 'UNASSIGNED' or cajitaId
    toId: string; // 'UNASSIGNED' or cajitaId
    amount: number;
    description: string;
    date: string;
    countAsFunding?: boolean;
  }
): FinancialState {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0 || input.fromId === input.toId) return state;

  let nextUnassigned = state.unassignedBalance || 0;
  let nextCajitas = [...(state.cajitas || [])];

  if (input.fromId === 'UNASSIGNED') {
    nextUnassigned -= amount;
  } else {
    nextCajitas = nextCajitas.map((c) => {
      if (c.id !== input.fromId) return c;
      if (c.cajitaType === 'CREDIT_CARD_RESERVE') {
        const { current, next } = getReserveBreakdown(c);
        const deductCur = Math.min(current, amount);
        const remNext = Math.max(0, next - Math.max(0, amount - deductCur));
        return {
          ...c,
          balance: c.balance - amount,
          reservedCurrentStatement: current - deductCur,
          reservedNextStatement: remNext,
        };
      }
      return { ...c, balance: c.balance - amount };
    });
  }

  if (input.toId === 'UNASSIGNED') {
    nextUnassigned += amount;
  } else {
    nextCajitas = nextCajitas.map((c) => {
      if (c.id !== input.toId) return c;
      const fundedPatch = input.countAsFunding
        ? { fundedThisMonth: (c.fundedThisMonth || 0) + amount }
        : {};
      if (c.cajitaType === 'CREDIT_CARD_RESERVE') {
        const { current, next } = getReserveBreakdown(c);
        return {
          ...c,
          ...fundedPatch,
          balance: c.balance + amount,
          reservedCurrentStatement: current + amount,
          reservedNextStatement: next,
        };
      }
      return { ...c, ...fundedPatch, balance: c.balance + amount };
    });
  }

  const tx: LedgerTransaction = {
    id: `tx-trf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'TRANSFER',
    amount,
    description: input.description,
    date: input.date,
    fromCajitaId: input.fromId,
    toCajitaId: input.toId,
    source: 'MANUAL',
  };

  return {
    ...state,
    unassignedBalance: nextUnassigned,
    cajitas: nextCajitas,
    transactions: [tx, ...(state.transactions || [])],
  };
}

export function recordDebtPaymentV4(
  state: FinancialState,
  input: {
    debtId: string;
    amount: number;
    fromBucketId: string; // 'UNASSIGNED' or cajitaId
    accountId?: string;
    date: string;
  }
): FinancialState {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0) return state;

  const accounts = resolveDefaultAccount(state.accounts || []);
  const targetAccountId = input.accountId && accounts.some((a) => a.id === input.accountId)
    ? input.accountId
    : accounts[0].id;

  const debts = getConsolidatedDebts(state);
  const targetDebt = debts.find((d) => d.id === input.debtId);
  if (!targetDebt) return state;

  let nextUnassigned = state.unassignedBalance || 0;
  let nextCajitas = [...(state.cajitas || [])];

  if (input.fromBucketId === 'UNASSIGNED') {
    nextUnassigned -= amount;
  } else {
    nextCajitas = nextCajitas.map((c) =>
      c.id === input.fromBucketId ? { ...c, balance: c.balance - amount } : c
    );
  }

  const tx: LedgerTransaction = {
    id: `tx-debt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: 'DEBT_PAYMENT',
    amount,
    description: `Abono a ${targetDebt.name}`,
    date: input.date,
    accountId: targetAccountId,
    fromCajitaId: input.fromBucketId,
    debtId: targetDebt.id,
    source: 'MANUAL',
  };

  return {
    ...state,
    accounts: accounts.map((a) =>
      a.id === targetAccountId ? { ...a, balance: a.balance - amount } : a
    ),
    unassignedBalance: nextUnassigned,
    cajitas: nextCajitas,
    customDebts: debts.map((d) =>
      d.id === targetDebt.id
        ? { ...d, remainingBalance: Math.max(0, d.remainingBalance - amount) }
        : d
    ),
    transactions: [tx, ...(state.transactions || [])],
  };
}

export interface MonthFundingAllocation {
  cajitaId: string;
  name: string;
  cajitaType: Cajita['cajitaType'];
  suggestedAmount: number;
  currentBalance: number;
  targetAmount: number;
}

/**
 * Computes auto-funding plan in priority order:
 * 1. Fixed monthly/accumulative -> 2. Card reserves (missing only) -> 3. Pocket -> 4. Events/Sinking/Goals
 */
export function computeMonthFundingPlan(state: FinancialState): {
  unassignedAvailable: number;
  allocations: MonthFundingAllocation[];
  totalSuggested: number;
} {
  const unassignedAvailable = Math.max(0, state.unassignedBalance || 0);
  const cajitas = (state.cajitas || []).filter((c) => c.isActive);
  const cards = getConsolidatedCards(state);

  const priorityRank = (t: Cajita['cajitaType']): number => {
    if (t === 'FIXED_MONTHLY' || t === 'FIXED_ACCUMULATIVE') return 1;
    if (t === 'CREDIT_CARD_RESERVE') return 2;
    if (t === 'POCKET') return 3;
    if (t === 'SINKING_FUND') return 4;
    if (t === 'EVENT') return 5;
    return 6;
  };

  const sorted = [...cajitas].sort((a, b) => priorityRank(a.cajitaType) - priorityRank(b.cajitaType));
  const allocations: MonthFundingAllocation[] = [];
  let remainingPool = unassignedAvailable;

  for (const c of sorted) {
    let target = c.monthlyTarget || 0;
    let currentFundedOrBalance = Math.max(c.balance, 0);

    if (c.cajitaType === 'CREDIT_CARD_RESERVE' && c.linkedCardId) {
      const card = cards.find((cd) => cd.id === c.linkedCardId);
      target = card?.statements?.[0]?.minimumPayment ?? card?.minimumPayment ?? target;
      // Only check money reserved for CURRENT statement so post-cutDay charges in reservedNextStatement don't reduce it
      currentFundedOrBalance = Math.max(0, getReserveBreakdown(c).current);
    } else if (c.cajitaType === 'POCKET') {
      target = c.monthlyTarget ?? state.targetMonthlyBuffer ?? 0;
      currentFundedOrBalance =
        typeof c.fundedThisMonth === 'number'
          ? Math.max(c.fundedThisMonth, c.balance)
          : Math.max(0, c.balance);
    } else if (c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE') {
      if (c.isPaid) {
        currentFundedOrBalance = Math.max(target, c.balance, c.fundedThisMonth || 0);
      } else if (typeof c.fundedThisMonth === 'number') {
        currentFundedOrBalance = Math.max(c.fundedThisMonth, c.balance);
      }
    } else if (c.cajitaType === 'SINKING_FUND' && c.goalTarget && c.targetDate) {
      const now = new Date();
      const [y, m] = c.targetDate.split('-').map(Number);
      const monthsLeft = Math.max(1, (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1)));
      target = Math.ceil(Math.max(0, c.goalTarget - c.balance) / monthsLeft);
      currentFundedOrBalance = typeof c.fundedThisMonth === 'number' ? c.fundedThisMonth : 0;
    }

    // Rule 2: only fund missing gap (never double-fund already-funded pocket/fixed or 1x purchases already moved to reserve)
    const missing = Math.max(0, target - currentFundedOrBalance);
    const suggested = Math.min(remainingPool, missing);
    if (missing > 0 || target > 0) {
      allocations.push({
        cajitaId: c.id,
        name: c.name,
        cajitaType: c.cajitaType,
        suggestedAmount: suggested,
        currentBalance: currentFundedOrBalance,
        targetAmount: target,
      });
      remainingPool = Math.max(0, remainingPool - suggested);
    }
  }

  return {
    unassignedAvailable,
    allocations,
    totalSuggested: allocations.reduce((s, a) => s + a.suggestedAmount, 0),
  };
}

export function computeNetWorthV4(state: FinancialState): {
  liquidAssets: number;
  personalAssetsValue: number;
  totalLiabilities: number;
  netWorth: number;
} {
  // Rule 5: Σ accounts.balance already includes money reserved in CREDIT_CARD_RESERVE
  const liquidAssets = (state.accounts || []).reduce((s, a) => s + (a.balance || 0), 0);
  const personalAssetsValue = (state.assets || []).reduce(
    (s, a) => s + Math.round((a.estimatedValue || 0) * ((a.ownershipPercent ?? 100) / 100)),
    0
  );
  const debtsTotal = getConsolidatedDebts(state)
    .filter((d) => d.isActive)
    .reduce((s, d) => s + (d.remainingBalance || 0), 0);
  const cardsTotal = getConsolidatedCards(state).reduce((s, c) => s + (c.totalDebt || 0), 0);
  const totalLiabilities = debtsTotal + cardsTotal;

  return {
    liquidAssets,
    personalAssetsValue,
    totalLiabilities,
    netWorth: liquidAssets + personalAssetsValue - totalLiabilities,
  };
}

/**
 * Deletes a Cajita and returns its balance to `unassignedBalance`
 * so Σ accounts === unassigned + Σ cajitas stays exact.
 */
export function deleteCajitaV4(state: FinancialState, cajitaId: string): FinancialState {
  const target = (state.cajitas || []).find((c) => c.id === cajitaId);
  if (!target) return state;

  return {
    ...state,
    unassignedBalance: (state.unassignedBalance || 0) + (target.balance || 0),
    cajitas: (state.cajitas || []).filter((c) => c.id !== cajitaId),
  };
}

/**
 * Reverts a v4 LedgerTransaction (INCOME, EXPENSE_CASH, EXPENSE_CREDIT_1X, TRANSFER, DEBT_PAYMENT)
 * keeping Σ accounts === unassigned + Σ cajitas exact.
 */
export function revertLedgerTransactionV4(state: FinancialState, txId: string): FinancialState {
  const tx = (state.transactions || []).find((t) => t.id === txId);
  if (!tx || tx.isReverted) return state;

  let nextAccounts = [...(state.accounts || [])];
  let nextUnassigned = state.unassignedBalance || 0;
  let nextCajitas = [...(state.cajitas || [])];
  let nextCards = getConsolidatedCards(state);
  let nextDebts = getConsolidatedDebts(state);

  if (tx.kind === 'INCOME') {
    if (tx.status === 'RECEIVED') {
      nextAccounts = nextAccounts.map((a) =>
        a.id === tx.accountId ? { ...a, balance: a.balance - tx.amount } : a
      );
      nextUnassigned -= tx.amount;
    }
  } else if (tx.kind === 'EXPENSE_CASH') {
    if (tx.alreadyPaidAlert === 'PENDING') {
      return {
        ...state,
        transactions: (state.transactions || []).filter((t) => t.id !== txId),
      };
    }
    nextAccounts = nextAccounts.map((a) =>
      a.id === tx.accountId ? { ...a, balance: a.balance + tx.amount } : a
    );
    if (tx.fromCajitaId === 'UNASSIGNED') {
      nextUnassigned += tx.amount;
    } else {
      nextCajitas = nextCajitas.map((c) => {
        if (c.id !== tx.fromCajitaId) return c;
        const nextSpent = Math.max(0, (c.spentThisMonth || 0) - tx.amount);
        return {
          ...c,
          balance: c.balance + tx.amount,
          spentThisMonth: nextSpent,
          isPaid: c.monthlyTarget ? nextSpent >= c.monthlyTarget : false,
        };
      });
    }
  } else if (tx.kind === 'EXPENSE_CREDIT_1X') {
    if (tx.alreadyPaidAlert === 'PENDING') {
      return {
        ...state,
        transactions: (state.transactions || []).filter((t) => t.id !== txId),
      };
    }
    const covered = tx.coveredToReserveAmount || 0;
    nextCajitas = nextCajitas.map((c) => {
      if (c.id === tx.toCajitaId) {
        const { current, next } = getReserveBreakdown(c);
        const nextCur = tx.statementTarget === 'NEXT' ? current : Math.max(0, current - covered);
        const nextNext = tx.statementTarget === 'NEXT' ? Math.max(0, next - covered) : next;
        return {
          ...c,
          balance: c.balance - covered,
          reservedCurrentStatement: nextCur,
          reservedNextStatement: nextNext,
        };
      }
      if (c.id === tx.fromCajitaId) {
        const nextSpent = Math.max(0, (c.spentThisMonth || 0) - tx.amount);
        return {
          ...c,
          balance: c.balance + covered,
          spentThisMonth: nextSpent,
          isPaid: c.monthlyTarget ? nextSpent >= c.monthlyTarget : false,
        };
      }
      return c;
    });
    if (tx.fromCajitaId === 'UNASSIGNED') {
      nextUnassigned += covered;
    }
    nextCards = nextCards.map((card) => {
      if (card.id !== tx.cardId) return card;
      const idx = tx.statementTarget === 'CURRENT' ? 0 : 1;
      const stmts = [...(card.statements || [])];
      if (stmts[idx]) {
        stmts[idx] = { ...stmts[idx], minimumPayment: Math.max(0, stmts[idx].minimumPayment - tx.amount) };
      }
      return { ...card, totalDebt: Math.max(0, card.totalDebt - tx.amount), statements: stmts };
    });
  } else if (tx.kind === 'TRANSFER') {
    if (tx.fromCajitaId === 'UNASSIGNED') nextUnassigned += tx.amount;
    else nextCajitas = nextCajitas.map((c) => (c.id === tx.fromCajitaId ? { ...c, balance: c.balance + tx.amount } : c));

    if (tx.toCajitaId === 'UNASSIGNED') nextUnassigned -= tx.amount;
    else nextCajitas = nextCajitas.map((c) => (c.id === tx.toCajitaId ? { ...c, balance: c.balance - tx.amount } : c));
  } else if (tx.kind === 'DEBT_PAYMENT') {
    nextAccounts = nextAccounts.map((a) =>
      a.id === tx.accountId ? { ...a, balance: a.balance + tx.amount } : a
    );
    if (tx.fromCajitaId === 'UNASSIGNED') nextUnassigned += tx.amount;
    else nextCajitas = nextCajitas.map((c) => (c.id === tx.fromCajitaId ? { ...c, balance: c.balance + tx.amount } : c));
    nextDebts = nextDebts.map((d) =>
      d.id === tx.debtId ? { ...d, remainingBalance: d.remainingBalance + tx.amount } : d
    );
  }

  return {
    ...state,
    accounts: nextAccounts,
    unassignedBalance: nextUnassigned,
    cajitas: nextCajitas,
    cards: nextCards,
    customDebts: nextDebts,
    transactions: (state.transactions || []).filter((t) => t.id !== txId),
  };
}
