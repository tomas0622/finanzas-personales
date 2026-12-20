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

/**
 * Limpia delimitadores Markdown (ej. ```json ... ```) si el usuario pegó la respuesta directa de una AI.
 */
function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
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

  const obj = data as Record<string, unknown>;

  if (!obj.incomes || typeof obj.incomes !== 'object' || Array.isArray(obj.incomes)) {
    return {
      isValid: false,
      error: 'Falta el objeto obligatorio "incomes" (ej. { "salary": 3500000, ... }).',
    };
  }

  const incomes = obj.incomes as Record<string, unknown>;
  if (typeof incomes.salary !== 'number' || Number.isNaN(incomes.salary) || incomes.salary < 0) {
    return {
      isValid: false,
      error: 'El campo "incomes.salary" debe ser un número mayor o igual a 0 (sin puntos ni comas).',
    };
  }

  if (!Array.isArray(obj.fixedExpenses)) {
    return {
      isValid: false,
      error: 'Falta la lista obligatoria "fixedExpenses" (debe ser un arreglo [ ... ]).',
    };
  }

  for (let i = 0; i < obj.fixedExpenses.length; i++) {
    const item = obj.fixedExpenses[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') {
      return { isValid: false, error: `El elemento fixedExpenses[${i}] debe ser un objeto.` };
    }
    if (typeof item.name !== 'string' || !item.name.trim()) {
      return { isValid: false, error: `Falta el nombre ("name") en fixedExpenses[${i}].` };
    }
    if (typeof item.amount !== 'number' || Number.isNaN(item.amount) || item.amount < 0) {
      return {
        isValid: false,
        error: `El monto ("amount") de "${item.name}" debe ser un número >= 0.`,
      };
    }
  }

  if (obj.targetMonthlyBuffer !== undefined) {
    if (typeof obj.targetMonthlyBuffer !== 'number' || Number.isNaN(obj.targetMonthlyBuffer) || obj.targetMonthlyBuffer < 0) {
      return {
        isValid: false,
        error: 'El campo "targetMonthlyBuffer" debe ser un número >= 0.',
      };
    }
  }

  if (obj.debts !== undefined && (typeof obj.debts !== 'object' || obj.debts === null || Array.isArray(obj.debts))) {
    return { isValid: false, error: 'El campo "debts" debe ser un objeto válido.' };
  }

  if (obj.nuStatements !== undefined && !Array.isArray(obj.nuStatements)) {
    return { isValid: false, error: 'El campo "nuStatements" debe ser un arreglo [ ... ].' };
  }

  if (obj.nuCreditPurchases !== undefined && !Array.isArray(obj.nuCreditPurchases)) {
    return { isValid: false, error: 'El campo "nuCreditPurchases" debe ser un arreglo [ ... ].' };
  }

  return {
    isValid: true,
    parsed: obj as Partial<FinancialState>,
    summary: {
      appTitle: typeof obj.appTitle === 'string' && obj.appTitle.trim() ? obj.appTitle.trim() : 'MI FINANZA',
      salary: incomes.salary,
      fixedCount: obj.fixedExpenses.length,
      nuPurchasesCount: Array.isArray(obj.nuCreditPurchases) ? obj.nuCreditPurchases.length : 0,
    },
  };
}
