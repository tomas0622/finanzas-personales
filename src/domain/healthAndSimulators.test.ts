import { describe, it, expect } from 'vitest';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { applyInitialBankAccounts, migrateV3ToV4 } from './stateMigrator';
import {
  computeFinancialHealthV4,
  projectFuture12Months,
  simulateDebtAccelerationV4,
  simulatePurchaseViabilityV4,
} from './healthAndSimulators';

describe('healthAndSimulators v4', () => {
  it('computes DTI excluding 1x purchases, Emergency Fund excluding card reserves, and asset ownership net worth', () => {
    const base = migrateV3ToV4({
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      incomes: { salary: 4000000, savingsNov: 0, primaDic: 0, extras: 0, savingsDic: 1200000 },
      fixedExpenses: [
        { id: 'fx-1', name: 'Casa', amount: 800000, isActive: true, isPaid: false, paymentMethod: 'CASH', category: 'vivienda' },
      ],
      customDebts: [
        { id: 'd-1', name: 'Celular', monthlyQuota: 224000, remainingBalance: 2000000, interestRateMv: 1.75, extraPaymentThisMonth: 0, isActive: true },
      ],
      cards: [
        {
          id: 'c-1',
          bankId: 'nu',
          bankName: 'Nu',
          alias: 'Nu',
          last4: '1111',
          cutDay: 15,
          payDay: 4,
          minimumPayment: 500000,
          totalDebt: 500000,
          purchases: [
            { id: 'p-1', merchant: 'Rappi 1x', monthlyAmount: 100000, totalInstallments: 1, currentInstallment: 1, interestRateMv: 0, remainingBalance: 100000 },
            { id: 'p-2', merchant: 'Amazon', monthlyAmount: 200000, totalInstallments: 6, currentInstallment: 2, interestRateMv: 2.1, remainingBalance: 800000 },
            { id: 'p-3', merchant: 'Merpago', monthlyAmount: 21308, totalInstallments: 3, currentInstallment: 2, interestRateMv: 0, remainingBalance: 21308 },
          ],
          statements: [],
        },
      ],
      assets: [{ id: 'a-1', name: 'Moto', estimatedValue: 10000000, ownershipPercent: 56 }],
    });

    const v4 = applyInitialBankAccounts(base, [
      { id: 'acc-1', bankId: 'nu', name: 'Cuenta Nu', type: 'SAVINGS', balance: 3000000 },
    ]);
    // Put 500k in card reserve -> must NOT count in Emergency Fund
    v4.cajitas = (v4.cajitas || []).map((c) =>
      c.cajitaType === 'CREDIT_CARD_RESERVE' ? { ...c, balance: 500000 } : c
    );

    const health = computeFinancialHealthV4(v4);
    // DTI only uses Celular (224k) + Amazon (200k) + Merpago (21,308) = 445,308 / 4,000,000 = 11%
    expect(health.dtiPct).toBe(11);
    // Essential monthly cost = 800k (Casa) + 224k (Cuota obligatoria Celular) = 1,024k; Emergency Fund = 1,200k -> 1.2 months
    expect(health.essentialMonthlyCost).toBe(1024000);
    expect(health.emergencyFundBalance).toBe(1200000);
    expect(health.emergencyMonthsCovered).toBe(1.2);
    expect(health.monthlyInterestCost).toBeGreaterThan(0);
    expect(health.annualInterestCost).toBe(health.monthlyInterestCost * 12);
    expect(health.netWorth).toBe(3000000 + 5600000 - 2500000);
    // Merpago 2 de 3 => 1 cuota restante (sin bug +1)
    expect(health.alerts.some((a) => a.title.includes('1 cuota restante'))).toBe(true);
    const future = projectFuture12Months(v4);
    expect(future).toHaveLength(12);

    // Debt shut-off test: debt with balance $400k and quota $224k liquidates in 2 months and stops in month 3
    const withShortDebt = migrateV3ToV4({
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      activeMonthKey: '2026-12',
      incomes: { salary: 4000000, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [],
      customDebts: [
        { id: 'd-short', name: 'Corto', monthlyQuota: 200000, remainingBalance: 400000, interestRateMv: 0, extraPaymentThisMonth: 0, isActive: true },
      ],
      cards: [],
    });
    const shutOffRows = projectFuture12Months(withShortDebt);
    expect(shutOffRows[0].debtQuotasTotal).toBe(200000);
    expect(shutOffRows[1].debtQuotasTotal).toBe(200000);
    expect(shutOffRows[2].debtQuotasTotal).toBe(0);
    expect(shutOffRows[2].freedNotes.some((n) => n.includes('Corto finalizada'))).toBe(true);
  });

  it('simulates purchase viability and debt acceleration (Avalanche saves interest)', () => {
    const base = migrateV3ToV4({
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      targetMonthlyBuffer: 800000,
      incomes: { salary: 4000000, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [
        { id: 'fx-1', name: 'Casa', amount: 1000000, isActive: true, isPaid: false, paymentMethod: 'CASH', category: 'vivienda' },
      ],
      customDebts: [
        { id: 'd-1', name: 'Celular', monthlyQuota: 224000, remainingBalance: 2000000, interestRateMv: 1.75, extraPaymentThisMonth: 0, isActive: true },
      ],
      cards: [],
    });

    const via = simulatePurchaseViabilityV4(base, {
      name: 'Casco',
      amount: 600000,
      installments: 3,
      rateMv: 2.1,
      startOffsetMonths: 0,
      paymentType: 'CARD',
    });
    expect(via.verdict).toBe('VIABLE');
    expect(via.monthsComparison).toHaveLength(6);

    // Simulación que sí descuenta cuotas y detecta déficit sobre 12m
    const tight = simulatePurchaseViabilityV4(base, {
      name: 'Compra grande',
      amount: 9000000,
      installments: 3,
      rateMv: 2.1,
      startOffsetMonths: 0,
      paymentType: 'CARD',
    });
    expect(tight.verdict).toBe('NOT_VIABLE');
    expect(tight.tightestMonthDelta).toBeLessThan(0);

    const accel = simulateDebtAccelerationV4(base, {
      strategy: 'AVALANCHE',
      extraMonthly: 500000,
    });
    expect(accel.monthsSaved).toBeGreaterThan(0);
    expect(accel.interestSavedCop).toBeGreaterThan(0);
  });
});
