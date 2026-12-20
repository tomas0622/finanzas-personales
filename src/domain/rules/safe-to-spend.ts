export interface SafeToSpendParams {
  currentLiquidBalance: number;
  projectedIncomeRemaining: number;
  pendingFixedExpenses: number;
  monthlyInstallmentObligations: number;
  desiredBufferNextMonth: number;
  referenceDate?: Date;
}

export interface SafeToSpendResult {
  safeToSpendMonth: number;
  safeToSpendDaily: number;
  daysRemaining: number;
  projectedEndMonthBalance: number;
  desiredBuffer: number;
  bufferPreserved: boolean;
  bufferDeficit: number;
  status: 'SAFE' | 'WARNING' | 'BREACHED';
}

/**
 * Calcula con precisión matemática el margen de gasto seguro ("Safe-to-Spend"),
 * garantizando que el usuario termine el mes con su colchón intocable deseado.
 */
export function calculateSafeToSpend(params: SafeToSpendParams): SafeToSpendResult {
  const {
    currentLiquidBalance,
    projectedIncomeRemaining,
    pendingFixedExpenses,
    monthlyInstallmentObligations,
    desiredBufferNextMonth,
    referenceDate = new Date(),
  } = params;

  // 1. Calcular días restantes en el mes calendario
  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth();
  const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
  const currentDay = referenceDate.getDate();
  const daysRemaining = Math.max(1, lastDayOfMonth - currentDay + 1);

  // 2. Proyección de balance final antes de gastos discrecionales
  const totalAvailableResources = currentLiquidBalance + projectedIncomeRemaining;
  const committedObligations = pendingFixedExpenses + monthlyInstallmentObligations;

  // 3. Monto disponible para gastar respetando estrictamente el colchón intocable
  const disposableMargin = totalAvailableResources - committedObligations - desiredBufferNextMonth;
  const safeToSpendMonth = Math.max(0, disposableMargin);
  const safeToSpendDaily = Math.max(0, safeToSpendMonth / daysRemaining);

  const projectedEndMonthBalance = totalAvailableResources - committedObligations - (disposableMargin > 0 ? disposableMargin : 0);
  const bufferDeficit = disposableMargin < 0 ? Math.abs(disposableMargin) : 0;
  const bufferPreserved = disposableMargin >= 0;

  // 4. Diagnóstico de Salud Financiera
  let status: 'SAFE' | 'WARNING' | 'BREACHED' = 'SAFE';
  if (disposableMargin < 0) {
    status = 'BREACHED'; // Se está invadiendo el colchón mínimo
  } else if (disposableMargin < desiredBufferNextMonth * 0.25) {
    status = 'WARNING'; // Menos del 25% de holgura
  }

  return {
    safeToSpendMonth: Math.round(safeToSpendMonth),
    safeToSpendDaily: Math.round(safeToSpendDaily),
    daysRemaining,
    projectedEndMonthBalance: Math.round(projectedEndMonthBalance),
    desiredBuffer: desiredBufferNextMonth,
    bufferPreserved,
    bufferDeficit: Math.round(bufferDeficit),
    status,
  };
}
