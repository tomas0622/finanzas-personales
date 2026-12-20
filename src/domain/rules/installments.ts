export interface InstallmentPurchase {
  id: string;
  merchant: string;
  totalAmount: number;
  installmentsTotal: number;
  installmentsPaid: number;
  monthlyInstallmentAmount: number;
  interestRateEa: number; // Tasa efectiva anual (0 para 0% interés)
  firstDueDate: string; // ISO Date YYYY-MM-DD
}

export interface MonthlyProjection {
  monthIndex: number;
  monthName: string;
  year: number;
  totalDue: number;
  activePurchasesCount: number;
  breakdown: Array<{
    merchant: string;
    installmentNumber: number;
    installmentsTotal: number;
    amount: number;
  }>;
}

/**
 * Calcula la cuota mensual exacta según el número de cuotas y la tasa EA.
 */
export function calculateMonthlyInstallment(
  totalAmount: number,
  installmentsCount: number,
  interestRateEa: number = 0
): { monthlyPayment: number; totalInterest: number; totalToPay: number } {
  if (installmentsCount <= 1 || interestRateEa === 0) {
    const monthlyPayment = totalAmount / installmentsCount;
    return {
      monthlyPayment: Math.round(monthlyPayment),
      totalInterest: 0,
      totalToPay: totalAmount,
    };
  }

  // Conversión de Tasa Efectiva Anual (E.A.) a Tasa Periódica Mes Vencido (M.V.)
  const monthlyRate = Math.pow(1 + interestRateEa / 100, 1 / 12) - 1;
  const pmt =
    (totalAmount * (monthlyRate * Math.pow(1 + monthlyRate, installmentsCount))) /
    (Math.pow(1 + monthlyRate, installmentsCount) - 1);

  const totalToPay = pmt * installmentsCount;
  const totalInterest = totalToPay - totalAmount;

  return {
    monthlyPayment: Math.round(pmmt(pmt)),
    totalInterest: Math.round(totalInterest),
    totalToPay: Math.round(totalToPay),
  };
}

function pmmt(val: number): number {
  return isNaN(val) ? 0 : val;
}

/**
 * Genera la matriz de proyección de pagos a cuotas para los próximos 12 meses.
 * Muestra visualmente cómo disminuye la carga financiera a medida que se liberan cuotas.
 */
export function project12MonthsInstallmentSchedule(
  purchases: InstallmentPurchase[],
  startDate: Date = new Date()
): MonthlyProjection[] {
  const monthNames = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
  ];

  const projections: MonthlyProjection[] = [];
  const startYear = startDate.getFullYear();
  const startMonth = startDate.getMonth();

  for (let offset = 0; offset < 12; offset++) {
    const currentMonthDate = new Date(startYear, startMonth + offset, 1);
    const monthNum = currentMonthDate.getMonth();
    const yearNum = currentMonthDate.getFullYear();

    const monthlyBreakdown: MonthlyProjection['breakdown'] = [];
    let monthTotal = 0;

    for (const p of purchases) {
      const remaining = p.installmentsTotal - p.installmentsPaid;
      // Si a esta compra aún le quedan cuotas en este mes proyectado
      if (offset < remaining) {
        const currentInstallmentNum = p.installmentsPaid + offset + 1;
        monthlyBreakdown.push({
          merchant: p.merchant,
          installmentNumber: currentInstallmentNum,
          installmentsTotal: p.installmentsTotal,
          amount: p.monthlyInstallmentAmount,
        });
        monthTotal += p.monthlyInstallmentAmount;
      }
    }

    projections.push({
      monthIndex: offset,
      monthName: `${monthNames[monthNum]} ${yearNum}`,
      year: yearNum,
      totalDue: Math.round(monthTotal),
      activePurchasesCount: monthlyBreakdown.length,
      breakdown: monthlyBreakdown,
    });
  }

  return projections;
}
