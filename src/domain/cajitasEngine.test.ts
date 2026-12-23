import { describe, it, expect } from 'vitest';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { migrateV3ToV4, applyInitialBankAccounts } from './stateMigrator';
import {
  assertLiquidityInvariant,
  computeMonthFundingPlan,
  computeNetWorthV4,
  convertCredit1xToInstallmentsV4,
  coverUncoveredCreditTxV4,
  payCreditCardFromReserveV4,
  recordDebtPaymentV4,
  recordExpenseCashV4,
  recordExpenseCredit1xV4,
  recordIncomeV4,
} from './cajitasEngine';
import { ingestExpenseFromShortcut, ingestIncomeFromShortcut } from './shortcutAdapter';

function createCleanV4State() {
  const base = migrateV3ToV4({
    ...INITIAL_FINANCIAL_STATE,
    isDemoSeed: false,
    fixedExpenses: [
      {
        id: 'fx-1',
        name: 'Casa',
        amount: 800000,
        isActive: true,
        isPaid: false,
        paymentMethod: 'CASH',
        category: 'vivienda',
      },
      {
        id: 'fx-2',
        name: 'Gasolina XTZ 150',
        amount: 150000,
        isActive: true,
        isPaid: false,
        paymentMethod: 'CREDIT',
        category: 'transporte',
      },
    ],
    merchantRules: [
      { id: 'r-gas', keyword: 'texaco', targetType: 'FIXED', fixedExpenseId: 'fx-2' },
    ],
    cards: [
      {
        id: 'card-nu',
        bankId: 'nu',
        bankName: 'Nu Colombia',
        alias: 'Nu',
        last4: '1234',
        cutDay: 15,
        payDay: 4,
        minimumPayment: 500000,
        totalDebt: 500000,
        purchases: [],
        statements: [
          { monthName: 'Actual', cutDate: '15', payDate: '4', minimumPayment: 500000 },
          { monthName: 'Siguiente', cutDate: '15', payDate: '4', minimumPayment: 0, isEstimated: true },
        ],
      },
    ],
    assets: [{ id: 'ast-1', name: 'Moto XTZ', estimatedValue: 10000000, ownershipPercent: 56 }],
  });

  return applyInitialBankAccounts(base, [
    { id: 'acc-nu', bankId: 'nu', name: 'Cuenta Nu', type: 'SAVINGS', balance: 4000000, annualYieldEa: 9.25 },
  ]);
}

describe('cajitasEngine & v4 invariants', () => {
  it('preserves Σ accounts === unassigned + Σ cajitas across cash overdraft, income pending/received, and card payment', () => {
    let s = createCleanV4State();
    expect(assertLiquidityInvariant(s).ok).toBe(true);

    // Pending income must NOT inflate accounts or unassigned
    s = recordIncomeV4(s, {
      amount: 300000,
      description: 'Reembolso pendiente',
      date: '2026-12-22',
      status: 'PENDING',
      source: 'MANUAL',
    });
    expect(assertLiquidityInvariant(s).ok).toBe(true);
    expect(s.accounts?.[0].balance).toBe(4000000);

    // Received income increases both account & unassigned
    s = recordIncomeV4(s, {
      amount: 500000,
      description: 'Bono',
      date: '2026-12-22',
      status: 'RECEIVED',
      source: 'MANUAL',
    });
    expect(s.accounts?.[0].balance).toBe(4500000);
    expect(assertLiquidityInvariant(s).ok).toBe(true);

    // Smart cash overdraft: pocket goes negative without breaking invariant
    const pocketId = s.cajitas?.find((c) => c.cajitaType === 'POCKET')?.id || 'caj-pocket';
    s = recordExpenseCashV4(s, {
      amount: 1200000,
      description: 'Compra grande débito',
      date: '2026-12-22',
      cajitaId: pocketId,
      source: 'MANUAL',
    });
    expect(s.cajitas?.find((c) => c.id === pocketId)?.balance).toBeLessThan(0);
    expect(assertLiquidityInvariant(s).ok).toBe(true);

    // Pay credit card from reserve keeps invariant exact
    s = payCreditCardFromReserveV4(s, {
      cardId: 'card-nu',
      amount: 200000,
      date: '2026-12-22',
    });
    expect(assertLiquidityInvariant(s).ok).toBe(true);
  });

  it('handles credit 1x partial coverage, cutDay routing, funding gap, and conversion to N installments', () => {
    let s = createCleanV4State();
    const gasCajita = s.cajitas?.find((c) => c.name.includes('Gasolina'));
    expect(gasCajita).toBeDefined();

    // Force Gasolina balance to 50,000 and buy 120,000 on day 20 (> cutDay 15 -> NEXT statement)
    s = {
      ...s,
      cajitas: s.cajitas?.map((c) => (c.id === gasCajita!.id ? { ...c, balance: 50000 } : c)),
    };
    s = recordExpenseCredit1xV4(s, {
      amount: 120000,
      description: 'Texaco Estacion N',
      date: '2026-12-20',
      cardId: 'card-nu',
      cajitaId: gasCajita!.id,
      source: 'APPLE_PAY',
    });

    const tx = s.transactions?.[0];
    expect(tx?.statementTarget).toBe('NEXT');
    expect(tx?.coveredToReserveAmount).toBe(50000);
    expect(tx?.uncoveredAmount).toBe(70000);
    expect(s.cajitas?.find((c) => c.id === 'caj-res-card-nu')?.balance).toBe(50000);

    // Rule 2: computeMonthFundingPlan only asks for missing 450,000 (500,000 - 50,000)
    const plan = computeMonthFundingPlan(s);
    const reserveAlloc = plan.allocations.find((a) => a.cajitaId === 'caj-res-card-nu');
    expect(reserveAlloc?.targetAmount).toBe(500000);
    expect(reserveAlloc?.currentBalance).toBe(50000);

    // Rule 3: convert 1x to 3 installments -> reverses 50,000 from reserve back to Gasolina
    s = convertCredit1xToInstallmentsV4(s, tx!.id, 3, 2.1);
    expect(s.cajitas?.find((c) => c.id === gasCajita!.id)?.balance).toBe(50000);
    expect(s.cajitas?.find((c) => c.id === 'caj-res-card-nu')?.balance).toBe(0);
    expect(s.cards?.[0].purchases).toHaveLength(1);
    expect(s.transactions?.[0].kind).toBe('EXPENSE_CREDIT_INSTALLMENTS');
  });

  it('supports covering uncovered 1x credit tx from unassigned, debt payment, and net worth calculation', () => {
    let s = createCleanV4State();
    s = recordIncomeV4(s, {
      amount: 1000000,
      description: 'Extra',
      date: '2026-12-22',
      status: 'RECEIVED',
      source: 'MANUAL',
    });
    const gasCajita = (s.cajitas || []).find((c) => c.name.includes('Gasolina'));
    expect(gasCajita).toBeDefined();
    const gasId = gasCajita!.id;
    const prevGasBal = gasCajita!.balance;
    s = {
      ...s,
      unassignedBalance: (s.unassignedBalance || 0) + (prevGasBal - 20000),
      cajitas: s.cajitas?.map((c) => (c.id === gasId ? { ...c, balance: 20000 } : c)),
    };
    s = recordExpenseCredit1xV4(s, {
      amount: 100000,
      description: 'Zeuss',
      date: '2026-12-10',
      cardId: 'card-nu',
      cajitaId: gasId,
      source: 'MANUAL',
    });
    const txId = s.transactions![0].id;
    s = coverUncoveredCreditTxV4(s, txId, 'UNASSIGNED');
    expect(s.transactions![0].uncoveredAmount).toBe(0);
    expect(s.transactions![0].uncoveredResolution).toBe('COVERED');

    // Debt payment from unassigned
    const debtId = s.customDebts?.[0]?.id || 'debt-cell';
    s = recordDebtPaymentV4(s, {
      debtId,
      amount: 100000,
      fromBucketId: 'UNASSIGNED',
      date: '2026-12-22',
    });
    expect(assertLiquidityInvariant(s).ok).toBe(true);

    // Net Worth applies 56% ownership on Moto (5,600,000)
    const nw = computeNetWorthV4(s);
    expect(nw.personalAssetsValue).toBe(5600000);
  });

  it('ShortcutIngestionAdapter routes Apple Pay + Siri without breaking legacy contract', () => {
    const s = createCleanV4State();
    const res1 = ingestExpenseFromShortcut(s, {
      amount: 50000,
      description: 'Texaco Estacion N',
      date: '2026-12-22',
      cardName: 'Nu',
      source: 'APPLE_PAY',
    });
    expect(res1.ignored).toBe(false);
    expect(res1.routedCardAlias).toBe('Nu');
    expect(res1.state.transactions?.[0].kind).toBe('EXPENSE_CREDIT_1X');

    const ignored = ingestExpenseFromShortcut(res1.state, {
      amount: 200000,
      description: 'Reversion compra',
      date: '2026-12-22',
      source: 'APPLE_PAY',
    });
    expect(ignored.ignored).toBe(true);

    const inc = ingestIncomeFromShortcut(res1.state, {
      amount: 150000,
      description: 'Horas extras',
      date: '2026-12-22',
      category: 'OVERTIME',
      status: 'RECEIVED',
    });
    expect(inc.entry.amount).toBe(150000);
    expect(inc.state.transactions?.[0].kind).toBe('INCOME');
  });
});
