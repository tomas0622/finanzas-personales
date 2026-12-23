import { FinancialState } from '@/types/finance';
import {
  calculateInstallmentPayment,
  getConsolidatedCards,
  getConsolidatedDebts,
  getMonthLabelFromDate,
  getMonthlyEquivalent,
} from '@/domain/financialEngine';
import { computeNetWorthV4 } from '@/domain/cajitasEngine';

export interface HealthAlertItem {
  id: string;
  kind: 'RISK' | 'POSITIVE';
  title: string;
  detail: string;
  amountImpact?: number;
}

export interface FinancialHealthReport {
  overallStatus: 'HEALTHY' | 'CAUTION' | 'ALERT';
  // Bloque A: Termómetro de hoy
  dtiPct: number;
  monthlyIncome: number;
  monthlyDebtAndDeferredQuotas: number;
  monthlyInterestCost: number;
  annualInterestCost: number;
  highestInterestName: string;
  highestInterestMonthly: number;
  savingsProgressPct: number;
  savingsProgressAmount: number;
  // Bloque B: Radar 6-12 meses
  alerts: HealthAlertItem[];
  // Bloque C: Blindaje y patrimonio
  essentialMonthlyCost: number;
  emergencyFundBalance: number;
  emergencyMonthsCovered: number;
  netWorth: number;
  netWorthDelta: number | null;
}

export function computeFinancialHealthV4(state: FinancialState): FinancialHealthReport {
  const cards = getConsolidatedCards(state);
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const cajitas = (state.cajitas || []).filter((c) => c.isActive);
  const txs = state.transactions || [];

  const receivedTxIncome = txs
    .filter((t) => t.kind === 'INCOME' && t.status !== 'PENDING')
    .reduce((s, t) => s + t.amount, 0);
  const monthlyIncome = Math.max(
    1,
    state.incomes.salary + (state.incomes.extras || 0) + receivedTxIncome
  );

  // Rule: DTI = fixed credit quotas + deferred (>1 installment) card quotas ONLY (excludes 1x purchases covered by Cajitas)
  const fixedDebtQuotas = debts.reduce(
    (s, d) => s + getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency),
    0
  );
  const deferredCardQuotas = cards.reduce(
    (s, c) =>
      s +
      (c.purchases || [])
        .filter((p) => p.totalInstallments > 1)
        .reduce((ps, p) => ps + (p.monthlyAmount || 0), 0),
    0
  );
  const monthlyDebtAndDeferredQuotas = Math.round(fixedDebtQuotas + deferredCardQuotas);
  const dtiPct = Math.round((monthlyDebtAndDeferredQuotas / monthlyIncome) * 100);

  // Interest cost monthly & annual + top interest generator
  let monthlyInterestCost = 0;
  let highestInterestName = 'Sin deudas con interés';
  let highestInterestMonthly = 0;

  for (const d of debts) {
    const rate = (d.interestRateMv || 0) / 100;
    const intr = Math.round((d.remainingBalance || 0) * rate);
    monthlyInterestCost += intr;
    if (intr > highestInterestMonthly) {
      highestInterestMonthly = intr;
      highestInterestName = d.name;
    }
  }
  for (const c of cards) {
    for (const p of c.purchases || []) {
      const rate = (p.interestRateMv || 0) / 100;
      const intr = Math.round((p.remainingBalance || 0) * rate);
      monthlyInterestCost += intr;
      if (intr > highestInterestMonthly) {
        highestInterestMonthly = intr;
        highestInterestName = `${p.merchant} (${c.alias})`;
      }
    }
  }
  const annualInterestCost = monthlyInterestCost * 12;

  // Progress of the month: savings in GOAL/EMERGENCY_FUND + extra capital debt payments (excludes CREDIT_CARD_RESERVE)
  const goalTransfers = txs
    .filter((t) => {
      if (t.kind !== 'TRANSFER') return false;
      const dest = cajitas.find((c) => c.id === t.toCajitaId);
      return dest?.cajitaType === 'GOAL' || dest?.goalRole === 'EMERGENCY_FUND';
    })
    .reduce((s, t) => s + t.amount, 0);
  const extraDebtPays =
    txs.filter((t) => t.kind === 'DEBT_PAYMENT').reduce((s, t) => s + t.amount, 0) +
    debts.reduce((s, d) => s + (d.extraPaymentThisMonth || 0), 0);
  const savingsProgressAmount = Math.round(goalTransfers + extraDebtPays);
  const savingsProgressPct = Math.min(100, Math.round((savingsProgressAmount / monthlyIncome) * 100));

  // Emergency Fund: "1 month" = essential Cajitas ONLY; balance = EMERGENCY_FUND Cajita ONLY
  const essentialMonthlyCost = cajitas
    .filter((c) => c.isEssential)
    .reduce((s, c) => s + (c.monthlyTarget || 0), 0);
  const emergencyFundBalance = cajitas
    .filter((c) => c.goalRole === 'EMERGENCY_FUND')
    .reduce((s, c) => s + Math.max(0, c.balance), 0);
  const emergencyMonthsCovered =
    essentialMonthlyCost > 0
      ? Number((emergencyFundBalance / essentialMonthlyCost).toFixed(1))
      : 0;

  // Net worth + delta vs previous snapshot
  const nw = computeNetWorthV4(state);
  const prevSnap = (state.monthlySnapshots || [])[0];
  const netWorthDelta = prevSnap ? nw.netWorth - prevSnap.netWorth : null;

  // 6-12 month actionable alerts (risk + positive)
  const alerts: HealthAlertItem[] = [];

  for (const c of cajitas) {
    if (c.cajitaType === 'SINKING_FUND' && c.goalTarget && c.balance < c.goalTarget) {
      alerts.push({
        id: `risk-sf-${c.id}`,
        kind: 'RISK',
        title: `Provisión pendiente: ${c.name}`,
        detail: `Te faltan ${c.goalTarget - c.balance > 0 ? `$${(c.goalTarget - c.balance).toLocaleString('es-CO')}` : '$0'}${c.targetDate ? ` antes de ${c.targetDate}` : ''}. Fondea mensualmente para evitar descuadres.`,
        amountImpact: c.goalTarget - c.balance,
      });
    }
  }

  for (const d of debts) {
    if (typeof d.remainingInstallments === 'number' && d.remainingInstallments > 0 && d.remainingInstallments <= 3) {
      alerts.push({
        id: `pos-debt-${d.id}`,
        kind: 'POSITIVE',
        title: `¡${d.name} termina pronto!`,
        detail: `Solo le quedan ${d.remainingInstallments} cuotas; al terminar liberarás flujo mensual para tus metas.`,
        amountImpact: d.monthlyQuota,
      });
    }
  }

  for (const c of cards) {
    for (const p of c.purchases || []) {
      const rem = p.totalInstallments - p.currentInstallment + 1;
      if (rem > 0 && rem <= 2 && p.totalInstallments > 1) {
        alerts.push({
          id: `pos-cp-${p.id}`,
          kind: 'POSITIVE',
          title: `Cuota por terminar: ${p.merchant}`,
          detail: `Quedan ${rem} cuotas en ${c.alias}; liberarás esa cuota mensual pronto.`,
          amountImpact: p.monthlyAmount,
        });
      }
    }
  }

  const fixedSum = cajitas
    .filter((c) => c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE')
    .reduce((s, c) => s + (c.monthlyTarget || 0), 0);
  const baseSurplus = monthlyIncome - (fixedSum + monthlyDebtAndDeferredQuotas + (state.targetMonthlyBuffer || 0));
  if (baseSurplus < 0) {
    alerts.unshift({
      id: 'risk-base-deficit',
      kind: 'RISK',
      title: 'Flujo base mensual ajustado',
      detail: `Con tu salario base actual te faltan $${Math.abs(Math.round(baseSurplus)).toLocaleString('es-CO')} para cubrir fijos, cuotas y tu bolsillo meta.`,
      amountImpact: baseSurplus,
    });
  }

  const overallStatus: FinancialHealthReport['overallStatus'] =
    dtiPct > 35 || baseSurplus < 0
      ? 'ALERT'
      : dtiPct > 30 || emergencyMonthsCovered < 1
      ? 'CAUTION'
      : 'HEALTHY';

  return {
    overallStatus,
    dtiPct,
    monthlyIncome,
    monthlyDebtAndDeferredQuotas,
    monthlyInterestCost,
    annualInterestCost,
    highestInterestName,
    highestInterestMonthly,
    savingsProgressPct,
    savingsProgressAmount,
    alerts,
    essentialMonthlyCost,
    emergencyFundBalance,
    emergencyMonthsCovered,
    netWorth: nw.netWorth,
    netWorthDelta,
  };
}

export interface ViabilityInput {
  name: string;
  amount: number;
  installments: number;
  rateMv: number;
  startOffsetMonths: number;
  paymentType: 'CASH' | 'CARD';
}

export interface ViabilityResult {
  verdict: 'VIABLE' | 'VIABLE_WITH_ADJUSTMENT' | 'NOT_VIABLE';
  monthlyPayment: number;
  totalWithInterest: number;
  totalInterestCost: number;
  dtiBefore: number;
  dtiAfter: number;
  monthsToSaveCash: number;
  monthsComparison: {
    monthLabel: string;
    freeBefore: number;
    freeAfter: number;
  }[];
}

export function simulatePurchaseViabilityV4(
  state: FinancialState,
  input: ViabilityInput
): ViabilityResult {
  const health = computeFinancialHealthV4(state);
  const sim = calculateInstallmentPayment(input.amount, Math.max(1, input.installments), input.rateMv);
  const cajitas = (state.cajitas || []).filter((c) => c.isActive);
  const fixedSum = cajitas
    .filter((c) => c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE')
    .reduce((s, c) => s + (c.monthlyTarget || 0), 0);
  const baseCommitted = fixedSum + health.monthlyDebtAndDeferredQuotas + (state.targetMonthlyBuffer || 0);
  const baseFree = health.monthlyIncome - baseCommitted;

  const monthsComparison: ViabilityResult['monthsComparison'] = [];
  let minAfter = Infinity;

  for (let i = 0; i < 6; i++) {
    const isHit =
      i >= input.startOffsetMonths &&
      i < input.startOffsetMonths + Math.max(1, input.installments);
    const extraCost = isHit ? (input.installments === 1 ? input.amount : sim.monthlyPayment) : 0;
    const freeAfter = Math.round(baseFree - extraCost);
    minAfter = Math.min(minAfter, freeAfter);
    monthsComparison.push({
      monthLabel: getMonthLabelFromDate(i),
      freeBefore: Math.round(baseFree),
      freeAfter,
    });
  }

  const extraDtiQuota = input.paymentType === 'CARD' && input.installments > 1 ? sim.monthlyPayment : 0;
  const dtiAfter = Math.round(
    ((health.monthlyDebtAndDeferredQuotas + extraDtiQuota) / Math.max(1, health.monthlyIncome)) * 100
  );

  const verdict: ViabilityResult['verdict'] =
    minAfter >= 0 ? 'VIABLE' : minAfter >= -(state.targetMonthlyBuffer || 0) ? 'VIABLE_WITH_ADJUSTMENT' : 'NOT_VIABLE';

  const monthlySavingCapacity = Math.max(50000, baseFree);
  const monthsToSaveCash = Math.max(1, Math.ceil(input.amount / monthlySavingCapacity));

  return {
    verdict,
    monthlyPayment: sim.monthlyPayment,
    totalWithInterest: sim.totalWithInterest,
    totalInterestCost: sim.totalInterest,
    dtiBefore: health.dtiPct,
    dtiAfter,
    monthsToSaveCash,
    monthsComparison,
  };
}

export type DebtStrategyType = 'BASE' | 'AVALANCHE' | 'SNOWBALL' | 'CUSTOM';

export interface DebtAccelerationResult {
  strategy: DebtStrategyType;
  baseMonthsToZero: number;
  strategyMonthsToZero: number;
  monthsSaved: number;
  baseTotalInterest: number;
  strategyTotalInterest: number;
  interestSavedCop: number;
  freedomDateLabel: string;
  firstMonthRecommendation: string;
  curvePoints: { monthLabel: string; baseBalance: number; strategyBalance: number }[];
}

export function simulateDebtAccelerationV4(
  state: FinancialState,
  options: {
    strategy: DebtStrategyType;
    extraMonthly: number;
    oneTimeExtra?: number;
    targetDebtId?: string;
  }
): DebtAccelerationResult {
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive && d.remainingBalance > 0);
  const cards = getConsolidatedCards(state);

  interface Obligation {
    id: string;
    name: string;
    balance: number;
    quota: number;
    rateMv: number;
  }

  const obligations: Obligation[] = [
    ...debts.map((d) => ({
      id: d.id,
      name: d.name,
      balance: d.remainingBalance,
      quota: Math.max(1, getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency)),
      rateMv: (d.interestRateMv || 0) / 100,
    })),
    ...cards.flatMap((c) =>
      (c.purchases || [])
        .filter((p) => p.remainingBalance > 0 && p.interestRateMv > 0)
        .map((p) => ({
          id: `cp:${p.id}`,
          name: `${p.merchant} (${c.alias})`,
          balance: p.remainingBalance,
          quota: Math.max(1, p.monthlyAmount),
          rateMv: (p.interestRateMv || 0) / 100,
        }))
    ),
  ];

  const runSim = (extraMonthly: number, oneTimeExtra: number, strategy: DebtStrategyType) => {
    const items = obligations.map((o) => ({ ...o }));
    let totalInterest = 0;
    let monthsToZero = items.every((i) => i.balance <= 0) ? 0 : -1;
    const balancesByMonth: number[] = [];

    for (let m = 0; m < 48; m++) {
      let pool = strategy === 'BASE' ? 0 : extraMonthly + (m === 0 ? oneTimeExtra : 0);

      for (const item of items) {
        if (item.balance <= 0) continue;
        const intr = item.balance * item.rateMv;
        totalInterest += intr;
        const pay = Math.min(item.balance + intr, item.quota);
        item.balance = Math.max(0, item.balance + intr - pay);
      }

      if (pool > 0) {
        const ordered = [...items].filter((i) => i.balance > 0);
        if (strategy === 'AVALANCHE') {
          ordered.sort((a, b) => b.rateMv - a.rateMv || b.balance - a.balance);
        } else if (strategy === 'SNOWBALL') {
          ordered.sort((a, b) => a.balance - b.balance);
        } else if (strategy === 'CUSTOM' && options.targetDebtId) {
          ordered.sort((a, b) => (a.id === options.targetDebtId ? -1 : b.id === options.targetDebtId ? 1 : b.rateMv - a.rateMv));
        }

        for (const target of ordered) {
          if (pool <= 0) break;
          const pay = Math.min(target.balance, pool);
          target.balance = Math.max(0, target.balance - pay);
          pool -= pay;
        }
      }

      const sumBal = Math.round(items.reduce((s, i) => s + i.balance, 0));
      balancesByMonth.push(sumBal);
      if (sumBal === 0 && monthsToZero === -1) {
        monthsToZero = m + 1;
      }
      if (sumBal === 0 && m >= 5) break;
    }

    return {
      monthsToZero: monthsToZero === -1 ? 48 : monthsToZero,
      totalInterest: Math.round(totalInterest),
      balancesByMonth,
    };
  };

  const base = runSim(0, 0, 'BASE');
  const strat = runSim(options.extraMonthly, options.oneTimeExtra || 0, options.strategy);

  const orderedFirst = [...obligations].sort((a, b) =>
    options.strategy === 'SNOWBALL' ? a.balance - b.balance : b.rateMv - a.rateMv
  )[0];

  const firstMonthRecommendation = orderedFirst
    ? `Prioriza "${orderedFirst.name}" (${(orderedFirst.rateMv * 100).toFixed(2)}% M.V.) para ahorrar ~${formatCop(Math.max(0, base.totalInterest - strat.totalInterest))} en intereses.`
    : 'No tienes deudas activas con interés.';

  const curvePoints = Array.from({ length: Math.min(6, Math.max(base.balancesByMonth.length, strat.balancesByMonth.length)) }, (_, i) => ({
    monthLabel: getMonthLabelFromDate(i).split(' ')[0].slice(0, 3),
    baseBalance: base.balancesByMonth[i] ?? 0,
    strategyBalance: strat.balancesByMonth[i] ?? 0,
  }));

  return {
    strategy: options.strategy,
    baseMonthsToZero: base.monthsToZero,
    strategyMonthsToZero: strat.monthsToZero,
    monthsSaved: Math.max(0, base.monthsToZero - strat.monthsToZero),
    baseTotalInterest: base.totalInterest,
    strategyTotalInterest: strat.totalInterest,
    interestSavedCop: Math.max(0, base.totalInterest - strat.totalInterest),
    freedomDateLabel: getMonthLabelFromDate(Math.max(0, strat.monthsToZero - 1)),
    firstMonthRecommendation,
    curvePoints,
  };
}

function formatCop(val: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(val);
}
