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

  // 1. Legacy v3 rule matching for fixedExpenses / pocketExpenses
  const v3RuleResult = applyExpenseWithMerchantRules({
    fixedExpenses: state.fixedExpenses || [],
    pocketExpenses: state.pocketExpenses || [],
    merchantRules: state.merchantRules || [],
    description: input.description,
    amount: input.amount,
    date: input.date,
    source: input.source,
    cardName: input.cardName,
    isReimbursable: input.isReimbursable,
    idPrefix: 'pocket-api',
  });

  // 2. Find destination Cajita (matched fixed Cajita or Pocket Cajita)
  const matchedRule = matchMerchantRule(input.description, input.amount, state.merchantRules);
  const targetFixedCajita =
    matchedRule?.targetType === 'FIXED' && matchedRule.fixedExpenseId
      ? (state.cajitas || []).find((c) => c.linkedFixedId === matchedRule.fixedExpenseId)
      : undefined;
  const pocketCajita =
    (state.cajitas || []).find((c) => c.cajitaType === 'POCKET') || (state.cajitas || [])[0];
  const destCajitaId = targetFixedCajita?.id || pocketCajita?.id || 'caj-pocket';

  // 3. Match credit card by cardName
  const needle = (input.cardName || '').trim().toLowerCase();
  const matchedCard = needle
    ? getConsolidatedCards(state).find(
        (c) =>
          c.alias.toLowerCase().includes(needle) ||
          c.bankName.toLowerCase().includes(needle) ||
          c.bankId.toLowerCase() === needle
      )
    : undefined;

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
