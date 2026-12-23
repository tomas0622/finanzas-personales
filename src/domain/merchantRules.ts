import { FixedExpense, MerchantRule, PocketExpense } from '@/types/finance';

export interface ApplyMerchantRuleInput {
  fixedExpenses: FixedExpense[];
  pocketExpenses: PocketExpense[];
  merchantRules?: MerchantRule[];
  description: string;
  amount: number;
  date: string;
  source: 'MANUAL' | 'APPLE_PAY' | 'EXTRACTO';
  cardName?: string;
  isReimbursable?: boolean;
  idPrefix?: string;
}

export interface ApplyMerchantRuleResult {
  fixedExpenses: FixedExpense[];
  pocketExpenses: PocketExpense[];
  classifiedAs: 'FIXED' | 'POCKET';
  matchedFixedName?: string;
  excessToPocket: number;
}

export const DEFAULT_IGNORED_KEYWORDS = [
  'reversion',
  'reversión',
  'devolucion',
  'devolución',
  'pago tarjeta',
  'abono tc',
];

export function matchMerchantRule(
  description: string,
  amount: number,
  rules?: MerchantRule[]
): MerchantRule | undefined {
  const lowerDesc = description.trim().toLowerCase();
  return (rules || []).find((r) => {
    const kw = r.keyword.trim().toLowerCase();
    if (!kw || !lowerDesc.includes(kw)) return false;
    if (typeof r.minAmount === 'number' && r.minAmount > 0 && amount < r.minAmount) return false;
    if (typeof r.maxAmount === 'number' && r.maxAmount > 0 && amount > r.maxAmount) return false;
    return true;
  });
}

/**
 * Applies merchant auto-classification rules against fixed expenses.
 * Accumulates `spentAmount` up to the fixed budget and routes only any
 * overflow above `amount` into `pocketExpenses`.
 */
export function applyExpenseWithMerchantRules(
  input: ApplyMerchantRuleInput
): ApplyMerchantRuleResult {
  const matchedRule = matchMerchantRule(input.description, input.amount, input.merchantRules);

  if (matchedRule && matchedRule.targetType === 'FIXED' && matchedRule.fixedExpenseId) {
    const target = input.fixedExpenses.find((f) => f.id === matchedRule.fixedExpenseId);
    if (target) {
      const prevSpent = Math.max(0, target.spentAmount || 0);
      const newSpent = prevSpent + input.amount;
      const budget = Math.max(0, target.amount);

      let excessToPocket = 0;
      if (prevSpent >= budget) {
        excessToPocket = input.amount;
      } else if (newSpent > budget) {
        excessToPocket = newSpent - budget;
      }

      const updatedFixed = input.fixedExpenses.map((f) =>
        f.id === target.id
          ? {
              ...f,
              spentAmount: newSpent,
              isPaid: newSpent >= budget ? true : f.isPaid,
            }
          : f
      );

      let updatedPocket = input.pocketExpenses;
      if (excessToPocket > 0) {
        const overflowEntry: PocketExpense = {
          id: `${input.idPrefix || 'pkt'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          description: `${input.description} (Exceso ${target.name})`,
          amount: excessToPocket,
          date: input.date,
          source: input.source,
          cardName: input.cardName,
          isReimbursable: input.isReimbursable,
        };
        updatedPocket = [overflowEntry, ...updatedPocket];
      }

      return {
        fixedExpenses: updatedFixed,
        pocketExpenses: updatedPocket,
        classifiedAs: 'FIXED',
        matchedFixedName: target.name,
        excessToPocket,
      };
    }
  }

  const newPocket: PocketExpense = {
    id: `${input.idPrefix || 'pkt'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    description: input.description,
    amount: input.amount,
    date: input.date,
    source: input.source,
    cardName: input.cardName,
    isReimbursable: input.isReimbursable,
  };

  return {
    fixedExpenses: input.fixedExpenses,
    pocketExpenses: [newPocket, ...input.pocketExpenses],
    classifiedAs: 'POCKET',
    excessToPocket: input.amount,
  };
}

/**
 * Computes unused budget from active fixed expenses that received partial
 * rule-tracked spending (`0 < spentAmount < amount`) so it can roll over to next month.
 */
export function calculateUnusedFixedSurplus(fixedExpenses: FixedExpense[]): number {
  return fixedExpenses.reduce((sum, f) => {
    if (!f.isActive) return sum;
    const spent = Math.max(0, f.spentAmount || 0);
    if (spent > 0 && spent < f.amount) {
      return sum + (f.amount - spent);
    }
    return sum;
  }, 0);
}
