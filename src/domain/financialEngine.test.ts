import { describe, it, expect } from 'vitest';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import {
  calculateCurrentMonth,
  calculateNextMonthRadar,
  generatePayoffSchedule,
  generateIPhoneNotesFormat,
  calculateInstallmentPayment,
  simulateCustomExpense,
  getConsolidatedCards,
  getMonthKeyFromDate,
  getRemainingInstallmentsCount,
  formatCop,
} from './financialEngine';
import { generateGeminiExportMarkdown } from './aiReportExport';
import { projectFuture12Months } from './healthAndSimulators';

describe('Auditor y Motor Financiero', () => {
  it('Calcula el mes actual con el gasto diferido a 3 cuotas y valida estado positivo', () => {
    const result = calculateCurrentMonth(INITIAL_FINANCIAL_STATE);

    expect(result.totalIncome).toBe(4100000); // 3.500.000 + 600.000
    expect(result.activeFixedExpenses).toBe(1255000);
    expect(result.cuotasAndDebtsTotal).toBe(1200000); // Moto (300k) + Uni (200k) + Celular (200k + 500k extra)
    expect(result.nuPayment).toBe(550000);
    expect(result.specialExpensesTotal).toBe(0);
    expect(result.totalCommitted).toBe(3005000);
    expect(result.netFreeMoney).toBe(1095000);
    expect(result.status).toBe('POSITIVE');
    expect(result.marginVsBuffer).toBe(295000);
  });

  it('Detecta alerta cuando el gasto de $350k se paga de contado en el mes actual', () => {
    const stateContado = {
      ...INITIAL_FINANCIAL_STATE,
      specialExpenseNovMode: 1 as const,
    };

    const result = calculateCurrentMonth(stateContado);
    expect(result.specialExpensesTotal).toBe(350000);
    expect(result.totalCommitted).toBe(3355000);
    expect(result.netFreeMoney).toBe(745000);
    expect(result.status).toBe('WARNING');
    expect(result.marginVsBuffer).toBe(-55000);
  });

  it('Valida el Radar de Viabilidad del mes siguiente con Prima Legal', () => {
    const radar = calculateNextMonthRadar(INITIAL_FINANCIAL_STATE);

    expect(radar.totalIncome).toBe(5250000); // 3.500.000 + 1.750.000 prima
    expect(radar.fixedExpenses).toBe(1255000);
    expect(radar.cuotasAndDebts).toBe(700000); // Moto (300k) + Uni (200k) + Cel base (200k)
    expect(radar.specialEvents).toBe(1298400);
    expect(radar.targetBuffer).toBe(800000);
    expect(radar.isViable).toBe(true);
    expect(radar.surplusForCellExtra).toBeGreaterThan(600000);
  });

  it('Calcula y contrasta el impacto de registrar ahorros adicionales para el mes siguiente', () => {
    const stateConAhorroExtra = {
      ...INITIAL_FINANCIAL_STATE,
      incomes: {
        ...INITIAL_FINANCIAL_STATE.incomes,
        savingsDic: 300000,
      },
    };

    const radarBase = calculateNextMonthRadar(INITIAL_FINANCIAL_STATE);
    const radarConAhorro = calculateNextMonthRadar(stateConAhorroExtra);

    expect(radarConAhorro.extraSavingsAdded).toBe(300000);
    expect(radarConAhorro.surplusForCellExtra).toBe(radarBase.surplusForCellExtra + 300000);
    expect(radarConAhorro.contrastStatus).toBe('AHEAD');
    expect(radarConAhorro.contrastMessage).toContain('Vas mejor de lo planeado');
  });

  it('Genera el cronograma de liquidación y comprueba reducción de deudas', () => {
    const payoff = generatePayoffSchedule(INITIAL_FINANCIAL_STATE);
    expect(payoff.rows).toHaveLength(5);
    expect(payoff.rows[0].cellEndingBalance).toBeLessThan(INITIAL_FINANCIAL_STATE.debts.cellCurrentBalance);
  });

  it('Calcula cuotas amortizadas con tasa 0% y con interés mensual compuesto', () => {
    const zeroRate = calculateInstallmentPayment(300000, 3, 0);
    expect(zeroRate.monthlyPayment).toBe(100000);
    expect(zeroRate.totalInterest).toBe(0);
    expect(zeroRate.totalWithInterest).toBe(300000);

    const withRate = calculateInstallmentPayment(600000, 6, 2.1);
    expect(withRate.monthlyPayment).toBeGreaterThan(100000);
    expect(withRate.totalInterest).toBeGreaterThan(0);
    expect(withRate.totalWithInterest).toBe(withRate.monthlyPayment * 6);
  });

  it('Simula un gasto personalizado y audita su impacto en la meta de $800k', () => {
    const simulation = simulateCustomExpense(INITIAL_FINANCIAL_STATE, {
      name: 'Compra Simulación',
      totalAmount: 350000,
      installments: 3,
      interestRateMv: 0,
      startMonth: 'NOV_2026',
    });

    expect(simulation.monthlyPayment).toBe(116667);
    expect(simulation.totalInterest).toBe(0);
    expect(simulation.impactNov.meetsGoal).toBe(true);
    expect(simulation.impactDic.isViable).toBe(true);
  });

  it('Genera el exporte para Gemini y las Notas de iPhone con formato markdown limpio', () => {
    const geminiMd = generateGeminiExportMarkdown(INITIAL_FINANCIAL_STATE);
    expect(geminiMd).toContain('### REPORTE FINANCIERO INTEGRAL v4');
    expect(geminiMd).toContain('4.100.000');
    expect(geminiMd).toContain('2.000.000');

    const notesTxt = generateIPhoneNotesFormat(INITIAL_FINANCIAL_STATE);
    expect(notesTxt).toContain('PENDIENTES FINANCIEROS');
    expect(notesTxt).toContain('- [ ]');
  });

  it('Consolida pagos mínimos de múltiples bancos y migra JSON sin cards[]', () => {
    const legacyState = { ...INITIAL_FINANCIAL_STATE, cards: undefined };
    const migrated = getConsolidatedCards(legacyState);
    expect(migrated).toHaveLength(1);
    expect(migrated[0].minimumPayment).toBe(550000);

    const multiCardState = {
      ...INITIAL_FINANCIAL_STATE,
      cards: [
        ...(INITIAL_FINANCIAL_STATE.cards || []),
        {
          id: 'card-bc-2',
          bankId: 'bancolombia' as const,
          bankName: 'Bancolombia',
          alias: 'Visa Clásica',
          last4: '8821',
          cutDay: 20,
          payDay: 10,
          minimumPayment: 250000,
          totalDebt: 500000,
          purchases: [],
          statements: [],
        },
      ],
    };

    const res = calculateCurrentMonth(multiCardState);
    expect(res.nuPayment).toBe(800000); // 550.000 + 250.000
  });

  it('Mantiene todo en $0 al iniciar desde cero (isBlankStart: true)', () => {
    const blankState = {
      ...INITIAL_FINANCIAL_STATE,
      isBlankStart: true,
      targetMonthlyBuffer: 0,
      incomes: { salary: 0, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [],
      pocketExpenses: [],
      customSpecialExpenses: [],
      customDebts: [],
      cards: [],
      nuStatements: [],
      nuCreditPurchases: [],
    };
    const curr = calculateCurrentMonth(blankState);
    expect(curr.totalIncome).toBe(0);
    expect(curr.totalCommitted).toBe(0);
    expect(curr.netFreeMoney).toBe(0);

    const radar = calculateNextMonthRadar(blankState);
    expect(radar.totalIncome).toBe(0);
    expect(radar.nuPaymentExpected).toBe(0);
    expect(radar.specialEvents).toBe(0);
    expect(radar.surplusForCellExtra).toBe(0);
    expect(radar.isViable).toBe(true);
  });

  it('Limita el bolsillo disponible real al dinero libre del mes cuando no alcanza la meta', () => {
    const tightState = {
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      targetMonthlyBuffer: 800000,
      incomes: { salary: 1500000, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [
        { id: 'f1', name: 'Arriendo', amount: 1200000, isActive: true, isPaid: false, paymentMethod: 'CASH' as const },
      ],
      customDebts: [],
      cards: [],
      nuStatements: [],
      pocketExpenses: [],
    };
    const curr = calculateCurrentMonth(tightState);
    expect(curr.netFreeMoney).toBe(300000);
    expect(curr.pocketAvailable).toBe(300000);
  });

  it('Permite elegir una deuda puntual en generatePayoffSchedule y calcula su liquidación sin textos quemados', () => {
    const multiDebtState = {
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      targetMonthlyBuffer: 800000,
      incomes: { salary: 4000000, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [
        { id: 'f1', name: 'Casa', amount: 1000000, isActive: true, isPaid: false, paymentMethod: 'CASH' as const },
      ],
      customDebts: [
        {
          id: 'debt-a',
          name: 'Deuda A (Tasa alta)',
          remainingBalance: 1500000,
          monthlyQuota: 200000,
          interestRateMv: 2.0,
          extraPaymentThisMonth: 0,
          isActive: true,
        },
        {
          id: 'debt-b',
          name: 'Deuda B (Saldo menor)',
          remainingBalance: 900000,
          monthlyQuota: 150000,
          interestRateMv: 0.5,
          extraPaymentThisMonth: 0,
          isActive: true,
        },
      ],
      cards: [],
      nuStatements: [],
      pocketExpenses: [],
    };

    const avalanche = generatePayoffSchedule(multiDebtState, { targetDebtId: 'AUTO_AVALANCHE' });
    expect(avalanche.targetId).toBe('debt-a');
    expect(avalanche.targetName).toBe('Deuda A (Tasa alta)');

    const snowball = generatePayoffSchedule(multiDebtState, { targetDebtId: 'AUTO_SNOWBALL' });
    expect(snowball.targetId).toBe('debt-b');
    expect(snowball.targetName).toBe('Deuda B (Saldo menor)');

    const specific = generatePayoffSchedule(multiDebtState, { targetDebtId: 'debt-b' });
    expect(specific.targetId).toBe('debt-b');
    expect(specific.targetMonthsToZero).toBeLessThanOrEqual(2);
    expect(specific.rows[0].targetEndingBalance).toBe(0);
  });

  it('Asigna un evento programado a 2 meses exactamente al mes 2 sin afectar Hoy ni Próximo mes', () => {
    const inTwoMonthsKey = getMonthKeyFromDate(2);
    const stateWithFutureEvent = {
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      activeMonthKey: getMonthKeyFromDate(0),
      targetMonthlyBuffer: 800000,
      incomes: { salary: 4000000, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [
        { id: 'f1', name: 'Casa', amount: 1000000, isActive: true, isPaid: false, paymentMethod: 'CASH' as const },
      ],
      customDebts: [],
      cards: [],
      nuStatements: [],
      pocketExpenses: [],
      customSpecialExpenses: [
        {
          id: 'ev-fut',
          name: 'Paseo en 2 meses',
          totalAmount: 1000000,
          installments: 1,
          monthlyPayment: 1000000,
          interestRateMv: 0,
          startMonth: inTwoMonthsKey,
          totalWithInterest: 1000000,
          remainingInstallments: 1,
          createdAt: '2026-12-22',
        },
      ],
    };

    const curr = calculateCurrentMonth(stateWithFutureEvent);
    const next = calculateNextMonthRadar(stateWithFutureEvent);
    const sched = generatePayoffSchedule(stateWithFutureEvent);

    expect(curr.specialExpensesTotal).toBe(0);
    expect(next.specialEvents).toBe(0);
    expect(sched.rows[2].specialEvents).toBe(1000000);
  });

  it('Calcula cuotas restantes sin error +1, formatea negativos como -$X y simula pago mínimo realista', () => {
    // 1 de 4 ya facturada => restan 3 cuotas (no 4)
    expect(getRemainingInstallmentsCount({ totalInstallments: 4, currentInstallment: 1, remainingBalance: 515850 })).toBe(3);
    // 1 de 24 => restan 23 cuotas
    expect(getRemainingInstallmentsCount({ totalInstallments: 24, currentInstallment: 1, remainingBalance: 1000000 })).toBe(23);
    // 5 de 24 => restan 19 cuotas
    expect(getRemainingInstallmentsCount({ totalInstallments: 24, currentInstallment: 5, remainingBalance: 800000 })).toBe(19);
    // 2 de 3 => resta 1 cuota
    expect(getRemainingInstallmentsCount({ totalInstallments: 3, currentInstallment: 2, remainingBalance: 21308 })).toBe(1);
    // Compra a 1 cuota con saldo pendiente => 1 cuota en próximo corte
    expect(getRemainingInstallmentsCount({ totalInstallments: 1, currentInstallment: 1, remainingBalance: 834679 })).toBe(1);

    // Formato negativo estándar -$4.084.000
    expect(formatCop(-4084000)).toBe('-$4.084.000');

    const debtState = {
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      incomes: { salary: 4000000, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [],
      customDebts: [
        { id: 'c-cel', name: 'Celular', monthlyQuota: 224000, remainingBalance: 2221000, interestRateMv: 1.75, extraPaymentThisMonth: 0, isActive: true },
      ],
      cards: [],
      nuStatements: [],
      pocketExpenses: [],
    };
    const sched = generatePayoffSchedule(debtState);
    // Pagando solo $224k/mes con 1.75% MV sobre $2.221.000 toma ~11 meses, jamás 5
    expect(sched.minPayMonthsToZero).toBeGreaterThanOrEqual(10);
  });

  it('Alinea GeminiExportModal con Futuro (12m), sin doble conteo de deudas y con fecha exacta de horizonte en tarjetas', () => {
    const stateAligned = {
      ...INITIAL_FINANCIAL_STATE,
      schemaVersion: 4 as const,
      isDemoSeed: false,
      activeMonthKey: '2026-12',
      currentMonthLabel: 'Diciembre de 2026',
      targetMonthlyBuffer: 800000,
      incomes: { salary: 3956000, savingsNov: 0, primaDic: 0, extras: 0, savingsDic: 200000 },
      fixedExpenses: [
        { id: 'f-cash', name: 'Casa', amount: 800000, isActive: true, isPaid: false, paymentMethod: 'CASH' as const, category: 'vivienda' as const },
        { id: 'f-cred', name: 'Fijos Nu', amount: 547218, isActive: true, isPaid: false, paymentMethod: 'CREDIT' as const, category: 'servicios' as const },
      ],
      customDebts: [
        { id: 'd-cel', name: 'Celular', monthlyQuota: 224000, remainingBalance: 2221000, interestRateMv: 1.75, extraPaymentThisMonth: 200000, isActive: true },
        { id: 'd-uni', name: 'Universidad', monthlyQuota: 200000, remainingBalance: 800000, remainingInstallments: 4, extraPaymentThisMonth: 0, isActive: true },
        { id: 'd-moto', name: 'Moto', monthlyQuota: 316732, remainingBalance: 0, extraPaymentThisMonth: 0, isActive: true },
      ],
      cards: [
        {
          id: 'c-nu',
          bankId: 'nu' as const,
          bankName: 'Nu',
          alias: 'Nu',
          last4: '4092',
          cutDay: 15,
          payDay: 4,
          minimumPayment: 2545321,
          totalDebt: 5197000,
          purchases: [
            { id: 'p-1', merchant: 'Vue', monthlyAmount: 50000, totalInstallments: 24, currentInstallment: 1, interestRateMv: 2.1, remainingBalance: 1150000 },
          ],
          statements: [
            { monthName: 'Actual', cutDate: '15 Dic', payDate: '4 Ene', minimumPayment: 2545321 },
            { monthName: 'Siguiente', cutDate: '15 Ene', payDate: '4 Feb', minimumPayment: 1301798 },
          ],
        },
      ],
      pocketExpenses: [],
      customSpecialExpenses: [],
      nuStatements: [],
    };

    const md = generateGeminiExportMarkdown(stateAligned);
    const futureNext = projectFuture12Months(stateAligned)[0];

    // Cuotas obligatorias = 224.000 + 200.000 + 316.732 = $740.732 (nunca $940.732)
    expect(md).toContain('$740.732');
    expect(md).not.toContain('$940.732');
    // Horizonte tarjetas: 23 meses desde Diciembre 2026 => Noviembre de 2028
    expect(md).toContain('Tarjetas en 23 meses (Noviembre de 2028)');
    // Radar Próximo Mes usa exactamente el salario neto ($3.956.000, sin sumar savingsDic $200k) e idéntico saldo a Futuro 12m
    expect(futureNext.projectedIncome).toBe(3956000);
    expect(md).toContain(formatCop(futureNext.projectedIncome));
    expect(md).toContain(formatCop(futureNext.fixedAndSinkingAndPocket));
    expect(md).toContain(formatCop(Math.abs(futureNext.netBalance)));
  });
});
