import { FinancialState } from '@/types/finance';
import {
  calculateInstallmentPayment,
  calculateNextMonthRadar,
  getConsolidatedCards,
  getConsolidatedDebts,
  getMonthKeyFromDate,
  getMonthLabelFromDate,
  getMonthlyEquivalent,
  getRemainingInstallmentsCount,
  getSpecialExpenseContribution,
} from '@/domain/financialEngine';
import { computeNetWorthV4 } from '@/domain/cajitasEngine';

export interface HealthAlertItem {
  id: string;
  kind: 'RISK' | 'POSITIVE';
  title: string;
  detail: string;
  amountImpact?: number;
  actionType?: 'SIMULATOR' | 'CAJITAS' | 'FUTURO';
  actionLabel?: string;
}

export interface FutureMonthRow {
  monthOffset: number;
  monthLabel: string;
  projectedIncome: number;
  fixedAndSinkingAndPocket: number;
  cardStatementsTotal: number;
  debtQuotasTotal: number;
  specialEventsTotal: number;
  netBalance: number;
  status: 'SURPLUS' | 'TIGHT' | 'DEFICIT';
  freedNotes: string[];
}

export interface FinancialHealthReport {
  overallStatus: 'HEALTHY' | 'CAUTION' | 'ALERT';
  dtiPct: number;
  monthlyIncome: number;
  monthlyDebtAndDeferredQuotas: number;
  monthlyInterestCost: number;
  annualInterestCost: number;
  highestInterestName: string;
  highestInterestMonthly: number;
  highestInterestRateName: string;
  highestInterestRateMv: number;
  savingsProgressPct: number;
  savingsProgressAmount: number;
  alerts: HealthAlertItem[];
  essentialMonthlyCost: number;
  emergencyFundBalance: number;
  emergencyMonthsCovered: number;
  netWorth: number;
  netWorthDelta: number | null;
}

function formatCopSigned(val: number): string {
  const rounded = Math.round(val);
  const abs = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.abs(rounded));
  return rounded < 0 ? `-$${abs}` : `$${abs}`;
}

export function projectFuture12Months(
  state: FinancialState,
  scenario?: { extraMonthlyIncome?: number; extraMonthlyFixedExpense?: number }
): FutureMonthRow[] {
  const cards = getConsolidatedCards(state);
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const cajitas = (state.cajitas || []).filter((c) => c.isActive);
  const radar = calculateNextMonthRadar(state);

  const baseSalary = state.incomes.salary || 0;
  const fixedSum =
    cajitas
      .filter((c) => c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE')
      .reduce((s, c) => s + (c.monthlyTarget || 0), 0) ||
    (state.fixedExpenses || [])
      .filter((f) => f.isActive)
      .reduce((s, f) => s + getMonthlyEquivalent(f.amount, f.frequency), 0);

  const sinkingMonthly = cajitas
    .filter((c) => c.cajitaType === 'SINKING_FUND' && c.goalTarget && c.balance < c.goalTarget)
    .reduce((s, c) => {
      if (!c.targetDate) return s + Math.round((c.goalTarget! - c.balance) / 12);
      const now = new Date();
      const [y, m] = c.targetDate.split('-').map(Number);
      const monthsLeft = Math.max(1, (y - now.getFullYear()) * 12 + (m - (now.getMonth() + 1)));
      return s + Math.ceil((c.goalTarget! - c.balance) / monthsLeft);
    }, 0);

  const extraInc = scenario?.extraMonthlyIncome || 0;
  const extraFx = scenario?.extraMonthlyFixedExpense || 0;
  const buffer = state.targetMonthlyBuffer || 0;

  // Track active debt balances across 12 months so debts auto-shut-off when paid in full
  const simDebtBalances: Record<string, number> = {};
  const debtAlreadyFreed: Record<string, boolean> = {};
  for (const d of debts) {
    simDebtBalances[d.id] = d.remainingBalance || 0;
    debtAlreadyFreed[d.id] = false;
  }

  const rows: FutureMonthRow[] = [];

  for (let offset = 1; offset <= 12; offset++) {
    const monthKey = getMonthKeyFromDate(offset, state.activeMonthKey);
    const monthLabel = getMonthLabelFromDate(offset, state.activeMonthKey);
    // Use base salary + explicitly programmed income entries for that month + Prima only if target month is Dec (never leak hidden savingsDic)
    const scheduledEntries = (state.incomeEntries || [])
      .filter((e) => e.date?.startsWith(monthKey))
      .reduce((s, e) => s + (e.amount || 0), 0);
    const decemberPrima = monthKey.endsWith('-12') ? state.incomes.primaDic || 0 : 0;
    const projectedIncome = baseSalary + decemberPrima + scheduledEntries + extraInc;

    // Statements or running card installments at offset
    const cardStatementsTotal =
      offset === 1 && state.isDemoSeed
        ? radar.nuPaymentExpected
        : cards.reduce((s, c) => {
            if (c.statements?.[offset]?.minimumPayment !== undefined) {
              return s + c.statements[offset].minimumPayment;
            }
            if (offset === 1 && c.statements?.[1]?.minimumPayment !== undefined) {
              return s + c.statements[1].minimumPayment;
            }
            if (offset === 1 && !c.statements?.[1] && (!c.purchases || c.purchases.length === 0)) {
              return s + (c.minimumPayment || 0);
            }
            const activeInstallmentsSum = (c.purchases || []).reduce((ps, p) => {
              const rem = getRemainingInstallmentsCount(p);
              return offset <= rem ? ps + p.monthlyAmount : ps;
            }, 0);
            return s + activeInstallmentsSum;
          }, 0);

    // Debts still active at offset (supports both explicit remainingInstallments and balance amortization)
    const freedNotes: string[] = [];
    const debtQuotasTotal = debts.reduce((s, d) => {
      const quota = getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency);
      if (typeof d.remainingInstallments === 'number' && d.remainingInstallments > 0) {
        if (offset === d.remainingInstallments + 1) {
          freedNotes.push(`${d.name} finalizada (+${formatCopSigned(quota)}/m)`);
        }
        if (offset > d.remainingInstallments) return s;
        return s + quota;
      }

      if ((d.remainingBalance || 0) > 0) {
        const curBal = simDebtBalances[d.id] || 0;
        if (curBal <= 0) {
          if (!debtAlreadyFreed[d.id]) {
            debtAlreadyFreed[d.id] = true;
            freedNotes.push(`${d.name} finalizada (+${formatCopSigned(quota)}/m)`);
          }
          return s;
        }
        const rate = (d.interestRateMv || 0) / 100;
        const intr = curBal * rate;
        const pay = Math.min(curBal + intr, quota);
        simDebtBalances[d.id] = Math.max(0, curBal + intr - pay);
        return s + Math.round(pay);
      }

      // Shared quota (remainingBalance === 0 & no installment counter) continues monthly
      return s + quota;
    }, 0);

    const specialEventsTotal = (state.customSpecialExpenses || []).reduce(
      (sum, exp) => sum + getSpecialExpenseContribution(exp, offset, state.activeMonthKey),
      0
    );

    const fixedAndSinkingAndPocket = Math.round(fixedSum + sinkingMonthly + buffer + extraFx);
    const totalOut =
      fixedAndSinkingAndPocket + cardStatementsTotal + debtQuotasTotal + specialEventsTotal;
    const netBalance = Math.round(projectedIncome - totalOut);

    const status: FutureMonthRow['status'] =
      netBalance < 0 ? 'DEFICIT' : netBalance < 200000 ? 'TIGHT' : 'SURPLUS';

    rows.push({
      monthOffset: offset,
      monthLabel,
      projectedIncome: Math.round(projectedIncome),
      fixedAndSinkingAndPocket,
      cardStatementsTotal: Math.round(cardStatementsTotal),
      debtQuotasTotal: Math.round(debtQuotasTotal),
      specialEventsTotal: Math.round(specialEventsTotal),
      netBalance,
      status,
      freedNotes,
    });
  }

  return rows;
}

export function computeFinancialHealthV4(state: FinancialState): FinancialHealthReport {
  const cards = getConsolidatedCards(state);
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const cajitas = (state.cajitas || []).filter((c) => c.isActive);
  const txs = state.transactions || [];

  const receivedTxIncome = txs
    .filter((t) => t.kind === 'INCOME' && t.status !== 'PENDING')
    .reduce((s, t) => s + t.amount, 0);
  // New monthly income strictly excludes prior savings (savingsNov)
  const monthlyIncome = Math.max(
    1,
    state.incomes.salary + (state.incomes.extras || 0) + receivedTxIncome
  );
  const baseSalary = Math.max(1, state.incomes.salary || monthlyIncome);

  // Rule: DTI = fixed credit quotas + deferred (>1 installment) card quotas / base net monthly salary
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
  const dtiPct = Math.round((monthlyDebtAndDeferredQuotas / baseSalary) * 100);

  // Interest cost monthly & annual + top cost (COP/month) + highest rate (% M.V.)
  let monthlyInterestCost = 0;
  let highestInterestName = 'Sin deudas con interés';
  let highestInterestMonthly = 0;
  let highestInterestRateName = 'Sin tasa activa';
  let highestInterestRateMv = 0;

  for (const d of debts) {
    const ratePct = d.interestRateMv ?? (d.id === 'debt-cell' ? state.debts?.cellRateMv ?? 0 : 0);
    const intr = Math.round((d.remainingBalance || 0) * (ratePct / 100));
    monthlyInterestCost += intr;
    if (intr > highestInterestMonthly) {
      highestInterestMonthly = intr;
      highestInterestName = d.name;
    }
    if (d.remainingBalance > 0 && ratePct > highestInterestRateMv) {
      highestInterestRateMv = ratePct;
      highestInterestRateName = d.name;
    }
  }
  for (const c of cards) {
    for (const p of c.purchases || []) {
      const ratePct = p.interestRateMv || 0;
      const intr = Math.round((p.remainingBalance || 0) * (ratePct / 100));
      monthlyInterestCost += intr;
      if (intr > highestInterestMonthly) {
        highestInterestMonthly = intr;
        highestInterestName = `${p.merchant} (${c.alias})`;
      }
      if (p.remainingBalance > 0 && ratePct > highestInterestRateMv) {
        highestInterestRateMv = ratePct;
        highestInterestRateName = `${p.merchant} (${c.alias})`;
      }
    }
  }
  const annualInterestCost = monthlyInterestCost * 12;

  // Progress of the month: net savings in GOAL/EMERGENCY_FUND (deposits - withdrawals) + extraordinary debt capital payments
  const netGoalSavings = txs
    .filter((t) => t.kind === 'TRANSFER')
    .reduce((sum, t) => {
      const toGoal = cajitas.find((c) => c.id === t.toCajitaId);
      const fromGoal = cajitas.find((c) => c.id === t.fromCajitaId);
      const toIsGoal = toGoal?.cajitaType === 'GOAL' || toGoal?.goalRole === 'EMERGENCY_FUND';
      const fromIsGoal = fromGoal?.cajitaType === 'GOAL' || fromGoal?.goalRole === 'EMERGENCY_FUND';
      if (toIsGoal && !fromIsGoal) return sum + t.amount;
      if (fromIsGoal && !toIsGoal) return sum - t.amount;
      return sum;
    }, 0);
  const extraDebtPays =
    txs.filter((t) => t.kind === 'DEBT_PAYMENT').reduce((s, t) => s + t.amount, 0) +
    debts.reduce((s, d) => s + (d.extraPaymentThisMonth || 0), 0);
  const savingsProgressAmount = Math.max(0, Math.round(netGoalSavings + extraDebtPays));
  const savingsProgressPct = Math.min(100, Math.round((savingsProgressAmount / monthlyIncome) * 100));

  // Emergency Fund: "1 month essential" = essential Cajitas + mandatory credit quotas
  const essentialCajitasCost = cajitas
    .filter((c) => c.isEssential)
    .reduce((s, c) => s + (c.monthlyTarget || 0), 0);
  const essentialMonthlyCost = Math.round(essentialCajitasCost + fixedDebtQuotas);
  const emergencyFundBalance = cajitas
    .filter((c) => c.goalRole === 'EMERGENCY_FUND')
    .reduce((s, c) => s + Math.max(0, c.balance), 0);
  const emergencyMonthsCovered =
    essentialMonthlyCost > 0
      ? Number((emergencyFundBalance / essentialMonthlyCost).toFixed(1))
      : 0;

  const nw = computeNetWorthV4(state);
  const prevSnap = (state.monthlySnapshots || [])[0];
  const netWorthDelta = prevSnap ? nw.netWorth - prevSnap.netWorth : null;

  // 6-12 month alerts (mandatory risks + precise positives without +1 bug)
  const alerts: HealthAlertItem[] = [];
  const futureRows = projectFuture12Months(state);

  for (const row of futureRows) {
    if (row.netBalance < 0) {
      alerts.push({
        id: `risk-deficit-${row.monthOffset}`,
        kind: 'RISK',
        title: `Déficit proyectado en ${row.monthLabel}: ${formatCopSigned(row.netBalance)}`,
        detail: `Tus compromisos más el bolsillo proyectan un faltante de ${formatCopSigned(Math.abs(row.netBalance))}.`,
        amountImpact: row.netBalance,
        actionType: 'FUTURO',
        actionLabel: 'Simular ajuste',
      });
    }
  }

  // Card minimum coverage gaps (evaluated strictly on reservedCurrentStatement)
  for (const card of cards) {
    const minDue = card.statements?.[0]?.minimumPayment ?? card.minimumPayment ?? 0;
    const reserve = cajitas.find((c) => c.cajitaType === 'CREDIT_CARD_RESERVE' && c.linkedCardId === card.id);
    const nextRes = Math.max(0, reserve?.reservedNextStatement || 0);
    const reservedBal =
      typeof reserve?.reservedCurrentStatement === 'number'
        ? Math.max(0, reserve.reservedCurrentStatement)
        : Math.max(0, (reserve?.balance || 0) - nextRes);
    if (minDue > 0 && reservedBal < minDue) {
      const pct = Math.round((reservedBal / minDue) * 100);
      alerts.push({
        id: `risk-card-${card.id}`,
        kind: 'RISK',
        title: `Cobertura baja en ${card.alias}: ${pct}% de ${formatCopSigned(minDue)}`,
        detail: `Faltan ${formatCopSigned(minDue - reservedBal)} en tu Reserva antes del pago del día ${card.payDay}.`,
        amountImpact: minDue - reservedBal,
        actionType: 'CAJITAS',
        actionLabel: 'Fondear Reserva',
      });
    }
  }

  for (const c of cajitas) {
    if (c.cajitaType === 'SINKING_FUND' && c.goalTarget && c.balance < c.goalTarget) {
      alerts.push({
        id: `risk-sf-${c.id}`,
        kind: 'RISK',
        title: `Provisión pendiente: ${c.name}`,
        detail: `Faltan ${formatCopSigned(c.goalTarget - c.balance)}${c.targetDate ? ` para ${c.targetDate}` : ''}.`,
        amountImpact: c.goalTarget - c.balance,
        actionType: 'CAJITAS',
        actionLabel: 'Guardar en provisión',
      });
    }
  }

  for (const d of debts) {
    if (typeof d.remainingInstallments === 'number' && d.remainingInstallments > 0 && d.remainingInstallments <= 3) {
      alerts.push({
        id: `pos-debt-${d.id}`,
        kind: 'POSITIVE',
        title: `¡${d.name} termina en ${d.remainingInstallments} cuotas!`,
        detail: `Al terminar liberarás ${formatCopSigned(d.monthlyQuota)}/mes para acelerar otra deuda o meta.`,
        amountImpact: d.monthlyQuota,
        actionType: 'SIMULATOR',
        actionLabel: 'Asignar flujo liberado',
      });
    }
  }

  for (const c of cards) {
    for (const p of c.purchases || []) {
      const rem = getRemainingInstallmentsCount(p);
      if (rem > 0 && rem <= 2 && p.totalInstallments > 1) {
        alerts.push({
          id: `pos-cp-${p.id}`,
          kind: 'POSITIVE',
          title: `${p.merchant} (${c.alias}): ${rem === 1 ? '1 cuota restante' : `${rem} cuotas restantes`}`,
          detail: `Al finalizar liberarás ${formatCopSigned(p.monthlyAmount)}/mes de tu extracto.`,
          amountImpact: p.monthlyAmount,
          actionType: 'SIMULATOR',
          actionLabel: 'Asignar flujo liberado',
        });
      }
    }
  }

  const hasDeficitAlert = futureRows.some((r) => r.netBalance < 0);
  const overallStatus: FinancialHealthReport['overallStatus'] =
    dtiPct > 35 || hasDeficitAlert
      ? 'ALERT'
      : dtiPct >= 25 || emergencyMonthsCovered < 1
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
    highestInterestRateName,
    highestInterestRateMv,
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
  tightestMonthLabel: string;
  tightestMonthDelta: number;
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
  const futureRows = projectFuture12Months(state);

  const monthsComparison: ViabilityResult['monthsComparison'] = [];
  let minAfter = Infinity;
  let tightestMonthLabel = futureRows[0]?.monthLabel || getMonthLabelFromDate(1);
  let tightestMonthDelta = 0;

  for (let i = 0; i < 12; i++) {
    const row = futureRows[i];
    const freeBefore = row ? row.netBalance : Math.round(health.monthlyIncome - health.essentialMonthlyCost);
    const offsetForCheck = i + 1; // offset 1..12
    const isHit =
      offsetForCheck >= Math.max(1, input.startOffsetMonths + 1) &&
      offsetForCheck < Math.max(1, input.startOffsetMonths + 1) + Math.max(1, input.installments);
    const extraCost = isHit ? (input.installments === 1 ? input.amount : sim.monthlyPayment) : 0;
    const freeAfter = Math.round(freeBefore - extraCost);

    if (freeAfter < minAfter) {
      minAfter = freeAfter;
      tightestMonthLabel = row?.monthLabel || getMonthLabelFromDate(offsetForCheck);
      tightestMonthDelta = freeAfter;
    }

    if (i < 6) {
      monthsComparison.push({
        monthLabel: row?.monthLabel || getMonthLabelFromDate(offsetForCheck),
        freeBefore,
        freeAfter,
      });
    }
  }

  const extraDtiQuota = input.paymentType === 'CARD' && input.installments > 1 ? sim.monthlyPayment : 0;
  const dtiAfter = Math.round(
    ((health.monthlyDebtAndDeferredQuotas + extraDtiQuota) / Math.max(1, state.incomes.salary || health.monthlyIncome)) * 100
  );

  const verdict: ViabilityResult['verdict'] =
    minAfter >= 0
      ? 'VIABLE'
      : minAfter >= -(state.targetMonthlyBuffer || 0)
      ? 'VIABLE_WITH_ADJUSTMENT'
      : 'NOT_VIABLE';

  const positiveSurpluses = futureRows.map((r) => r.netBalance).filter((v) => v > 0);
  const avgSaving =
    positiveSurpluses.length > 0
      ? positiveSurpluses.reduce((a, b) => a + b, 0) / positiveSurpluses.length
      : Math.max(50000, health.monthlyIncome * 0.15);
  const monthsToSaveCash = Math.max(1, Math.ceil(input.amount / avgSaving));

  return {
    verdict,
    monthlyPayment: sim.monthlyPayment,
    totalWithInterest: sim.totalWithInterest,
    totalInterestCost: sim.totalInterest,
    dtiBefore: health.dtiPct,
    dtiAfter,
    tightestMonthLabel,
    tightestMonthDelta,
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
      rateMv: ((d.interestRateMv ?? (d.id === 'debt-cell' ? state.debts?.cellRateMv ?? 0 : 0)) || 0) / 100,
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
          ordered.sort((a, b) =>
            a.id === options.targetDebtId ? -1 : b.id === options.targetDebtId ? 1 : b.rateMv - a.rateMv
          );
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
    ? `Prioriza "${orderedFirst.name}" (${(orderedFirst.rateMv * 100).toFixed(2)}% M.V.) para ahorrar ${formatCopSigned(Math.max(0, base.totalInterest - strat.totalInterest))} en intereses.`
    : 'No tienes deudas activas con interés.';

  const curvePoints = Array.from(
    { length: Math.min(6, Math.max(base.balancesByMonth.length, strat.balancesByMonth.length)) },
    (_, i) => ({
      monthLabel: getMonthLabelFromDate(i).split(' ')[0].slice(0, 3),
      baseBalance: base.balancesByMonth[i] ?? 0,
      strategyBalance: strat.balancesByMonth[i] ?? 0,
    })
  );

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
