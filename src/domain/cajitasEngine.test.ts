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
  resolveAlreadyPaidAlertV4,
} from './cajitasEngine';
import { ingestExpenseFromShortcut, ingestIncomeFromShortcut } from './shortcutAdapter';
import { parseFlexibleAmount } from '@/lib/parseFlexibleAmount';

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
    const reserveAfter = s.cajitas?.find((c) => c.id === 'caj-res-card-nu');
    expect(reserveAfter?.balance).toBe(50000);
    expect(reserveAfter?.reservedNextStatement).toBe(50000);
    expect(reserveAfter?.reservedCurrentStatement).toBe(0);

    // Post-cutDay money belongs to NEXT cut, so CURRENT cut funding gap stays 500,000
    const plan = computeMonthFundingPlan(s);
    const reserveAlloc = plan.allocations.find((a) => a.cajitaId === 'caj-res-card-nu');
    expect(reserveAlloc?.targetAmount).toBe(500000);
    expect(reserveAlloc?.currentBalance).toBe(0);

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

  it('Test 1: Bolsillo Libre con fundedThisMonth: 800000 y balance: 68000 devuelve $0 pendiente en computeMonthFundingPlan', () => {
    const s = createCleanV4State();
    const withFundedPocket = {
      ...s,
      cajitas: (s.cajitas || []).map((c) =>
        c.cajitaType === 'POCKET'
          ? { ...c, monthlyTarget: 800000, fundedThisMonth: 800000, balance: 68000 }
          : c
      ),
    };
    const plan = computeMonthFundingPlan(withFundedPocket);
    const pocketAlloc = plan.allocations.find((a) => a.cajitaType === 'POCKET');
    expect(pocketAlloc?.suggestedAmount ?? 0).toBe(0);
    expect((pocketAlloc?.targetAmount ?? 0) - (pocketAlloc?.currentBalance ?? 0)).toBe(0);
  });

  it('Test 2: Fijo acumulable con 2 cobros (Google One $40.000) deja isPaid=false en $20k y marca isPaid=true al completar $40k', () => {
    let s = createCleanV4State();
    s = {
      ...s,
      unassignedBalance: (s.unassignedBalance || 0) - 40000,
      fixedExpenses: [
        ...(s.fixedExpenses || []),
        { id: 'fx-g1', name: 'Google One', amount: 40000, isActive: true, isPaid: false, paymentMethod: 'CASH', category: 'servicios' },
      ],
      merchantRules: [
        ...(s.merchantRules || []),
        { id: 'r-g1', keyword: 'google', targetType: 'FIXED', fixedExpenseId: 'fx-g1' },
      ],
      cajitas: [
        ...(s.cajitas || []),
        {
          id: 'caj-fx-g1',
          name: 'Google One',
          cajitaType: 'FIXED_ACCUMULATIVE',
          balance: 40000,
          monthlyTarget: 40000,
          spentThisMonth: 0,
          isPaid: false,
          overflowToPocket: true,
          linkedFixedId: 'fx-g1',
          isActive: true,
        },
      ],
    };

    const r1 = ingestExpenseFromShortcut(s, {
      amount: 20000,
      description: 'Google One 200GB',
      date: '2026-12-10',
      source: 'APPLE_PAY',
    });
    const g1AfterFirst = r1.state.cajitas?.find((c) => c.id === 'caj-fx-g1');
    expect(g1AfterFirst?.balance).toBe(20000);
    expect(g1AfterFirst?.isPaid).toBe(false);

    const r2 = ingestExpenseFromShortcut(r1.state, {
      amount: 20000,
      description: 'Google One Familia',
      date: '2026-12-20',
      source: 'APPLE_PAY',
    });
    const g1AfterSecond = r2.state.cajitas?.find((c) => c.id === 'caj-fx-g1');
    expect(g1AfterSecond?.balance).toBe(0);
    expect(g1AfterSecond?.isPaid).toBe(true);
    expect(assertLiquidityInvariant(r2.state).ok).toBe(true);
  });

  it('Test 3: Apple Pay sobre Gasolina (isPaid=false, balance=65758) con Nu tras cutDay no toca Bolsillo, suma a reservedNextStatement y no reduce faltante actual', () => {
    let s = createCleanV4State();
    const gasCajita = s.cajitas!.find((c) => c.name.includes('Gasolina'))!;
    const pocketBefore = s.cajitas!.find((c) => c.cajitaType === 'POCKET')!.balance;
    const diffGas = gasCajita.balance - 65758;
    s = {
      ...s,
      unassignedBalance: (s.unassignedBalance || 0) + diffGas,
      cajitas: s.cajitas!.map((c) =>
        c.id === gasCajita.id
          ? { ...c, balance: 65758, monthlyTarget: 150000, spentThisMonth: 0, isPaid: false }
          : c
      ),
    };

    const res = ingestExpenseFromShortcut(s, {
      amount: 40000,
      description: 'Texaco Estacion N',
      date: '2026-12-23', // > cutDay 15
      cardName: 'Nu',
      source: 'APPLE_PAY',
    });

    const gasAfter = res.state.cajitas!.find((c) => c.id === gasCajita.id)!;
    const pocketAfter = res.state.cajitas!.find((c) => c.cajitaType === 'POCKET')!.balance;
    const reserveAfter = res.state.cajitas!.find((c) => c.id === 'caj-res-card-nu')!;

    expect(gasAfter.balance).toBe(25758);
    expect(pocketAfter).toBe(pocketBefore);
    expect(reserveAfter.reservedNextStatement).toBe(40000);
    expect(reserveAfter.reservedCurrentStatement).toBe(0);

    const plan = computeMonthFundingPlan(res.state);
    const resAlloc = plan.allocations.find((a) => a.cajitaId === 'caj-res-card-nu')!;
    expect(resAlloc.targetAmount - resAlloc.currentBalance).toBe(500000);
    expect(assertLiquidityInvariant(res.state).ok).toBe(true);
  });

  it('Test 4: Apple Pay sobre FIXED_MONTHLY ya marcado isPaid=true genera alerta accionable sin sobregiro ni descuento del bolsillo', () => {
    let s = createCleanV4State();
    const casaCajita = s.cajitas!.find((c) => c.name === 'Casa')!;
    const pocketBefore = s.cajitas!.find((c) => c.cajitaType === 'POCKET')!.balance;
    s = {
      ...s,
      unassignedBalance: (s.unassignedBalance || 0) + casaCajita.balance,
      merchantRules: [...(s.merchantRules || []), { id: 'r-casa', keyword: 'arriendo', targetType: 'FIXED', fixedExpenseId: 'fx-1' }],
      cajitas: s.cajitas!.map((c) =>
        c.id === casaCajita.id ? { ...c, balance: 0, isPaid: true } : c
      ),
    };

    const res = ingestExpenseFromShortcut(s, {
      amount: 100000,
      description: 'Arriendo extra',
      date: '2026-12-23',
      source: 'APPLE_PAY',
    });

    expect(res.state.cajitas!.find((c) => c.id === casaCajita.id)!.balance).toBe(0);
    expect(res.state.cajitas!.find((c) => c.cajitaType === 'POCKET')!.balance).toBe(pocketBefore);
    expect(res.state.transactions?.[0].alreadyPaidAlert).toBe('PENDING');

    const charged = resolveAlreadyPaidAlertV4(res.state, res.state.transactions![0].id, 'CHARGE_POCKET');
    expect(charged.cajitas!.find((c) => c.cajitaType === 'POCKET')!.balance).toBe(pocketBefore - 100000);
    expect(assertLiquidityInvariant(charged).ok).toBe(true);
  });

  it('Test 5: parseFlexibleAmount parsea "$ 35.000,00" y shortcutAdapter trata cardName "" o "Nu Débito" como EXPENSE_CASH', () => {
    expect(parseFlexibleAmount('$ 35.000,00')).toBe(35000);
    expect(parseFlexibleAmount('$35,000.00')).toBe(35000);
    expect(parseFlexibleAmount('35.000')).toBe(35000);

    const s = createCleanV4State();
    const cashEmptyCard = ingestExpenseFromShortcut(s, {
      amount: 35000,
      description: 'Almuerzo iOS',
      date: '2026-12-23',
      cardName: '',
      source: 'APPLE_PAY',
    });
    expect(cashEmptyCard.routedCardAlias).toBeNull();
    expect(cashEmptyCard.state.transactions?.[0].kind).toBe('EXPENSE_CASH');

    const cashDebitCard = ingestExpenseFromShortcut(s, {
      amount: 35000,
      description: 'Almuerzo Nu Débito',
      date: '2026-12-23',
      cardName: 'Nu Débito',
      source: 'APPLE_PAY',
    });
    expect(cashDebitCard.routedCardAlias).toBeNull();
    expect(cashDebitCard.state.transactions?.[0].kind).toBe('EXPENSE_CASH');
  });
});
