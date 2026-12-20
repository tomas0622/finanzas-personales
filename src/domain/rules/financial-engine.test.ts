import { describe, it, expect } from 'vitest';
import { calculateSafeToSpend } from './safe-to-spend';
import {
  calculateMonthlyInstallment,
  project12MonthsInstallmentSchedule,
  InstallmentPurchase,
} from './installments';

describe('Motor Financiero Avanzado: Safe-to-Spend & Cuotas Diferidas', () => {
  it('Calcula correctamente el Gasto Seguro Mensual y Diario protegiendo el colchón intocable', () => {
    const fixedDate = new Date(2026, 10, 15); // 15 de Noviembre (16 días restantes en noviembre)
    const result = calculateSafeToSpend({
      currentLiquidBalance: 5000000,
      projectedIncomeRemaining: 0,
      pendingFixedExpenses: 1800000,
      monthlyInstallmentObligations: 500000,
      desiredBufferNextMonth: 1500000, // Colchón que no se puede tocar
      referenceDate: fixedDate,
    });

    // Margen disponible = 5.000.000 - 1.800.000 - 500.000 - 1.500.000 = 1.200.000 COP
    expect(result.safeToSpendMonth).toBe(1200000);
    expect(result.daysRemaining).toBe(16);
    expect(result.safeToSpendDaily).toBe(Math.round(1200000 / 16));
    expect(result.bufferPreserved).toBe(true);
    expect(result.status).toBe('SAFE');
  });

  it('Detecta invasión del colchón de seguridad cuando los gastos superan el límite', () => {
    const result = calculateSafeToSpend({
      currentLiquidBalance: 2500000,
      projectedIncomeRemaining: 0,
      pendingFixedExpenses: 1800000,
      monthlyInstallmentObligations: 600000,
      desiredBufferNextMonth: 1500000, // Se requieren 3.900.000 en total
    });

    expect(result.safeToSpendMonth).toBe(0);
    expect(result.safeToSpendDaily).toBe(0);
    expect(result.bufferPreserved).toBe(false);
    expect(result.bufferDeficit).toBe(1400000); // Faltan 1.400.000 para cumplir el colchón
    expect(result.status).toBe('BREACHED');
  });

  it('Calcula cuotas sin interés y con tasa efectiva anual (E.A.)', () => {
    // 1. Compra a 6 cuotas 0% interés ($1.200.000 / 6 = $200.000)
    const promo0 = calculateMonthlyInstallment(1200000, 6, 0);
    expect(promo0.monthlyPayment).toBe(200000);
    expect(promo0.totalInterest).toBe(0);
    expect(promo0.totalToPay).toBe(1200000);

    // 2. Compra a 12 cuotas con interés bancario
    const withInterest = calculateMonthlyInstallment(2000000, 12, 25.0);
    expect(withInterest.monthlyPayment).toBeGreaterThan(166667); // Mayor a 2.000.000 / 12 por intereses
    expect(withInterest.totalInterest).toBeGreaterThan(0);
  });

  it('Genera la proyección de cuotas a 12 meses mostrando disminución en el tiempo', () => {
    const activePurchases: InstallmentPurchase[] = [
      {
        id: '1',
        merchant: 'Tiquetes Vuelo',
        totalAmount: 900000,
        installmentsTotal: 3,
        installmentsPaid: 0, // Le quedan 3 meses
        monthlyInstallmentAmount: 300000,
        interestRateEa: 0,
        firstDueDate: '2026-11-05',
      },
      {
        id: '2',
        merchant: 'iPhone 16',
        totalAmount: 6000000,
        installmentsTotal: 12,
        installmentsPaid: 6, // Le quedan 6 meses
        monthlyInstallmentAmount: 500000,
        interestRateEa: 0,
        firstDueDate: '2026-05-05',
      },
    ];

    const schedule = project12MonthsInstallmentSchedule(activePurchases);
    expect(schedule).toHaveLength(12);

    // Mes 1 (próximo mes): ambas compras activas = 300k + 500k = 800k
    expect(schedule[0].totalDue).toBe(800000);
    expect(schedule[0].activePurchasesCount).toBe(2);

    // Mes 4 (Tiquetes ya terminaron, solo queda iPhone): = 500k
    expect(schedule[3].totalDue).toBe(500000);
    expect(schedule[3].activePurchasesCount).toBe(1);

    // Mes 8 (ambas compras terminaron): = 0
    expect(schedule[7].totalDue).toBe(0);
    expect(schedule[7].activePurchasesCount).toBe(0);
  });
});
