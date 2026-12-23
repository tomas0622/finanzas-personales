import { FinancialState, CreditCardAccount, CustomDebtItem, SpecialExpenseDynamic } from '@/types/finance';

export function getMonthlyEquivalent(amount: number, frequency?: 'MONTHLY' | 'BIWEEKLY'): number {
  return frequency === 'BIWEEKLY' ? amount * 2 : amount;
}

export function getConsolidatedDebts(state: FinancialState): CustomDebtItem[] {
  if (state.customDebts !== undefined) {
    return state.customDebts;
  }
  const { debts } = state;
  const items: CustomDebtItem[] = [];
  if (debts.motoMonthly > 0) {
    items.push({
      id: 'debt-moto',
      name: 'Crédito Vehículo',
      monthlyQuota: debts.motoMonthly,
      remainingBalance: 0,
      extraPaymentThisMonth: 0,
      isActive: true,
    });
  }
  if (debts.uniMonthly > 0) {
    items.push({
      id: 'debt-uni',
      name: 'Educación',
      monthlyQuota: debts.uniMonthly,
      remainingBalance: 0,
      extraPaymentThisMonth: 0,
      isActive: true,
    });
  }
  if (debts.cellCurrentBalance > 0 || debts.cellMandatoryMonthly > 0 || debts.cellExtraPaymentNov > 0) {
    items.push({
      id: 'debt-priority',
      name: 'Deuda Prioritaria',
      monthlyQuota: debts.cellMandatoryMonthly,
      remainingBalance: debts.cellCurrentBalance,
      extraPaymentThisMonth: debts.cellExtraPaymentNov,
      interestRateMv: debts.cellRateMv || 0,
      isPriority: true,
      isActive: true,
    });
  }
  return items;
}

export function getConsolidatedCards(state: FinancialState): CreditCardAccount[] {
  if (state.cards !== undefined) {
    return state.cards;
  }
  const purchases = state.nuCreditPurchases || [];
  const statements = state.nuStatements || [];
  const totalDebt = purchases.reduce((acc, p) => acc + p.remainingBalance, 0);
  return [
    {
      id: 'card-nu-1',
      bankId: 'nu',
      bankName: 'Nu Colombia',
      alias: 'Nu Crédito',
      last4: '4092',
      cutDay: 15,
      payDay: 4,
      minimumPayment: statements[0]?.minimumPayment || 0,
      totalDebt,
      purchases,
      statements,
    },
  ];
}

export interface MonthBalanceResult {
  totalIncome: number;
  activeFixedExpenses: number;
  cashFixedExpenses: number;
  creditFixedExpenses: number;
  cuotasAndDebtsTotal: number;
  nuPayment: number;
  specialExpensesTotal: number;
  totalCommitted: number;
  netFreeMoney: number;
  targetBuffer: number;
  status: 'POSITIVE' | 'WARNING' | 'NEGATIVE';
  statusBadgeText: string;
  marginVsBuffer: number;
  pocketSpent: number;
  pocketAvailable: number;
}

export interface NextMonthRadarResult {
  nextMonthName: string;
  totalIncome: number;
  fixedExpenses: number;
  cashFixedExpenses: number;
  creditFixedExpenses: number;
  cuotasAndDebts: number;
  nuPaymentExpected: number;
  specialEvents: number;
  targetBuffer: number;
  totalOutgoing: number;
  surplusForCellExtra: number;
  baseSurplusForCellExtra: number;
  extraSavingsAdded: number;
  contrastStatus: 'AHEAD' | 'ON_TRACK' | 'BEHIND';
  contrastMessage: string;
  isViable: boolean;
  verdictText: string;
}

export interface MonthPayoffRow {
  monthName: string;
  income: number;
  fixedExpenses: number;
  nuPayment: number;
  cellPayment: number;
  uniPayment: number;
  motoPayment: number;
  specialEvents: number;
  pocketBuffer: number;
  cellEndingBalance: number;
  nuEndingBalance: number;
  isCellPaidOff: boolean;
  isNuPaidOff: boolean;
  targetEndingBalance?: number;
  targetPayment?: number;
  isTargetPaidOff?: boolean;
}

export interface SimulationResult {
  monthlyPayment: number;
  totalInterest: number;
  totalWithInterest: number;
  impactNov: { freeMoney: number; status: 'POSITIVE' | 'WARNING' | 'NEGATIVE'; meetsGoal: boolean };
  impactDic: { surplus: number; isViable: boolean };
  impactEne: { freeMoney: number; meetsGoal: boolean };
}

export function getCurrentMonthKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
  }).format(new Date()); // YYYY-MM
}

export function getMonthKeyFromDate(offsetMonths = 0): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 15);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
  }).format(target);
}

export function getSpecialExpenseStartOffset(startMonth: string, activeMonthKey?: string): number {
  const baseKey = activeMonthKey || getCurrentMonthKey();
  if (!startMonth || startMonth === 'CURRENT' || startMonth === 'NOV_2026' || startMonth === baseKey) {
    return 0;
  }
  if (startMonth === 'NEXT' || startMonth === 'DIC_2026') {
    return 1;
  }
  if (startMonth === 'ENE_2027') {
    return baseKey === '2026-12' ? 1 : 2;
  }
  if (startMonth === 'FEB_2027') {
    return baseKey === '2026-12' ? 2 : 3;
  }
  const ymMatch = /^(\d{4})-(\d{2})$/.exec(startMonth);
  const baseMatch = /^(\d{4})-(\d{2})$/.exec(baseKey);
  if (ymMatch && baseMatch) {
    const diff = (parseInt(ymMatch[1], 10) - parseInt(baseMatch[1], 10)) * 12 +
      (parseInt(ymMatch[2], 10) - parseInt(baseMatch[2], 10));
    return Math.max(0, diff);
  }
  return 0;
}

export function getSpecialExpenseContribution(
  exp: SpecialExpenseDynamic,
  monthOffset: number,
  activeMonthKey?: string
): number {
  const startOffset = getSpecialExpenseStartOffset(exp.startMonth, activeMonthKey);
  const count = Math.max(1, exp.installments || 1);
  if (monthOffset >= startOffset && monthOffset < startOffset + count) {
    return count === 1 ? exp.totalAmount : exp.monthlyPayment;
  }
  return 0;
}

export function getMonthLabelFromDate(offsetMonths = 0): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 15);
  const formatted = new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    month: 'long',
    year: 'numeric',
  }).format(target);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatCop(amount: number): string {
  const rounded = Math.round(amount);
  return '$' + new Intl.NumberFormat('es-CO', {
    maximumFractionDigits: 0,
  }).format(rounded);
}

/**
 * Cálculo financiero de amortización de cuotas con tasa mes vencido (M.V.)
 */
export function calculateInstallmentPayment(totalAmount: number, installments: number, rateMvPercent: number): {
  monthlyPayment: number;
  totalInterest: number;
  totalWithInterest: number;
} {
  if (installments <= 1 || rateMvPercent <= 0) {
    const monthly = installments <= 1 ? totalAmount : Math.round(totalAmount / installments);
    return {
      monthlyPayment: monthly,
      totalInterest: 0,
      totalWithInterest: totalAmount,
    };
  }

  const i = rateMvPercent / 100;
  const factor = Math.pow(1 + i, installments);
  const monthly = Math.round((totalAmount * (i * factor)) / (factor - 1));
  const total = monthly * installments;
  const interest = Math.max(0, total - totalAmount);

  return {
    monthlyPayment: monthly,
    totalInterest: interest,
    totalWithInterest: total,
  };
}

/**
 * 1. Auditor del Mes Actual (Noviembre 2026)
 */
export function calculateCurrentMonth(state: FinancialState): MonthBalanceResult {
  const { incomes, fixedExpenses, nuStatements, specialExpenseNovMode, targetMonthlyBuffer, pocketExpenses, customSpecialExpenses = [] } = state;

  // Ingresos del mes: Salario + Ahorro + Extras + Bitácora recibida
  const receivedEntriesTotal = (state.incomeEntries || [])
    .filter((e) => e.status === 'RECEIVED')
    .reduce((sum, e) => sum + (e.amount || 0), 0);
  const totalIncome =
    incomes.salary + incomes.savingsNov + incomes.extras + (incomes.applePayIngresos || 0) + receivedEntriesTotal;

  // Gastos Fijos Activos (multiplica x2 si es quincenal), desglosando Débito vs Crédito
  const activeFixedList = fixedExpenses.filter((f) => f.isActive);
  const cashFixedExpenses = activeFixedList
    .filter((f) => f.paymentMethod === 'CASH')
    .reduce((acc, f) => acc + getMonthlyEquivalent(f.amount, f.frequency), 0);
  const creditFixedExpenses = activeFixedList
    .filter((f) => f.paymentMethod === 'CREDIT' || f.paymentMethod === 'NU')
    .reduce((acc, f) => acc + getMonthlyEquivalent(f.amount, f.frequency), 0);
  const activeFixedExpenses = cashFixedExpenses + creditFixedExpenses;

  // Cuotas y Deudas Estructurales (dinámicas o heredadas)
  const activeDebts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const cuotasAndDebtsTotal = activeDebts.reduce(
    (sum, d) => sum + getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency) + (d.extraPaymentThisMonth || 0),
    0
  );

  // Pago Tarjetas de Crédito: suma de pagos mínimos de tarjetas activas o extracto base
  const nuPayment =
    state.cards && state.cards.length > 0
      ? state.cards.reduce((sum, c) => sum + (c.minimumPayment || 0), 0)
      : nuStatements[0]?.minimumPayment || 0;

  const isEffectivelyBlank =
    Boolean(state.isBlankStart) ||
    (incomes.salary === 0 &&
      incomes.primaDic === 0 &&
      fixedExpenses.length === 0 &&
      nuStatements.length === 0 &&
      (state.cards || []).length === 0);

  const isDemo = Boolean(state.isDemoSeed);

  // Gasto Especial del mes actual: solo usa el demo de $350k si es la plantilla demo;
  // en datos reales o importados usa únicamente customSpecialExpenses.
  let specialExpensesTotal = isDemo && !isEffectivelyBlank && specialExpenseNovMode === 1 ? 350000 : 0;

  // Sumar cualquier gasto personalizado registrado para el mes actual
  customSpecialExpenses.forEach((exp) => {
    specialExpensesTotal += getSpecialExpenseContribution(exp, 0, state.activeMonthKey);
  });

  // Total Compromisos Obligatorios
  const totalCommitted = activeFixedExpenses + cuotasAndDebtsTotal + nuPayment + specialExpensesTotal;

  // Dinero Libre Resultante
  const netFreeMoney = totalIncome - totalCommitted;
  const marginVsBuffer = netFreeMoney - targetMonthlyBuffer;

  // Validación de los $800.000
  let status: 'POSITIVE' | 'WARNING' | 'NEGATIVE' = 'POSITIVE';
  let statusBadgeText = '';

  if (netFreeMoney >= targetMonthlyBuffer) {
    status = 'POSITIVE';
    statusBadgeText = `EN POSITIVO: Cumples tus ${formatCop(targetMonthlyBuffer)} libres y tienes +${formatCop(marginVsBuffer)} de margen`;
  } else if (netFreeMoney > 0) {
    status = 'WARNING';
    statusBadgeText = `ALERTA: Te quedan ${formatCop(netFreeMoney)} libres, estás -${formatCop(Math.abs(marginVsBuffer))} por debajo de tus ${formatCop(targetMonthlyBuffer)}`;
  } else {
    status = 'NEGATIVE';
    statusBadgeText = `EN NEGATIVO: Déficit de -${formatCop(Math.abs(netFreeMoney))}`;
  }

  // Gastos sueltos del bolsillo (excluye reembolsables): el tope real nunca supera el dinero libre del mes
  const realPocketCap = Math.min(targetMonthlyBuffer, Math.max(0, netFreeMoney));
  const pocketSpent = pocketExpenses
    .filter((p) => !p.isReimbursable)
    .reduce((acc, p) => acc + p.amount, 0);
  const pocketAvailable = Math.max(0, realPocketCap - pocketSpent);

  return {
    totalIncome,
    activeFixedExpenses,
    cashFixedExpenses,
    creditFixedExpenses,
    cuotasAndDebtsTotal,
    nuPayment,
    specialExpensesTotal,
    totalCommitted,
    netFreeMoney,
    targetBuffer: targetMonthlyBuffer,
    status,
    statusBadgeText,
    marginVsBuffer,
    pocketSpent,
    pocketAvailable,
  };
}

/**
 * 2. Radar de Viabilidad del Mes Siguiente (Diciembre 2026 con Prima)
 */
export function calculateNextMonthRadar(state: FinancialState): NextMonthRadarResult {
  const { incomes, fixedExpenses, nuStatements, specialExpenseNovMode, targetMonthlyBuffer, customSpecialExpenses = [] } = state;

  // Ingresos Diciembre Base: Salario + Prima Legal
  const baseIncome = incomes.salary + incomes.primaDic + (incomes.applePayIngresos || 0);
  const extraSavingsAdded = incomes.savingsDic || 0;
  const totalIncome = baseIncome + extraSavingsAdded;

  // Gastos Fijos Mes Siguiente (si provisionCreditFixedInFuture === false, excluye los marcados CREDIT para evitar doble cobro con el extracto)
  const activeFixedListNext = fixedExpenses.filter((f) => f.isActive);
  const cashFixedExpenses = activeFixedListNext
    .filter((f) => f.paymentMethod === 'CASH')
    .reduce((acc, f) => acc + getMonthlyEquivalent(f.amount, f.frequency), 0);
  const creditFixedExpenses = activeFixedListNext
    .filter((f) => f.paymentMethod === 'CREDIT' || f.paymentMethod === 'NU')
    .reduce((acc, f) => acc + getMonthlyEquivalent(f.amount, f.frequency), 0);
  const includeCreditInFuture = state.provisionCreditFixedInFuture !== false;
  const fixedExpensesDic = cashFixedExpenses + (includeCreditInFuture ? creditFixedExpenses : 0);

  // Cuotas y Deudas Estructurales Mes Siguiente (solo cuotas activas, sin abono extra único)
  const cuotasAndDebts = getConsolidatedDebts(state)
    .filter((d) => d.isActive)
    .reduce((sum, d) => sum + getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency), 0);

  const isEffectivelyBlank =
    Boolean(state.isBlankStart) ||
    (incomes.salary === 0 &&
      incomes.primaDic === 0 &&
      fixedExpenses.length === 0 &&
      nuStatements.length === 0 &&
      (state.cards || []).length === 0);

  const isDemo = Boolean(state.isDemoSeed);

  // Extracto tarjetas mes siguiente: usa las tarjetas configuradas (statements[1] o minimumPayment), sin valores fantasma
  const cuota350k = isDemo && !isEffectivelyBlank && specialExpenseNovMode === 3 ? 121500 : 0;
  let nuPaymentExpected = 0;
  if (!isEffectivelyBlank) {
    if (state.cards && state.cards.length > 0) {
      nuPaymentExpected =
        state.cards.reduce(
          (sum, c) => sum + (c.statements?.[1]?.minimumPayment ?? c.minimumPayment ?? 0),
          0
        ) + cuota350k;
    } else {
      nuPaymentExpected = (nuStatements[1]?.minimumPayment ?? 0) + cuota350k;
    }
  }

  let specialEvents = isDemo && !isEffectivelyBlank ? 1000000 + 298400 : 0;

  // Sumar cuotas o gastos custom del próximo mes
  customSpecialExpenses.forEach((exp) => {
    const amt = getSpecialExpenseContribution(exp, 1, state.activeMonthKey);
    if (amt > 0) {
      if (exp.installments === 1) {
        specialEvents += amt;
      } else {
        nuPaymentExpected += amt;
      }
    }
  });

  // Salida total dejando los $800.000 intactos
  const totalOutgoing = fixedExpensesDic + cuotasAndDebts + nuPaymentExpected + specialEvents + targetMonthlyBuffer;

  // Excedente para Abono Extraordinario al Celular
  const baseSurplusForCellExtra = baseIncome - totalOutgoing;
  const surplusForCellExtra = totalIncome - totalOutgoing;
  const isViable = surplusForCellExtra >= 0;

  let contrastStatus: 'AHEAD' | 'ON_TRACK' | 'BEHIND' = 'ON_TRACK';
  let contrastMessage = '';

  if (extraSavingsAdded > 0) {
    contrastStatus = 'AHEAD';
    contrastMessage = `Vas mejor de lo planeado: +${formatCop(extraSavingsAdded)} en ahorros extras para sumar al cierre de año.`;
  } else if (isViable) {
    contrastStatus = 'ON_TRACK';
    contrastMessage = 'Vas según lo proyectado con salario y prima legal.';
  } else {
    contrastStatus = 'BEHIND';
    contrastMessage = `Atención: Te faltan ${formatCop(Math.abs(surplusForCellExtra))} para cubrir todos los compromisos.`;
  }

  let verdictText = '';
  if (isViable) {
    verdictText = `VIABLE — Dejando tus ${formatCop(targetMonthlyBuffer)} libres, el próximo mes tendrás un excedente de +${formatCop(surplusForCellExtra)} para ahorrar o abonar a deudas${extraSavingsAdded > 0 ? ` (incluye +${formatCop(extraSavingsAdded)} de ahorro extra)` : ''}`;
  } else {
    verdictText = `EN RIESGO — Te faltarán -${formatCop(Math.abs(surplusForCellExtra))} para cubrir todos tus gastos y dejar tus ${formatCop(targetMonthlyBuffer)} libres`;
  }

  return {
    nextMonthName: isDemo ? 'Diciembre 2026' : getMonthLabelFromDate(1),
    totalIncome,
    fixedExpenses: fixedExpensesDic,
    cashFixedExpenses,
    creditFixedExpenses,
    cuotasAndDebts,
    nuPaymentExpected,
    specialEvents,
    targetBuffer: targetMonthlyBuffer,
    totalOutgoing,
    surplusForCellExtra,
    baseSurplusForCellExtra,
    extraSavingsAdded,
    contrastStatus,
    contrastMessage,
    isViable,
    verdictText,
  };
}

/**
 * 3. Tablero Multi-Mes y Simulador Dinámico de Liquidación de Deudas a $0
 */
export interface PayoffScheduleResult {
  rows: MonthPayoffRow[];
  cellMonthsToZero: number;
  minPayMonthsToZero: number;
  nuMonthsToZero: number;
  targetId: string;
  targetName: string;
  targetInitialBalance: number;
  targetRateMv: number;
  targetMonthsToZero: number;
  targetMinOnlyMonthsToZero: number;
  targetInterestSaved: number;
  targetPayoffMonthName: string;
  cardsPayoffMonthName: string;
}

export function generatePayoffSchedule(
  state: FinancialState,
  options?: { targetDebtId?: string }
): PayoffScheduleResult {
  const { incomes, fixedExpenses, debts, targetMonthlyBuffer } = state;
  const activeDebts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const cards = getConsolidatedCards(state);

  const debtBalances: Record<string, number> = {};
  const debtMinBalances: Record<string, number> = {};
  activeDebts.forEach((d) => {
    debtBalances[d.id] = Math.max(0, d.remainingBalance || 0);
    debtMinBalances[d.id] = Math.max(0, d.remainingBalance || 0);
  });

  const cardBalances: Record<string, number> = {};
  const cardMinBalances: Record<string, number> = {};
  cards.forEach((c) => {
    cardBalances[c.id] = Math.max(0, c.totalDebt || 0);
    cardMinBalances[c.id] = Math.max(0, c.totalDebt || 0);
  });

  const debtsWithBalance = activeDebts.filter((d) => (d.remainingBalance || 0) > 0);
  const cardsWithBalance = cards.filter((c) => (c.totalDebt || 0) > 0);

  const requestedTarget = options?.targetDebtId || 'AUTO_AVALANCHE';

  // Determinar qué deuda puntual se prioriza según la selección del usuario o estrategia
  type TargetItem = { kind: 'DEBT' | 'CARD'; id: string; name: string; initialBalance: number; rateMv: number; monthlyQuota: number };
  const allTargets: TargetItem[] = [
    ...debtsWithBalance.map((d) => ({
      kind: 'DEBT' as const,
      id: d.id,
      name: d.name,
      initialBalance: d.remainingBalance || 0,
      rateMv: d.interestRateMv ?? debts?.cellRateMv ?? 0,
      monthlyQuota: getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency),
    })),
    ...cardsWithBalance.map((c) => ({
      kind: 'CARD' as const,
      id: `card:${c.id}`,
      name: c.alias || c.bankName,
      initialBalance: c.totalDebt || 0,
      rateMv: 2.1,
      monthlyQuota: c.minimumPayment || 0,
    })),
  ];

  let selectedTarget: TargetItem | undefined = allTargets.find((t) => t.id === requestedTarget);
  if (!selectedTarget && allTargets.length > 0) {
    if (requestedTarget === 'AUTO_SNOWBALL') {
      selectedTarget = [...allTargets].sort((a, b) => a.initialBalance - b.initialBalance)[0];
    } else {
      // AUTO_AVALANCHE: prioriza mayor tasa M.V., luego mayor saldo
      selectedTarget = [...allTargets].sort((a, b) => b.rateMv - a.rateMv || b.initialBalance - a.initialBalance)[0];
    }
  }

  let minOnlyBalance = activeDebts.reduce((sum, d) => sum + (d.remainingBalance || 0), 0);

  const monthlyDebtQuota = activeDebts.reduce(
    (sum, d) => sum + getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency),
    0
  );
  const firstMonthExtra = activeDebts.reduce((sum, d) => sum + (d.extraPaymentThisMonth || 0), 0);
  const fixedAmt = fixedExpenses
    .filter((f) => f.isActive)
    .reduce((a, b) => a + getMonthlyEquivalent(b.amount, b.frequency), 0);

  const current = calculateCurrentMonth(state);
  const radar = calculateNextMonthRadar(state);
  const recurringMonthlySurplus = Math.max(0, radar.surplusForCellExtra);

  const totalOtherStart = activeDebts.reduce((sum, d) => sum + (d.remainingBalance || 0), 0);
  const weightedRateMv =
    totalOtherStart > 0
      ? activeDebts.reduce(
          (sum, d) => sum + (d.remainingBalance || 0) * ((d.interestRateMv ?? debts?.cellRateMv ?? 0) / 100),
          0
        ) / totalOtherStart
      : (debts?.cellRateMv || 0) / 100;

  const totalCardsStart = cards.reduce((sum, c) => sum + (c.totalDebt || 0), 0);

  let cellMonthsToZero = totalOtherStart <= 0 ? 0 : -1;
  let minPayMonthsToZero = minOnlyBalance <= 0 ? 0 : -1;
  let nuMonthsToZero = totalCardsStart <= 0 ? 0 : -1;
  let targetMonthsToZero = !selectedTarget || selectedTarget.initialBalance <= 0 ? 0 : -1;
  let targetMinOnlyMonthsToZero = !selectedTarget || selectedTarget.initialBalance <= 0 ? 0 : -1;
  let targetAccelInterest = 0;
  let targetMinInterest = 0;
  let targetPayoffMonthName = 'Liquidada';
  let cardsPayoffMonthName = totalCardsStart <= 0 ? 'Sin saldo' : '36+ meses';

  const rows: MonthPayoffRow[] = [];

  for (let i = 0; i < 36; i++) {
    const monthName = state.isDemoSeed
      ? ['Noviembre 2026', 'Diciembre 2026', 'Enero 2027', 'Febrero 2027', 'Marzo 2027'][i] || getMonthLabelFromDate(i)
      : getMonthLabelFromDate(i);

    const monthIncome =
      i === 0
        ? current.totalIncome
        : i === 1
        ? radar.totalIncome
        : incomes.salary + (incomes.applePayIngresos || 0);

    const monthSpecialEvents =
      i === 0
        ? current.specialExpensesTotal
        : i === 1
        ? radar.specialEvents
        : (state.customSpecialExpenses || []).reduce(
            (sum, exp) => sum + getSpecialExpenseContribution(exp, i, state.activeMonthKey),
            0
          );

    let extraPool =
      i === 0
        ? firstMonthExtra + Math.max(0, current.marginVsBuffer)
        : i === 1
        ? recurringMonthlySurplus
        : Math.max(0, recurringMonthlySurplus - monthSpecialEvents);

    // 1. Pagar cuotas obligatorias e intereses de deudas estructurales
    let totalDebtPaymentThisMonth = 0;
    let targetPaymentThisMonth = 0;

    for (const d of activeDebts) {
      const bal = debtBalances[d.id] || 0;
      if (bal <= 0) continue;
      const rate = (d.interestRateMv ?? debts?.cellRateMv ?? 0) / 100;
      const interest = bal * rate;
      const quota = getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency);
      const actualPay = Math.min(bal + interest, quota);
      debtBalances[d.id] = Math.max(0, bal + interest - actualPay);
      totalDebtPaymentThisMonth += actualPay;
      if (selectedTarget?.kind === 'DEBT' && selectedTarget.id === d.id) {
        targetAccelInterest += interest;
        targetPaymentThisMonth += actualPay;
      }
    }

    // 2. Pagar mínimos de tarjetas
    let totalCardPaymentThisMonth = 0;
    for (const c of cards) {
      const bal = cardBalances[c.id] || 0;
      if (bal <= 0) continue;
      const sched =
        i === 0
          ? current.nuPayment / Math.max(1, cards.length)
          : c.statements?.[i]?.minimumPayment ?? c.minimumPayment ?? 0;
      const actualPay = Math.min(bal, Math.max(sched, 1));
      cardBalances[c.id] = Math.max(0, bal - actualPay);
      totalCardPaymentThisMonth += actualPay;
      if (selectedTarget?.kind === 'CARD' && selectedTarget.id === `card:${c.id}`) {
        targetAccelInterest += bal * 0.021;
        targetPaymentThisMonth += actualPay;
      }
    }

    // 3. Aplicar abono extra primero a la deuda objetivo elegida, y el remanente en cascada
    const priorityOrder: TargetItem[] = selectedTarget
      ? [selectedTarget, ...allTargets.filter((t) => t.id !== selectedTarget?.id)]
      : allTargets;

    for (const t of priorityOrder) {
      if (extraPool <= 0) break;
      if (t.kind === 'DEBT') {
        const bal = debtBalances[t.id] || 0;
        if (bal <= 0) continue;
        const pay = Math.min(bal, extraPool);
        debtBalances[t.id] = Math.max(0, bal - pay);
        extraPool -= pay;
        totalDebtPaymentThisMonth += pay;
        if (selectedTarget?.id === t.id) {
          targetPaymentThisMonth += pay;
        }
      } else {
        const rawCardId = t.id.replace(/^card:/, '');
        const bal = cardBalances[rawCardId] || 0;
        if (bal <= 0) continue;
        const pay = Math.min(bal, extraPool);
        cardBalances[rawCardId] = Math.max(0, bal - pay);
        extraPool -= pay;
        totalCardPaymentThisMonth += pay;
        if (selectedTarget?.id === t.id) {
          targetPaymentThisMonth += pay;
        }
      }
    }

    // 4. Simular escenario solo-mínimos para comparar intereses ahorrados
    const minInterest = minOnlyBalance > 0 ? minOnlyBalance * weightedRateMv : 0;
    const minPrincipal = Math.max(0, monthlyDebtQuota - minInterest);
    minOnlyBalance = Math.max(0, minOnlyBalance - minPrincipal);

    if (selectedTarget) {
      if (selectedTarget.kind === 'DEBT') {
        const minBal = debtMinBalances[selectedTarget.id] || 0;
        if (minBal > 0) {
          const r = (selectedTarget.rateMv || 0) / 100;
          const intr = minBal * r;
          targetMinInterest += intr;
          const p = Math.min(minBal + intr, Math.max(selectedTarget.monthlyQuota, 1));
          debtMinBalances[selectedTarget.id] = Math.max(0, minBal + intr - p);
          if (debtMinBalances[selectedTarget.id] === 0 && targetMinOnlyMonthsToZero === -1) {
            targetMinOnlyMonthsToZero = i + 1;
          }
        }
      } else {
        const rawCardId = selectedTarget.id.replace(/^card:/, '');
        const minBal = cardMinBalances[rawCardId] || 0;
        if (minBal > 0) {
          const intr = minBal * 0.021;
          targetMinInterest += intr;
          const p = Math.min(minBal, Math.max(selectedTarget.monthlyQuota, 1));
          cardMinBalances[rawCardId] = Math.max(0, minBal - p);
          if (cardMinBalances[rawCardId] === 0 && targetMinOnlyMonthsToZero === -1) {
            targetMinOnlyMonthsToZero = i + 1;
          }
        }
      }
    }

    const otherDebtsBalance = Object.values(debtBalances).reduce((s, v) => s + v, 0);
    const cardBalance = Object.values(cardBalances).reduce((s, v) => s + v, 0);
    const targetEndingBal = selectedTarget
      ? selectedTarget.kind === 'DEBT'
        ? debtBalances[selectedTarget.id] || 0
        : cardBalances[selectedTarget.id.replace(/^card:/, '')] || 0
      : otherDebtsBalance;

    if (otherDebtsBalance === 0 && cellMonthsToZero === -1) {
      cellMonthsToZero = i + 1;
    }
    if (minOnlyBalance === 0 && minPayMonthsToZero === -1) {
      minPayMonthsToZero = i + 1;
    }
    if (cardBalance === 0 && nuMonthsToZero === -1) {
      nuMonthsToZero = i + 1;
      cardsPayoffMonthName = monthName;
    }
    if (targetEndingBal === 0 && targetMonthsToZero === -1) {
      targetMonthsToZero = i + 1;
      targetPayoffMonthName = monthName;
    }

    if (i < 5) {
      rows.push({
        monthName,
        income: monthIncome,
        fixedExpenses: fixedAmt,
        nuPayment: Math.round(totalCardPaymentThisMonth),
        cellPayment: Math.round(totalDebtPaymentThisMonth),
        uniPayment: 0,
        motoPayment: 0,
        specialEvents: Math.round(monthSpecialEvents),
        pocketBuffer: targetMonthlyBuffer,
        cellEndingBalance: Math.round(otherDebtsBalance),
        nuEndingBalance: Math.round(cardBalance),
        isCellPaidOff: otherDebtsBalance === 0,
        isNuPaidOff: cardBalance === 0,
        targetEndingBalance: Math.round(targetEndingBal),
        targetPayment: Math.round(targetPaymentThisMonth),
        isTargetPaidOff: targetEndingBal === 0,
      });
    }

    if (otherDebtsBalance === 0 && cardBalance === 0 && minOnlyBalance === 0 && i >= 4) break;
  }

  return {
    rows,
    cellMonthsToZero: cellMonthsToZero === -1 ? 36 : cellMonthsToZero,
    minPayMonthsToZero: minPayMonthsToZero === -1 ? 36 : minPayMonthsToZero,
    nuMonthsToZero: nuMonthsToZero === -1 ? 36 : nuMonthsToZero,
    targetId: selectedTarget?.id || 'AUTO_AVALANCHE',
    targetName: selectedTarget?.name || 'Deudas activas',
    targetInitialBalance: Math.round(selectedTarget?.initialBalance || totalOtherStart),
    targetRateMv: selectedTarget?.rateMv ?? 0,
    targetMonthsToZero: targetMonthsToZero === -1 ? 36 : targetMonthsToZero,
    targetMinOnlyMonthsToZero: targetMinOnlyMonthsToZero === -1 ? 36 : targetMinOnlyMonthsToZero,
    targetInterestSaved: Math.max(0, Math.round(targetMinInterest - targetAccelInterest)),
    targetPayoffMonthName,
    cardsPayoffMonthName,
  };
}

/**
 * 4. Simulador Personalizado de Gastos e Impacto en Liquidez
 */
export function simulateCustomExpense(
  state: FinancialState,
  params: {
    name: string;
    totalAmount: number;
    installments: number;
    interestRateMv: number;
    startMonth: string;
  }
): SimulationResult {
  const { monthlyPayment, totalInterest, totalWithInterest } = calculateInstallmentPayment(
    params.totalAmount,
    params.installments,
    params.interestRateMv
  );

  const current = calculateCurrentMonth(state);
  const radar = calculateNextMonthRadar(state);

  // Impacto en Noviembre
  let freeNov = current.netFreeMoney;
  if (params.startMonth === 'NOV_2026') {
    freeNov -= params.installments === 1 ? params.totalAmount : monthlyPayment;
  }

  let statusNov: 'POSITIVE' | 'WARNING' | 'NEGATIVE' = 'POSITIVE';
  if (freeNov >= state.targetMonthlyBuffer) {
    statusNov = 'POSITIVE';
  } else if (freeNov > 0) {
    statusNov = 'WARNING';
  } else {
    statusNov = 'NEGATIVE';
  }

  // Impacto en Diciembre (radar)
  let surplusDic = radar.surplusForCellExtra;
  if (params.startMonth === 'DIC_2026') {
    surplusDic -= params.installments === 1 ? params.totalAmount : monthlyPayment;
  } else if (params.startMonth === 'NOV_2026' && params.installments > 1) {
    surplusDic -= monthlyPayment;
  }

  // Impacto en Enero
  const salaryBase = state.incomes.salary;
  const fixedAmt = state.fixedExpenses.filter((f) => f.isActive).reduce((a, b) => a + b.amount, 0);
  const commitmentsEne = fixedAmt + state.debts.motoMonthly + state.debts.uniMonthly + state.debts.cellMandatoryMonthly + 323636 + 500000;
  let freeEne = salaryBase - commitmentsEne;
  if (params.installments > 2) {
    freeEne -= monthlyPayment;
  }

  return {
    monthlyPayment,
    totalInterest,
    totalWithInterest,
    impactNov: {
      freeMoney: freeNov,
      status: statusNov,
      meetsGoal: freeNov >= state.targetMonthlyBuffer,
    },
    impactDic: {
      surplus: surplusDic,
      isViable: surplusDic >= 0,
    },
    impactEne: {
      freeMoney: freeEne,
      meetsGoal: freeEne >= state.targetMonthlyBuffer,
    },
  };
}

/**
 * 5. Generador de Exportación para Gemini en Markdown
 */
export function generateGeminiExportMarkdown(state: FinancialState): string {
  const current = calculateCurrentMonth(state);
  const radar = calculateNextMonthRadar(state);
  const payoff = generatePayoffSchedule(state);

  const dateStr = new Date().toISOString().split('T')[0];

  return `### REPORTE FINANCIERO Y AUDITORÍA DE FLUJO DE CAJA — ${state.appTitle}
**Fecha de corte:** ${dateStr}
**Moneda:** COP (Pesos Colombianos)

---

#### 1. RESUMEN DEL MES ACTUAL (NOVIEMBRE 2026)
- **Ingresos Totales:** ${formatCop(current.totalIncome)} (Salario: ${formatCop(state.incomes.salary)} + Ahorro: ${formatCop(state.incomes.savingsNov)}${state.incomes.applePayIngresos ? ` + Apple Pay: ${formatCop(state.incomes.applePayIngresos)}` : ''})
- **Gastos Fijos Activos:** ${formatCop(current.activeFixedExpenses)} (${state.fixedExpenses.filter((f) => f.isActive).length} rubros)
- **Cuotas y Deudas Estructurales:** ${formatCop(current.cuotasAndDebtsTotal)}
  - Crédito Vehículo / Moto: ${formatCop(state.debts.motoMonthly)}
  - Universidad (Cuota ${state.debts.uniCurrentInstallment} de ${state.debts.uniTotalInstallments}): ${formatCop(state.debts.uniMonthly)}
  - Crédito Celular: ${formatCop(state.debts.cellMandatoryMonthly)} cuota obligatoria + ${formatCop(state.debts.cellExtraPaymentNov)} abono extraordinario = ${formatCop(state.debts.cellMandatoryMonthly + state.debts.cellExtraPaymentNov)}
- **Pago Mínimo Exigido Tarjeta Nu (Corte 15 Nov / Pago 4 Dic):** ${formatCop(current.nuPayment)}
- **Gasto Nuevo $350k en Noviembre:** ${state.specialExpenseNovMode === 1 ? 'De contado en Nov (' + formatCop(350000) + ')' : 'Diferido a 3 cuotas en Nu (entra al extracto de Enero)'}
- **Dinero Libre Resultante:** ${formatCop(current.netFreeMoney)}
- **Meta de Liquidez (Bolsillo Intocable):** ${formatCop(current.targetBuffer)}
- **Veredicto Estado del Mes:** **${current.statusBadgeText}**
- **Disponible en Bolsillo hoy:** ${formatCop(current.pocketAvailable)} de ${formatCop(current.targetBuffer)} (Gastado: ${formatCop(current.pocketSpent)})

---

#### 2. DESGLOSE DE DEUDAS Y OBLIGACIONES
- **Crédito Celular (Prioridad #1):**
  - Saldo Inicial: ${formatCop(state.debts.cellCurrentBalance)} | Tasa: ${state.debts.cellRateMv}% M.V.
  - Abono Noviembre: ${formatCop(state.debts.cellMandatoryMonthly + state.debts.cellExtraPaymentNov)}
  - Saldo Estimado Fin de Noviembre: ${formatCop(payoff.rows[0]?.cellEndingBalance || 2035263)}
- **Tarjeta Nu Colombia (Deuda Total ~$3.052.000):**
  - Extracto Diciembre 2026 (Nov): ${formatCop(state.nuStatements[0]?.minimumPayment || 995038)}
  - Extracto Enero 2027 (Dic): ${formatCop(radar.nuPaymentExpected)} (Base ${formatCop(state.nuStatements[1]?.minimumPayment || 682030)}${state.specialExpenseNovMode === 3 ? ' + cuota 1 de $121.500' : ''})
  - Extracto Febrero 2027: ${formatCop(state.nuStatements[2]?.minimumPayment || 323636)}
  - Extracto Marzo 2027: ${formatCop(state.nuStatements[3]?.minimumPayment || 302328)}

---

#### 3. RADAR DE VIABILIDAD DEL MES SIGUIENTE (DICIEMBRE 2026)
- **Ingresos Proyectados:** ${formatCop(radar.totalIncome)} (Salario ${formatCop(state.incomes.salary)} + Prima Legal ${formatCop(state.incomes.primaDic)})
- **Gastos Programados:**
  - Gastos Fijos: ${formatCop(radar.fixedExpenses)}
  - Cuotas Estructurales (Moto, Uni, Celular base): ${formatCop(radar.cuotasAndDebts)}
  - Tarjeta Nu (Extracto Enero): ${formatCop(radar.nuPaymentExpected)}
  - Eventos Especiales (Paseo Fin de Año $1.000.000 + Ropa Diciembre $298.400): ${formatCop(radar.specialEvents)}
  - Bolsillo Intocable Reservado: ${formatCop(radar.targetBuffer)}
- **Diagnóstico Automático:** **${radar.verdictText}**
- **Capacidad Extra para destruir Deuda Celular en Diciembre:** **+${formatCop(radar.surplusForCellExtra)}** (permite liquidar casi el 80% del saldo restante del celular en un solo mes).

---

#### 4. CRONOGRAMA DE EXTINCIÓN DE DEUDAS
- **Mes Proyectado Celular en $0:** Enero - Febrero 2027 (${payoff.cellMonthsToZero} meses)
- **Mes Proyectado Nu en $0:** Mayo 2027 (${payoff.nuMonthsToZero} meses)`;
}

/**
 * 6. Generador de Formato Notas de iPhone
 */
export function generateIPhoneNotesFormat(state: FinancialState): string {
  const { fixedExpenses, debts, nuStatements, specialExpenseNovMode } = state;
  const now = new Date();
  const monthName = now.toLocaleString('es-CO', { month: 'long', year: 'numeric' });

  let text = `PENDIENTES FINANCIEROS - ${monthName.toUpperCase()}\n\n`;
  text += `GASTOS FIJOS:\n`;

  fixedExpenses
    .filter((f) => f.isActive)
    .forEach((f) => {
      text += `- [${f.isPaid ? 'x' : ' '}] ${f.name}: ${formatCop(f.amount)} (${f.paymentMethod === 'CREDIT' || f.paymentMethod === 'NU' ? 'Crédito' : 'Débito'})\n`;
    });

  text += `\nCUOTAS Y DEUDAS:\n`;
  text += `- [ ] Crédito Vehículo / Moto: ${formatCop(debts.motoMonthly)}\n`;
  text += `- [ ] Universidad (Cuota ${debts.uniCurrentInstallment}/${debts.uniTotalInstallments}): ${formatCop(debts.uniMonthly)}\n`;
  text += `- [ ] Celular Obligatorio: ${formatCop(debts.cellMandatoryMonthly)}\n`;
  text += `- [ ] Celular Abono Extra: ${formatCop(debts.cellExtraPaymentNov)}\n`;
  text += `- [ ] Extracto Tarjeta Nu: ${formatCop(nuStatements[0]?.minimumPayment || 995038)}\n`;

  if (specialExpenseNovMode === 1) {
    text += `- [ ] Gasto Especial Noviembre: ${formatCop(350000)} (Contado)\n`;
  }

  text += `\nBOLSILLO PERSONAL:\n`;
  text += `- Meta Intocable: ${formatCop(state.targetMonthlyBuffer)}\n`;

  return text;
}
