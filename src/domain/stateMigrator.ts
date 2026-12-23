import { Cajita, FinancialState, LiquidAccount } from '@/types/finance';
import { calculateCurrentMonth, getConsolidatedCards } from '@/domain/financialEngine';

/**
 * Deterministic, idempotent migrator from v3 flat state to v4 Cajitas + Accounts + Ledger.
 */
export function migrateV3ToV4(state: FinancialState): FinancialState {
  if (state.schemaVersion === 4 && Array.isArray(state.cajitas)) {
    // Ensure CREDIT_CARD_RESERVE cajitas preserve reservedCurrentStatement + reservedNextStatement === balance
    const syncedCajitas = state.cajitas.map((c) => {
      if (c.cajitaType !== 'CREDIT_CARD_RESERVE') return c;
      const nextRes = Math.max(0, c.reservedNextStatement || 0);
      const curRes =
        typeof c.reservedCurrentStatement === 'number'
          ? c.reservedCurrentStatement
          : c.balance - nextRes;
      return {
        ...c,
        reservedCurrentStatement: curRes,
        reservedNextStatement: nextRes,
      };
    });
    return { ...state, cajitas: syncedCajitas };
  }

  const cajitas: Cajita[] = [];
  const accumulativePattern = /gasolina|parqueadero|tanqueo|combustible/i;

  for (const fx of state.fixedExpenses || []) {
    const isAccum = accumulativePattern.test(fx.name);
    const isEssential =
      fx.category === 'vivienda' || fx.category === 'transporte' || fx.category === 'servicios';
    const bal = fx.isPaid ? 0 : Math.max(0, fx.amount - (fx.spentAmount || 0));
    cajitas.push({
      id: `caj-fx-${fx.id}`,
      name: fx.name,
      cajitaType: isAccum ? 'FIXED_ACCUMULATIVE' : 'FIXED_MONTHLY',
      balance: bal,
      monthlyTarget: fx.amount,
      fundedThisMonth: fx.isPaid ? fx.amount : bal + (fx.spentAmount || 0),
      overflowToPocket: isAccum,
      linkedFixedId: fx.id,
      isEssential,
      spentThisMonth: fx.spentAmount || 0,
      isPaid: fx.isPaid,
      isActive: fx.isActive,
    });
  }

  const current = calculateCurrentMonth(state);
  cajitas.push({
    id: 'caj-pocket',
    name: 'Bolsillo Libre',
    cajitaType: 'POCKET',
    balance: Math.max(0, current.pocketAvailable),
    monthlyTarget: state.targetMonthlyBuffer || 0,
    fundedThisMonth: current.pocketAvailable + current.pocketSpent,
    spentThisMonth: current.pocketSpent,
    isEssential: false,
    isActive: true,
  });

  for (const ev of state.customSpecialExpenses || []) {
    cajitas.push({
      id: `caj-ev-${ev.id}`,
      name: ev.name,
      cajitaType: 'EVENT',
      balance: 0,
      goalTarget: ev.totalAmount,
      monthlyTarget: ev.monthlyPayment,
      fundedThisMonth: 0,
      isEssential: false,
      isActive: true,
    });
  }

  const cards = getConsolidatedCards(state);
  for (const card of cards) {
    cajitas.push({
      id: `caj-res-${card.id}`,
      name: `Reserva Pago ${card.alias || card.bankName}`,
      cajitaType: 'CREDIT_CARD_RESERVE',
      balance: 0,
      monthlyTarget: card.statements?.[0]?.minimumPayment ?? card.minimumPayment ?? 0,
      fundedThisMonth: 0,
      linkedCardId: card.id,
      reservedCurrentStatement: 0,
      reservedNextStatement: 0,
      isEssential: false,
      isActive: true,
    });
  }

  const savingsDic = Math.max(0, state.incomes?.savingsDic || 0);
  cajitas.push({
    id: 'caj-goal-emergency',
    name: 'Fondo de Emergencia',
    cajitaType: 'GOAL',
    goalRole: 'EMERGENCY_FUND',
    balance: savingsDic,
    goalTarget: Math.max(6000000, savingsDic),
    annualYieldEa: 9.85,
    isEssential: false,
    isActive: true,
  });

  const existingAccounts: LiquidAccount[] = state.accounts || [];
  const needsAccountsOnboarding = existingAccounts.length === 0;
  const sumCajitas = cajitas.reduce((s, c) => s + c.balance, 0);

  // If accounts already exist, preserve Σ accounts === unassigned + Σ cajitas
  const accounts: LiquidAccount[] = existingAccounts;
  const sumAccounts = accounts.reduce((s, a) => s + a.balance, 0);
  const unassignedBalance = needsAccountsOnboarding ? 0 : sumAccounts - sumCajitas;

  return {
    ...state,
    schemaVersion: 4,
    needsAccountsOnboarding,
    accounts,
    unassignedBalance,
    cajitas,
    transactions: state.transactions || [],
    assets: state.assets || [],
    monthlySnapshots: state.monthlySnapshots || [],
  };
}

/**
 * Completes the Opción B onboarding by setting real bank accounts and calibrating
 * `unassignedBalance` so Σ accounts === unassigned + Σ cajitas holds immediately.
 */
export function applyInitialBankAccounts(
  state: FinancialState,
  accounts: LiquidAccount[]
): FinancialState {
  const v4 = migrateV3ToV4(state);
  const sumAccounts = accounts.reduce((s, a) => s + Math.max(0, a.balance || 0), 0);
  const sumCajitas = (v4.cajitas || []).reduce((s, c) => s + (c.balance || 0), 0);
  return {
    ...v4,
    needsAccountsOnboarding: false,
    accounts,
    unassignedBalance: sumAccounts - sumCajitas,
  };
}
