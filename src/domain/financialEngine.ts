import { FinancialState, CreditCardAccount, CustomDebtItem } from '@/types/finance';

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

  // Ingresos Noviembre: Salario + Ahorro + Extras + Apple Pay
  const totalIncome = incomes.salary + incomes.savingsNov + incomes.extras + (incomes.applePayIngresos || 0);

  // Gastos Fijos Activos (multiplica x2 si es quincenal)
  const activeFixedExpenses = fixedExpenses
    .filter((f) => f.isActive)
    .reduce((acc, f) => acc + getMonthlyEquivalent(f.amount, f.frequency), 0);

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
    if (exp.startMonth === 'NOV_2026' || exp.startMonth === 'CURRENT' || (state.activeMonthKey && exp.startMonth === state.activeMonthKey)) {
      if (exp.installments === 1) {
        specialExpensesTotal += exp.totalAmount;
      } else {
        specialExpensesTotal += exp.monthlyPayment;
      }
    }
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

  // Gastos sueltos del bolsillo de $800k
  const pocketSpent = pocketExpenses.reduce((acc, p) => acc + p.amount, 0);
  const pocketAvailable = Math.max(0, targetMonthlyBuffer - pocketSpent);

  return {
    totalIncome,
    activeFixedExpenses,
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

  // Gastos Fijos Mes Siguiente (multiplica x2 si es quincenal)
  const fixedExpensesDic = fixedExpenses
    .filter((f) => f.isActive)
    .reduce((acc, f) => acc + getMonthlyEquivalent(f.amount, f.frequency), 0);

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
    if (exp.startMonth === 'DIC_2026' || exp.startMonth === 'NEXT' || exp.startMonth === 'ENE_2027') {
      if (exp.installments === 1) {
        specialEvents += exp.totalAmount;
      } else {
        nuPaymentExpected += exp.monthlyPayment;
      }
    } else if ((exp.startMonth === 'NOV_2026' || exp.startMonth === 'CURRENT') && exp.installments > 1) {
      nuPaymentExpected += exp.monthlyPayment;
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
 * 3. Tablero Multi-Mes y Simulador de Liquidación de Deudas a $0
 */
export function generatePayoffSchedule(state: FinancialState): {
  rows: MonthPayoffRow[];
  cellMonthsToZero: number;
  nuMonthsToZero: number;
} {
  const { incomes, fixedExpenses, debts, targetMonthlyBuffer, specialExpenseNovMode } = state;

  const rows: MonthPayoffRow[] = [];
  let cellBalance = debts.cellCurrentBalance;
  let nuBalance = 3052000; // Deuda total Nu

  const cuota350k = specialExpenseNovMode === 3 ? 121500 : 0;

  const monthsData = [
    {
      name: 'Noviembre 2026',
      income: incomes.salary + incomes.savingsNov + (incomes.applePayIngresos || 0),
      nuPayment: 995038,
      cellExtra: debts.cellExtraPaymentNov, // $800.000
      specialEvents: specialExpenseNovMode === 1 ? 350000 : 0,
      uniQuota: 4,
    },
    {
      name: 'Diciembre 2026',
      income: incomes.salary + incomes.primaDic,
      nuPayment: 682030 + cuota350k,
      cellExtra: 1283338, // Excedente de la prima
      specialEvents: 1298400, // Paseo + Ropa
      uniQuota: 5,
    },
    {
      name: 'Enero 2027',
      income: incomes.salary,
      nuPayment: 323636 + cuota350k,
      cellExtra: 500000, // Abono acelerado
      specialEvents: 500000, // Evento especial programado
      uniQuota: 6,
    },
    {
      name: 'Febrero 2027',
      income: incomes.salary,
      nuPayment: 302328 + cuota350k,
      cellExtra: 800000,
      specialEvents: 0,
      uniQuota: 7,
    },
    {
      name: 'Marzo 2027',
      income: incomes.salary,
      nuPayment: 207796,
      cellExtra: 0,
      specialEvents: 0,
      uniQuota: 8,
    },
  ];

  let cellMonthsToZero = 0;
  let nuMonthsToZero = 0;

  const fixedAmt = fixedExpenses.filter((f) => f.isActive).reduce((a, b) => a + b.amount, 0);

  for (let i = 0; i < monthsData.length; i++) {
    const m = monthsData[i];

    // Interés mensual celular (1.75% MV)
    const cellInterest = cellBalance > 0 ? cellBalance * (debts.cellRateMv / 100) : 0;
    const totalCellPayment = debts.cellMandatoryMonthly + m.cellExtra;
    const principalToCell = Math.max(0, totalCellPayment - cellInterest);
    cellBalance = Math.max(0, cellBalance - principalToCell);

    // Descenso de Nu
    nuBalance = Math.max(0, nuBalance - m.nuPayment);

    if (cellBalance === 0 && cellMonthsToZero === 0) {
      cellMonthsToZero = i + 1;
    }
    if (nuBalance === 0 && nuMonthsToZero === 0) {
      nuMonthsToZero = i + 1;
    }

    rows.push({
      monthName: m.name,
      income: m.income,
      fixedExpenses: fixedAmt,
      nuPayment: m.nuPayment,
      cellPayment: totalCellPayment,
      uniPayment: m.uniQuota <= 9 ? debts.uniMonthly : 0,
      motoPayment: debts.motoMonthly,
      specialEvents: m.specialEvents,
      pocketBuffer: targetMonthlyBuffer,
      cellEndingBalance: Math.round(cellBalance),
      nuEndingBalance: Math.round(nuBalance),
      isCellPaidOff: cellBalance === 0,
      isNuPaidOff: nuBalance === 0,
    });
  }

  return {
    rows,
    cellMonthsToZero: cellMonthsToZero || 3, // Liquidado entre Enero y Febrero 2027
    nuMonthsToZero: nuMonthsToZero || 6, // Liquidado antes de Mayo 2027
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
