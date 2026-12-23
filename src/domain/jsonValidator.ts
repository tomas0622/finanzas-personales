import { z } from 'zod';
import { FinancialState } from '@/types/finance';

export interface JsonValidationResult {
  isValid: boolean;
  error?: string;
  parsed?: Partial<FinancialState>;
  summary?: {
    appTitle: string;
    salary: number;
    fixedCount: number;
    nuPurchasesCount: number;
  };
}

const FixedExpenseSchema = z
  .object({
    name: z.string().trim().min(1, 'Falta el nombre ("name") en un gasto fijo.'),
    amount: z
      .number()
      .finite()
      .min(0, 'El monto ("amount") debe ser un número >= 0.'),
  })
  .passthrough();

const CajitaSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1, 'Falta el nombre ("name") en una cajita.'),
    cajitaType: z.enum([
      'FIXED_MONTHLY',
      'FIXED_ACCUMULATIVE',
      'POCKET',
      'EVENT',
      'SINKING_FUND',
      'GOAL',
      'CREDIT_CARD_RESERVE',
    ]),
    balance: z.number().finite(),
    monthlyTarget: z.number().finite().optional(),
    fundedThisMonth: z.number().finite().optional(),
    spentThisMonth: z.number().finite().optional(),
    isPaid: z.boolean().optional(),
    isEssential: z.boolean().optional(),
    annualYieldEa: z.number().finite().optional(),
    linkedCardId: z.string().optional(),
    reservedCurrentStatement: z.number().finite().optional(),
    reservedNextStatement: z.number().finite().optional(),
    goalRole: z.enum(['EMERGENCY_FUND', 'GENERAL']).optional(),
    overflowToPocket: z.boolean().optional(),
    isActive: z.boolean(),
  })
  .passthrough();

const FinancialJsonSchema = z
  .object({
    schemaVersion: z.number().optional(),
    appTitle: z.string().optional(),
    incomes: z
      .object({
        salary: z
          .number()
          .finite()
          .min(0, 'El campo "incomes.salary" debe ser un número mayor o igual a 0.'),
      })
      .passthrough(),
    fixedExpenses: z.array(FixedExpenseSchema),
    targetMonthlyBuffer: z.number().finite().min(0).optional(),
    unassignedBalance: z.number().finite().optional(),
    accounts: z.array(z.unknown()).optional(),
    cajitas: z.array(CajitaSchema).optional(),
    transactions: z.array(z.unknown()).optional(),
    monthlySnapshots: z.array(z.unknown()).optional(),
    debts: z.object({}).passthrough().optional(),
    nuStatements: z.array(z.unknown()).optional(),
    nuCreditPurchases: z.array(z.unknown()).optional(),
    cards: z.array(z.unknown()).optional(),
  })
  .passthrough();

/**
 * Limpia delimitadores Markdown (ej. ```json ... ```) si el usuario pegó la respuesta directa de una AI.
 */
function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function formatZodIssue(issue: z.ZodIssue, rawObj: Record<string, unknown>): string {
  const path = issue.path;
  if (path[0] === 'incomes' && path[1] === 'salary') {
    return 'El campo "incomes.salary" debe ser un número mayor o igual a 0 (sin puntos ni comas).';
  }
  if (path[0] === 'incomes') {
    return 'Falta el objeto obligatorio "incomes" (ej. { "salary": 3500000, ... }).';
  }
  if (path[0] === 'fixedExpenses') {
    if (typeof path[1] === 'number' && Array.isArray(rawObj.fixedExpenses)) {
      const item = rawObj.fixedExpenses[path[1]] as Record<string, unknown> | undefined;
      const itemName = typeof item?.name === 'string' && item.name.trim() ? item.name : `ítem #${path[1]}`;
      if (path[2] === 'amount') {
        return `El monto ("amount") de "${itemName}" debe ser un número >= 0.`;
      }
      if (path[2] === 'name') {
        return `Falta el nombre ("name") en fixedExpenses[${path[1]}].`;
      }
    }
    return 'Falta la lista obligatoria "fixedExpenses" (debe ser un arreglo [ ... ]).';
  }
  if (path[0] === 'targetMonthlyBuffer') {
    return 'El campo "targetMonthlyBuffer" debe ser un número >= 0.';
  }
  return `Campo "${path.join('.') || 'raíz'}" inválido: ${issue.message}`;
}

export function validateFinancialJson(rawInput: string): JsonValidationResult {
  if (!rawInput || !rawInput.trim()) {
    return { isValid: false, error: 'Pega o carga un contenido JSON para validar.' };
  }

  const cleaned = stripMarkdownCodeFence(rawInput);

  let data: unknown;
  try {
    data = JSON.parse(cleaned);
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Sintaxis inválida';
    return {
      isValid: false,
      error: `Error de sintaxis JSON: ${detail}. Revisa comas, comillas dobles y llaves.`,
    };
  }

  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      isValid: false,
      error: 'El JSON raíz debe ser un objeto { ... }, no una lista ni un valor simple.',
    };
  }

  const result = FinancialJsonSchema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return {
      isValid: false,
      error: formatZodIssue(firstIssue, data as Record<string, unknown>),
    };
  }

  const parsed = result.data;
  const cardsPurchasesCount = Array.isArray(parsed.cards)
    ? parsed.cards.reduce<number>((sum, c) => {
        const cardObj = c as { purchases?: unknown[] } | null;
        return sum + (Array.isArray(cardObj?.purchases) ? cardObj.purchases.length : 0);
      }, 0)
    : 0;
  const legacyPurchasesCount = Array.isArray(parsed.nuCreditPurchases) ? parsed.nuCreditPurchases.length : 0;

  return {
    isValid: true,
    parsed: parsed as unknown as Partial<FinancialState>,
    summary: {
      appTitle: typeof parsed.appTitle === 'string' && parsed.appTitle.trim() ? parsed.appTitle.trim() : 'MI FINANZA',
      salary: parsed.incomes.salary,
      fixedCount: parsed.fixedExpenses.length,
      nuPurchasesCount: cardsPurchasesCount > 0 ? cardsPurchasesCount : legacyPurchasesCount,
    },
  };
}
