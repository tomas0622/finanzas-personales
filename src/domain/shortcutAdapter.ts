import { FinancialState, IncomeCategory, IncomeEntry } from '@/types/finance';
import { getConsolidatedCards } from '@/domain/financialEngine';
import {
  applyExpenseWithMerchantRules,
  DEFAULT_IGNORED_KEYWORDS,
  matchMerchantRule,
} from '@/domain/merchantRules';
import {
  recordExpenseCashV4,
  recordExpenseCredit1xV4,
  recordIncomeV4,
} from '@/domain/cajitasEngine';
import { migrateV3ToV4 } from '@/domain/stateMigrator';

export interface ShortcutExpenseInput {
  amount: number;
  description: string;
  date: string;
  cardName?: string;
  isReimbursable?: boolean;
  source: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO';
}

export interface ShortcutExpenseResult {
  state: FinancialState;
  ignored: boolean;
  classifiedAs: 'FIXED' | 'POCKET' | 'IGNORED';
  matchedFixedName?: string;
  routedCardAlias?: string | null;
  excessToPocket: number;
}

function isExplicitDebitOrCashLabel(needle: string): boolean {
  if (!needle) return true;
  return (
    needle.includes('debito') ||
    needle.includes('débito') ||
    needle.includes('efectivo') ||
    needle.includes('cash') ||
    needle.includes('ahorros') ||
    needle.includes('corriente') ||
    needle.includes('nequi') ||
    needle.includes('daviplata') ||
    needle.includes('cuenta')
  );
}

/**
 * Backward-compatible adapter for /api/gasto (Siri & Apple Pay).
 * Translates legacy payloads into v4 Ledger transactions + Cajitas movements
 * while preserving v3 projections.
 */
export function ingestExpenseFromShortcut(
  rawState: FinancialState,
  input: ShortcutExpenseInput
): ShortcutExpenseResult {
  const state = migrateV3ToV4(rawState);
  const lowerDesc = input.description.trim().toLowerCase();
  const ignoredList =
    state.ignoredKeywords && state.ignoredKeywords.length > 0
      ? state.ignoredKeywords
      : DEFAULT_IGNORED_KEYWORDS;

  if (ignoredList.some((kw) => kw.trim() && lowerDesc.includes(kw.trim().toLowerCase()))) {
    return {
      state,
      ignored: true,
      classifiedAs: 'IGNORED',
      routedCardAlias: null,
      excessToPocket: 0,
    };
  }

  // 1. Find destination Cajita via merchant rule BEFORE mutating v3 projections
  const matchedRule = matchMerchantRule(input.description, input.amount, state.merchantRules);
  const targetFixedCajita =
    matchedRule?.targetType === 'FIXED' && matchedRule.fixedExpenseId
      ? (state.cajitas || []).find((c) => c.linkedFixedId === matchedRule.fixedExpenseId)
      : undefined;
  const pocketCajita =
    (state.cajitas || []).find((c) => c.cajitaType === 'POCKET') || (state.cajitas || [])[0];
  const destCajitaId = targetFixedCajita?.id || pocketCajita?.id || 'caj-pocket';

  // 2. Match credit card ONLY when cardName isn't blank or an explicit debit/cash account
  const needle = (input.cardName || '').trim().toLowerCase();
  const matchedCard =
    needle && !isExplicitDebitOrCashLabel(needle)
      ? getConsolidatedCards(state).find(
          (c) =>
            c.alias.toLowerCase().includes(needle) ||
            c.bankName.toLowerCase().includes(needle) ||
            c.bankId.toLowerCase() === needle
        )
      : undefined;

  // 3. Guardrail: if target fixed Cajita is ALREADY paid 100% this month, log pending alert in Historial
  if (
    targetFixedCajita &&
    (targetFixedCajita.cajitaType === 'FIXED_MONTHLY' ||
      targetFixedCajita.cajitaType === 'FIXED_ACCUMULATIVE') &&
    targetFixedCajita.isPaid === true
  ) {
    const dayOfMonth = Number((input.date || '').split('-')[2] || new Date().getDate());
    const statementTarget: 'CURRENT' | 'NEXT' | undefined = matchedCard
      ? dayOfMonth <= matchedCard.cutDay
        ? 'CURRENT'
        : 'NEXT'
      : undefined;

    const pendingTx = {
      id: `tx-alert-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: (matchedCard ? 'EXPENSE_CREDIT_1X' : 'EXPENSE_CASH') as
        | 'EXPENSE_CREDIT_1X'
        | 'EXPENSE_CASH',
      amount: Math.round(input.amount),
      description: input.description,
      date: input.date,
      fromCajitaId: targetFixedCajita.id,
      cardId: matchedCard?.id,
      statementTarget,
      alreadyPaidAlert: 'PENDING' as const,
      source: (input.source === 'APPLE_PAY' ? 'APPLE_PAY' : 'MANUAL') as 'APPLE_PAY' | 'MANUAL',
    };

    return {
      state: {
        ...state,
        transactions: [pendingTx, ...(state.transactions || [])],
      },
      ignored: false,
      classifiedAs: 'FIXED',
      matchedFixedName: targetFixedCajita.name,
      routedCardAlias: matchedCard?.alias || null,
      excessToPocket: 0,
    };
  }

  // 4. Legacy v3 rule projection + v4 Cajita execution
  const v3RuleResult = applyExpenseWithMerchantRules({
    fixedExpenses: state.fixedExpenses || [],
    pocketExpenses: state.pocketExpenses || [],
    merchantRules: state.merchantRules || [],
    description: input.description,
    amount: input.amount,
    date: input.date,
    source: input.source,
    cardName: matchedCard ? input.cardName : undefined,
    isReimbursable: input.isReimbursable,
    idPrefix: 'pocket-api',
  });

  // Never count active-fixed credit/cash charge inside Bolsillo Libre unless overflow
  let nextState: FinancialState = {
    ...state,
    fixedExpenses: v3RuleResult.fixedExpenses,
    pocketExpenses: v3RuleResult.pocketExpenses,
  };

  if (matchedCard) {
    nextState = recordExpenseCredit1xV4(nextState, {
      amount: input.amount,
      description: input.description,
      date: input.date,
      cardId: matchedCard.id,
      cajitaId: destCajitaId,
      source: input.source === 'APPLE_PAY' ? 'APPLE_PAY' : 'MANUAL',
    });
  } else {
    nextState = recordExpenseCashV4(nextState, {
      amount: input.amount,
      description: input.description,
      date: input.date,
      cajitaId: destCajitaId,
      source: input.source === 'APPLE_PAY' ? 'APPLE_PAY' : 'MANUAL',
    });
  }

  return {
    state: nextState,
    ignored: false,
    classifiedAs: v3RuleResult.classifiedAs,
    matchedFixedName: v3RuleResult.matchedFixedName,
    routedCardAlias: matchedCard?.alias || null,
    excessToPocket: v3RuleResult.excessToPocket,
  };
}

export function ingestIncomeFromShortcut(
  rawState: FinancialState,
  input: {
    amount: number;
    description: string;
    date: string;
    category: IncomeCategory;
    status: 'RECEIVED' | 'PENDING';
  }
): { state: FinancialState; entry: IncomeEntry } {
  const state = migrateV3ToV4(rawState);
  const newEntry: IncomeEntry = {
    id: `inc-api-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: input.description,
    amount: Math.round(input.amount),
    date: input.date,
    category: input.category,
    status: input.status,
  };

  const nextV4 = recordIncomeV4(
    {
      ...state,
      incomeEntries: [newEntry, ...(state.incomeEntries || [])],
    },
    {
      amount: input.amount,
      description: input.description,
      date: input.date,
      status: input.status,
      source: 'SIRI',
    }
  );

  return { state: nextV4, entry: newEntry };
}
