import { describe, it, expect } from 'vitest';
import {
  applyExpenseWithMerchantRules,
  calculateUnusedFixedSurplus,
  matchMerchantRule,
  DEFAULT_IGNORED_KEYWORDS,
} from './merchantRules';
import { FixedExpense, MerchantRule } from '@/types/finance';

const baseFixed: FixedExpense[] = [
  {
    id: 'fx-1',
    name: 'Casa',
    amount: 800000,
    isActive: true,
    isPaid: false,
    paymentMethod: 'CASH',
  },
  {
    id: 'fx-2',
    name: 'Gasolina XTZ 150',
    amount: 150000,
    isActive: true,
    isPaid: false,
    paymentMethod: 'CREDIT',
  },
];

const rules: MerchantRule[] = [
  { id: 'r-1', keyword: 'texaco', targetType: 'FIXED', fixedExpenseId: 'fx-2' },
  { id: 'r-2', keyword: 'zeuss', targetType: 'FIXED', fixedExpenseId: 'fx-2' },
];

describe('merchantRules domain helper', () => {
  it('accumulates under-budget rule spend without touching pocketExpenses', () => {
    const res1 = applyExpenseWithMerchantRules({
      fixedExpenses: baseFixed,
      pocketExpenses: [],
      merchantRules: rules,
      description: 'Texaco Estacion N',
      amount: 60000,
      date: '2026-12-22',
      source: 'APPLE_PAY',
    });

    expect(res1.classifiedAs).toBe('FIXED');
    expect(res1.excessToPocket).toBe(0);
    expect(res1.pocketExpenses).toHaveLength(0);
    const gas1 = res1.fixedExpenses.find((f) => f.id === 'fx-2');
    expect(gas1?.spentAmount).toBe(60000);
    expect(gas1?.isPaid).toBe(false);

    const res2 = applyExpenseWithMerchantRules({
      fixedExpenses: res1.fixedExpenses,
      pocketExpenses: res1.pocketExpenses,
      merchantRules: rules,
      description: 'Zeuss do@A Maria',
      amount: 50000,
      date: '2026-12-23',
      source: 'APPLE_PAY',
    });

    expect(res2.excessToPocket).toBe(0);
    expect(res2.pocketExpenses).toHaveLength(0);
    expect(res2.fixedExpenses.find((f) => f.id === 'fx-2')?.spentAmount).toBe(110000);
  });

  it('routes only the overflow above fixed budget to pocketExpenses', () => {
    const step1 = applyExpenseWithMerchantRules({
      fixedExpenses: baseFixed,
      pocketExpenses: [],
      merchantRules: rules,
      description: 'Texaco',
      amount: 110000,
      date: '2026-12-22',
      source: 'APPLE_PAY',
    });

    const step2 = applyExpenseWithMerchantRules({
      fixedExpenses: step1.fixedExpenses,
      pocketExpenses: step1.pocketExpenses,
      merchantRules: rules,
      description: 'Zeuss',
      amount: 70000,
      date: '2026-12-24',
      source: 'APPLE_PAY',
    });

    expect(step2.classifiedAs).toBe('FIXED');
    expect(step2.excessToPocket).toBe(30000);
    expect(step2.pocketExpenses).toHaveLength(1);
    expect(step2.pocketExpenses[0].amount).toBe(30000);
    expect(step2.pocketExpenses[0].description).toContain('Exceso Gasolina XTZ 150');
    const gas = step2.fixedExpenses.find((f) => f.id === 'fx-2');
    expect(gas?.spentAmount).toBe(180000);
    expect(gas?.isPaid).toBe(true);

    const step3 = applyExpenseWithMerchantRules({
      fixedExpenses: step2.fixedExpenses,
      pocketExpenses: step2.pocketExpenses,
      merchantRules: rules,
      description: 'Texaco extra',
      amount: 20000,
      date: '2026-12-25',
      source: 'APPLE_PAY',
    });
    expect(step3.excessToPocket).toBe(20000);
    expect(step3.pocketExpenses).toHaveLength(2);
    expect(step3.pocketExpenses[0].amount).toBe(20000);
  });

  it('calculates unused surplus only for active fixed expenses with partial rule spending', () => {
    const fixedWithPartial: FixedExpense[] = [
      { ...baseFixed[0], spentAmount: 0 },
      { ...baseFixed[1], spentAmount: 110000 },
      {
        id: 'fx-3',
        name: 'Gimnasio',
        amount: 120000,
        spentAmount: 50000,
        isActive: false,
        isPaid: false,
        paymentMethod: 'CASH',
      },
    ];

    expect(calculateUnusedFixedSurplus(fixedWithPartial)).toBe(40000);
  });

  it('filters merchant rules by optional minAmount and maxAmount ranges', () => {
    const rangedRules: MerchantRule[] = [
      { id: 'r-park', keyword: 'parqueadero', targetType: 'FIXED', fixedExpenseId: 'fx-1', minAmount: 9000, maxAmount: 13000 },
    ];

    expect(matchMerchantRule('Parqueadero Centro', 11000, rangedRules)?.id).toBe('r-park');
    expect(matchMerchantRule('Parqueadero Centro', 5000, rangedRules)).toBeUndefined();
    expect(matchMerchantRule('Parqueadero Centro', 20000, rangedRules)).toBeUndefined();
    expect(DEFAULT_IGNORED_KEYWORDS).toContain('reversion');
  });
});
