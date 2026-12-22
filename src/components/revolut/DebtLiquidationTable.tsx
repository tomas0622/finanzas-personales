'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import {
  generatePayoffSchedule,
  getConsolidatedCards,
  getConsolidatedDebts,
  formatCop,
} from '@/domain/financialEngine';
import { TrendingDown, CheckCircle2, Flame, Target } from 'lucide-react';

export function DebtLiquidationTable() {
  const { state } = useFinance();
  const activeDebts = getConsolidatedDebts(state).filter(
    (d) => d.isActive && (d.remainingBalance || 0) > 0
  );
  const cardsWithDebt = getConsolidatedCards(state).filter((c) => (c.totalDebt || 0) > 0);

  const [targetDebtId, setTargetDebtId] = useState<string>('AUTO_AVALANCHE');
  const schedule = generatePayoffSchedule(state, { targetDebtId });

  const initialTarget = Math.max(schedule.targetInitialBalance, 1);
  const svgWidth = 500;
  const svgHeight = 90;
  const rowCount = Math.max(schedule.rows.length, 1);
  const points = schedule.rows
    .map((r, i) => {
      const x = rowCount > 1 ? (i / (rowCount - 1)) * (svgWidth - 40) + 20 : svgWidth / 2;
      const bal = r.targetEndingBalance ?? r.cellEndingBalance;
      const y = svgHeight - (bal / initialTarget) * (svgHeight - 30) - 15;
      return `${x},${y}`;
    })
    .join(' ');

  const monthsSaved = Math.max(0, schedule.targetMinOnlyMonthsToZero - schedule.targetMonthsToZero);
  const bufferLabel = formatCop(state.targetMonthlyBuffer || 0);

  return (
    <section className="py-6 sm:py-10 bg-[var(--surface-base)]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Cabecera + Selector de Deuda Objetivo */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Plan sugerido de liquidación
              </span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/40 font-medium flex items-center gap-1">
                <Flame className="w-3 h-3" /> Cascada con excedente
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Calendario proyectado a deuda $0
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              Escoge qué deuda puntual quieres atacar primero con tu excedente mensual (protegiendo tu bolsillo de {bufferLabel}), o usa una estrategia automática.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <label className="flex items-center gap-2 px-3.5 min-h-[42px] rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs">
              <Target className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
              <span className="text-[var(--text-secondary)] whitespace-nowrap">Priorizar:</span>
              <select
                value={targetDebtId}
                onChange={(e) => setTargetDebtId(e.target.value)}
                className="bg-transparent font-semibold text-[var(--text-primary)] focus:outline-none min-w-[160px]"
              >
                <option value="AUTO_AVALANCHE">Avalancha (Mayor tasa primero)</option>
                <option value="AUTO_SNOWBALL">Bola de nieve (Menor saldo primero)</option>
                {activeDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({formatCop(d.remainingBalance)})
                  </option>
                ))}
                {cardsWithDebt.map((c) => (
                  <option key={`card:${c.id}`} value={`card:${c.id}`}>
                    Tarjeta {c.alias || c.bankName} ({formatCop(c.totalDebt)})
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Badges dinámicos de metas */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] px-4 py-3 shadow-sm">
            <div className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#00A87E]" />
              Objetivo ({schedule.targetName}) liquidado en:
            </div>
            <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-0.5">
              {schedule.targetInitialBalance <= 0
                ? 'Sin saldo pendiente'
                : `${schedule.targetMonthsToZero} ${schedule.targetMonthsToZero === 1 ? 'Mes' : 'Meses'}`}{' '}
              {schedule.targetInitialBalance > 0 && (
                <span className="text-xs text-[#00A87E] font-normal">
                  ({schedule.targetPayoffMonthName})
                </span>
              )}
            </div>
          </div>

          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] px-4 py-3 shadow-sm">
            <div className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--accent-blue)]" />
              Tarjetas amortizadas en:
            </div>
            <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-0.5">
              {cardsWithDebt.length === 0
                ? 'Sin saldo en tarjetas'
                : `${schedule.nuMonthsToZero} ${schedule.nuMonthsToZero === 1 ? 'Mes' : 'Meses'}`}{' '}
              {cardsWithDebt.length > 0 && (
                <span className="text-xs text-[var(--accent-blue)] font-normal">
                  ({schedule.cardsPayoffMonthName})
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Curva dinámica de desendeudamiento de la deuda seleccionada */}
        <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-5 sm:p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5">
            <h4 className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[#00A87E]" />
              Curva de Liquidación: {schedule.targetName} ({formatCop(schedule.targetInitialBalance)} al {schedule.targetRateMv}% M.V.)
            </h4>
            <p className="text-xs text-[var(--text-secondary)] max-w-md leading-relaxed">
              {schedule.targetInitialBalance <= 0
                ? 'No tienes saldo pendiente en la deuda seleccionada.'
                : monthsSaved > 0 || schedule.targetInterestSaved > 0
                ? `Dirigiendo tu excedente a ${schedule.targetName}, bajas el saldo a $0 en ${schedule.targetMonthsToZero} ${schedule.targetMonthsToZero === 1 ? 'mes' : 'meses'} (ahorras ${monthsSaved} ${monthsSaved === 1 ? 'mes' : 'meses'} y ~${formatCop(schedule.targetInterestSaved)} en intereses frente a pagar solo la cuota).`
                : `Con tus cuotas y flujo actual, ${schedule.targetName} se amortiza en ${schedule.targetMonthsToZero} ${schedule.targetMonthsToZero === 1 ? 'mes' : 'meses'}.`}
            </p>
          </div>

          <div className="w-full md:w-[380px] bg-[var(--surface-sunken)] rounded-2xl p-2.5 border border-[var(--border-primary)]">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-16 overflow-visible">
              <polyline
                fill="none"
                stroke="#00A87E"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
              {schedule.rows.map((r, i) => {
                const x = rowCount > 1 ? (i / (rowCount - 1)) * (svgWidth - 40) + 20 : svgWidth / 2;
                const bal = r.targetEndingBalance ?? r.cellEndingBalance;
                const y = svgHeight - (bal / initialTarget) * (svgHeight - 30) - 15;
                return (
                  <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r="4.5"
                    className="fill-[var(--surface-base)] stroke-[#00A87E] stroke-[2.5]"
                  />
                );
              })}
            </svg>
            <div className="flex justify-between text-[9px] font-mono text-[var(--text-tertiary)] px-2 pt-1">
              {schedule.rows.slice(0, 4).map((r) => {
                const bal = r.targetEndingBalance ?? r.cellEndingBalance;
                const shortMonth = r.monthName.split(' ')[0].slice(0, 3);
                const shortBal =
                  bal === 0
                    ? '$0'
                    : bal >= 1_000_000
                    ? `$${(bal / 1_000_000).toFixed(1)}M`
                    : `$${Math.round(bal / 1_000)}k`;
                return (
                  <span key={r.monthName} className={bal === 0 ? 'text-[#00A87E] font-bold' : ''}>
                    {shortMonth} {shortBal}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        {/* MÓVIL: Tarjetas Multi-Mes */}
        <div className="md:hidden space-y-3">
          {schedule.rows.map((row, idx) => {
            const isCurrentMonth = idx === 0;
            const targetBal = row.targetEndingBalance ?? row.cellEndingBalance;
            const targetPaid = row.isTargetPaidOff ?? row.isCellPaidOff;
            return (
              <div
                key={row.monthName}
                className={`bg-[var(--surface-raised)] border rounded-[20px] p-4 space-y-3 shadow-sm ${
                  isCurrentMonth ? 'border-[var(--accent-blue)]' : 'border-[var(--border-primary)]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">{row.monthName}</span>
                    {isCurrentMonth && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[#00A87E] font-bold">
                        Actual
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-[var(--text-secondary)] tabular-nums">
                    Ingresos: {formatCop(row.income)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums pt-2 border-t border-[var(--border-primary)]">
                  <div>
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Pago Tarjetas</span>
                    <span className="font-semibold text-[var(--text-primary)]">{formatCop(row.nuPayment)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Abono Objetivo</span>
                    <span className="font-semibold text-[#00A87E]">{formatCop(row.targetPayment ?? row.cellPayment)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Saldo {schedule.targetName}</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {targetPaid ? '$0 (Liquidado)' : formatCop(targetBal)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Saldo Tarjetas</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {row.isNuPaidOff ? '$0 (Liquidado)' : formatCop(row.nuEndingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ESCRITORIO: Tabla Multi-Mes */}
        <div className="hidden md:block bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-sunken)] text-[var(--text-secondary)] font-mono text-[10px] uppercase tracking-wider">
                  <th className="py-3.5 px-4">Mes</th>
                  <th className="py-3.5 px-4 text-right">Ingresos</th>
                  <th className="py-3.5 px-4 text-right">Fijos Activos</th>
                  <th className="py-3.5 px-4 text-right">Pago Tarjetas</th>
                  <th className="py-3.5 px-4 text-right">Pago Deudas (Cuota+Abono)</th>
                  <th className="py-3.5 px-4 text-right">Eventos</th>
                  <th className="py-3.5 px-4 text-center">Bolsillo ({bufferLabel})</th>
                  <th className="py-3.5 px-4 text-right">Saldo {schedule.targetName}</th>
                  <th className="py-3.5 px-4 text-right">Saldo Tarjetas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-primary)]">
                {schedule.rows.map((row, idx) => {
                  const isCurrentMonth = idx === 0;
                  const targetBal = row.targetEndingBalance ?? row.cellEndingBalance;
                  const targetPaid = row.isTargetPaidOff ?? row.isCellPaidOff;

                  return (
                    <tr
                      key={row.monthName}
                      className={`hover:bg-white/[0.02] transition-colors ${
                        isCurrentMonth ? 'bg-[var(--accent-blue-soft)]/20' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--text-primary)] block">
                            {row.monthName}
                          </span>
                          {isCurrentMonth && (
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--accent-teal-soft)] text-[#00A87E] font-bold">
                              Actual
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[var(--text-primary)]">
                        {formatCop(row.income)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-[var(--text-secondary)]">
                        {formatCop(row.fixedExpenses)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[var(--text-primary)]">
                        {formatCop(row.nuPayment)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[#00A87E]">
                        {formatCop(row.cellPayment)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-[var(--text-secondary)]">
                        {row.specialEvents > 0 ? formatCop(row.specialEvents) : '—'}
                      </td>

                      <td className="py-3.5 px-4 text-center font-mono">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[#00A87E] border border-[#00A87E]/30 font-medium text-[11px]">
                          {formatCop(row.pocketBuffer)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        {targetPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#00A87E]/15 text-[#00A87E] border border-[#00A87E]/30 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> $0 LIQUIDADO
                          </span>
                        ) : (
                          <span className="text-[var(--text-primary)]">
                            {formatCop(targetBal)}
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        {row.isNuPaidOff ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> $0 LIQUIDADO
                          </span>
                        ) : (
                          <span className="text-[var(--text-secondary)]">
                            {formatCop(row.nuEndingBalance)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
