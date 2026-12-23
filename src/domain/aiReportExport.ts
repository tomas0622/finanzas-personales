import { FinancialState } from '@/types/finance';
import {
  calculateCurrentMonth,
  formatCop,
  generatePayoffSchedule,
  getConsolidatedCards,
  getConsolidatedDebts,
  getMonthLabelFromDate,
  getMonthlyEquivalent,
} from '@/domain/financialEngine';
import { computeMonthFundingPlan } from '@/domain/cajitasEngine';
import { computeFinancialHealthV4, projectFuture12Months } from '@/domain/healthAndSimulators';

/**
 * Generates an AI-ready Markdown summary strictly aligned with:
 * - Salud Financiera (DTI, real interest cost)
 * - Futuro 12m (identical first-month projection, zero double counts, zero hidden savings)
 * - Month Funding Plan (presupuesto total vs. pendiente real por fondear/pagar)
 */
export function generateGeminiExportMarkdown(state: FinancialState): string {
  const current = calculateCurrentMonth(state);
  const future12m = projectFuture12Months(state);
  const nextMonth = future12m[0];
  const payoff = generatePayoffSchedule(state);
  const health = computeFinancialHealthV4(state);
  const fundingPlan = computeMonthFundingPlan(state);

  const cards = getConsolidatedCards(state);
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const accounts = state.accounts || [];
  const cajitas = (state.cajitas || []).filter((c) => c.isActive);
  const dateStr = new Date().toISOString().split('T')[0];

  const totalLiquid = accounts.reduce((s, a) => s + (a.balance || 0), 0);

  // Obligatory debt quotas ONLY (no double counting extra payments or abonadoMes)
  const obligatoryDebtQuotas = debts.reduce(
    (s, d) => s + getMonthlyEquivalent(d.monthlyQuota || 0, d.frequency),
    0
  );
  const extraDebtPayments = debts.reduce((s, d) => s + (d.extraPaymentThisMonth || 0), 0);

  const fixedCajitasTotal = cajitas
    .filter((c) => c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE')
    .reduce((s, c) => s + (c.monthlyTarget || 0), 0);
  const totalFixedBudget = fixedCajitasTotal > 0 ? fixedCajitasTotal : current.activeFixedExpenses;

  const totalMonthlyBudget =
    totalFixedBudget +
    obligatoryDebtQuotas +
    current.nuPayment +
    current.specialExpensesTotal +
    (state.targetMonthlyBuffer || 0);

  const pendingToFundCajitas = fundingPlan.allocations.reduce(
    (s, a) => s + Math.max(0, a.targetAmount - a.currentBalance),
    0
  );

  const accountsLines =
    accounts.length > 0
      ? accounts
          .map(
            (a) =>
              `  - ${a.name} (${a.bankId}): ${formatCop(a.balance)}${a.annualYieldEa ? ` (${a.annualYieldEa}% E.A.)` : ''}`
          )
          .join('\n')
      : '  - Sin cuentas bancarias configuradas aún';

  const cajitasLines =
    cajitas.length > 0
      ? cajitas
          .map((c) => {
            const extraReserve =
              c.cajitaType === 'CREDIT_CARD_RESERVE'
                ? ` [Corte actual: ${formatCop(c.reservedCurrentStatement ?? c.balance)} | Próx. corte: ${formatCop(c.reservedNextStatement || 0)}]`
                : '';
            const statusFlag = c.isPaid ? ' (Cubierta)' : '';
            return `  - ${c.name} [${c.cajitaType}]${statusFlag}: ${formatCop(c.balance)}${
              c.goalTarget || c.monthlyTarget ? ` / Meta ${formatCop(c.goalTarget || c.monthlyTarget || 0)}` : ''
            }${extraReserve}`;
          })
          .join('\n')
      : '  - Sin cajitas activas';

  const debtsLines =
    debts.length > 0
      ? debts
          .map(
            (d) =>
              `  - ${d.name}: Saldo ${formatCop(d.remainingBalance)} | Cuota ${formatCop(d.monthlyQuota)}/m | Tasa ${d.interestRateMv ?? 0}% M.V.`
          )
          .join('\n')
      : '  - Sin deudas estructurales activas';

  const cardsLines =
    cards.length > 0
      ? cards
          .map(
            (c) =>
              `  - ${c.alias} (${c.bankName} •••• ${c.last4}): Deuda ${formatCop(c.totalDebt)} | Mínimo actual ${formatCop(
                c.statements?.[0]?.minimumPayment ?? c.minimumPayment
              )} | Corte día ${c.cutDay} / Pago día ${c.payDay}`
          )
          .join('\n')
      : '  - Sin tarjetas de crédito registradas';

  const nextStatusLabel =
    nextMonth.status === 'SURPLUS'
      ? 'SUPERÁVIT'
      : nextMonth.status === 'TIGHT'
      ? 'AJUSTADO'
      : 'DÉFICIT';

  return `### REPORTE FINANCIERO INTEGRAL v4 (MODELO CAJITAS) — ${state.appTitle}
**Fecha de corte:** ${dateStr} | **Mes activo:** ${state.currentMonthLabel || getMonthLabelFromDate(0, state.activeMonthKey)}
**Moneda:** COP (Pesos Colombianos)

---

#### 1. LIQUIDEZ EN CUENTAS Y CAJITAS (PRESUPUESTO BASE CERO)
- **Saldo Líquido Total en Cuentas:** ${formatCop(totalLiquid)}
- **Disponible Sin Asignar:** ${formatCop(state.unassignedBalance || 0)}
${accountsLines}
- **Cajitas Activas:**
${cajitasLines}

---

#### 2. FLUJO DEL MES ACTUAL (${state.currentMonthLabel || getMonthLabelFromDate(0, state.activeMonthKey)})
- **Ingresos Totales:** ${formatCop(current.totalIncome)}
- **Presupuesto Mensual Total (Fijos + Cuotas + Tarjetas + Eventos + Bolsillo):** ${formatCop(totalMonthlyBudget)}
- **Pendiente Real por Fondear en Cajitas/Tarjetas este mes:** ${formatCop(pendingToFundCajitas)}
- **Gastos Fijos Activos:** ${formatCop(totalFixedBudget)}
- **Cuotas Obligatorias de Deudas:** ${formatCop(obligatoryDebtQuotas)}${
    extraDebtPayments > 0 ? ` (+ ${formatCop(extraDebtPayments)} en abonos extra)` : ''
  }
- **Pago Tarjetas:** ${formatCop(current.nuPayment)}
- **Eventos Especiales:** ${formatCop(current.specialExpensesTotal)}
- **Dinero Libre Resultante:** ${formatCop(current.netFreeMoney)} (Meta bolsillo: ${formatCop(current.targetBuffer)})
- **Estado:** ${current.statusBadgeText}

---

#### 3. TARJETAS, DEUDAS Y COSTO FINANCIERO
- **Peso de tus deudas (DTI):** ${health.dtiPct}%
- **Costo Mensual en Intereses:** ${formatCop(health.monthlyInterestCost)}/mes (~${formatCop(health.annualInterestCost)}/año)
- **Deudas Activas:**
${debtsLines}
- **Tarjetas de Crédito:**
${cardsLines}
- **Horizonte a $0 (Estrategia actual):** Deudas en ${payoff.targetMonthsToZero} ${
    payoff.targetMonthsToZero === 1 ? 'mes' : 'meses'
  } (${payoff.targetPayoffMonthName}) | Tarjetas en ${payoff.nuMonthsToZero} ${
    payoff.nuMonthsToZero === 1 ? 'mes' : 'meses'
  } (${payoff.cardsPayoffMonthName})

---

#### 4. RADAR PRÓXIMO MES (${nextMonth.monthLabel} — Alineado con Futuro 12m)
- **Ingresos Proyectados:** ${formatCop(nextMonth.projectedIncome)}
- **Fijos + Provisiones + Bolsillo:** ${formatCop(nextMonth.fixedAndSinkingAndPocket)}
- **Tarjetas Proyectadas:** ${formatCop(nextMonth.cardStatementsTotal)}
- **Cuotas de Deudas:** ${formatCop(nextMonth.debtQuotasTotal)}
- **Eventos Especiales:** ${formatCop(nextMonth.specialEventsTotal)}
- **Diagnóstico:** ${nextStatusLabel}
- **Balance Neto Proyectado:** ${nextMonth.netBalance >= 0 ? `+${formatCop(nextMonth.netBalance)}` : formatCop(nextMonth.netBalance)}`;
}
