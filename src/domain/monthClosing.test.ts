import { describe, it, expect } from 'vitest';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { applyInitialBankAccounts, migrateV3ToV4 } from './stateMigrator';
import { assertLiquidityInvariant, recordIncomeV4 } from './cajitasEngine';
import { closeMonthV4 } from './monthClosing';

describe('monthClosing service (3-step wizard)', () => {
  it('captures MonthlySnapshot, advances installments, resets monthly counters, and allocates surplus to Goal preserving invariant', () => {
    const base = migrateV3ToV4({
      ...INITIAL_FINANCIAL_STATE,
      isDemoSeed: false,
      activeMonthKey: '2026-12',
      currentMonthLabel: 'Diciembre 2026',
      cards: [
        {
          id: 'card-nu',
          bankId: 'nu',
          bankName: 'Nu Colombia',
          alias: 'Nu',
          last4: '1234',
          cutDay: 15,
          payDay: 4,
          minimumPayment: 300000,
          totalDebt: 900000,
          purchases: [
            {
              id: 'cp-1',
              merchant: 'MercadoLibre',
              monthlyAmount: 300000,
              totalInstallments: 3,
              currentInstallment: 1,
              interestRateMv: 0,
              remainingBalance: 900000,
            },
          ],
          statements: [
            { monthName: 'Dic 2026', cutDate: '15 Nov', payDate: '4 Dic', minimumPayment: 300000 },
            { monthName: 'Ene 2027', cutDate: '15 Dic', payDate: '4 Ene', minimumPayment: 300000 },
          ],
        },
      ],
      customDebts: [
        {
          id: 'd-uni',
          name: 'Universidad',
          monthlyQuota: 200000,
          remainingBalance: 1000000,
          extraPaymentThisMonth: 0,
          remainingInstallments: 5,
          isActive: true,
        },
      ],
    });

    let v4 = applyInitialBankAccounts(base, [
      { id: 'acc-1', bankId: 'nu', name: 'Cuenta Nu', type: 'SAVINGS', balance: 2500000 },
    ]);
    v4 = recordIncomeV4(v4, {
      amount: 1000000,
      description: 'Ingreso mes',
      date: '2026-12-22',
      status: 'RECEIVED',
      source: 'MANUAL',
    });

    const goalId = v4.cajitas?.find((c) => c.cajitaType === 'GOAL')?.id || 'caj-goal-emergency';
    const prevGoalBal = v4.cajitas?.find((c) => c.id === goalId)?.balance || 0;

    const { state: closed, snapshot } = closeMonthV4(v4, {
      surplusAction: 'TO_GOAL',
      targetGoalCajitaId: goalId,
      surplusAmountToAllocate: 500000,
    });

    expect(snapshot.monthKey).toBe('2026-12');
    expect(closed.activeMonthKey).toBe('2027-01');
    expect(closed.monthlySnapshots).toHaveLength(1);
    expect(closed.cards?.[0].purchases[0].currentInstallment).toBe(2);
    expect(closed.cards?.[0].purchases[0].remainingBalance).toBe(600000);
    expect(closed.customDebts?.[0].remainingInstallments).toBe(4);
    expect(closed.cajitas?.find((c) => c.id === goalId)?.balance).toBe(prevGoalBal + 500000);
    expect(assertLiquidityInvariant(closed).ok).toBe(true);
  });
});
