'use client';

import React from 'react';
import { useFinance } from '@/context/FinanceContext';
import { generatePayoffSchedule, formatCop } from '@/domain/financialEngine';
import { TrendingDown, CheckCircle2, Flame } from 'lucide-react';

export function DebtLiquidationTable() {
  const { state } = useFinance();
  const schedule = generatePayoffSchedule(state);

  // Puntos para curva SVG de extinción de deuda del celular
  const initialCell = Math.max(state.debts.cellCurrentBalance || 2000000, 1);
  const svgWidth = 500;
  const svgHeight = 90;
  const points = schedule.rows.map((r, i) => {
    const x = (i / (schedule.rows.length - 1)) * (svgWidth - 40) + 20;
    const y = svgHeight - (r.cellEndingBalance / initialCell) * (svgHeight - 30) - 15;
    return `${x},${y}`;
  }).join(' ');

  return (
    <section className="py-12 border-b border-[var(--border-primary)] bg-[var(--surface-base)]">
      <div className="max-w-[1200px] mx-auto px-6 space-y-8">
        
        {/* Cabecera */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Plan para liquidar deudas
              </span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/40 font-medium flex items-center gap-1">
                <Flame className="w-3 h-3" /> Abonos acelerados
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              Calendario proyectado a deuda $0
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl mt-1 leading-relaxed">
              Proyección de tus compromisos mes a mes con el abono de $800.000 en Noviembre y el excedente de prima en Diciembre para liquidar el celular.
            </p>
          </div>

          {/* Badges de Metas */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] px-4 py-2.5 shadow-sm">
              <div className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#00A87E]" />
                Celular Liquidado en:
              </div>
              <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-0.5">
                {schedule.cellMonthsToZero} Meses <span className="text-xs text-[#00A87E] font-normal">(Ene-Feb 2027)</span>
              </div>
            </div>

            <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] px-4 py-2.5 shadow-sm">
              <div className="text-[10px] uppercase font-mono tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--accent-blue)]" />
                Nu Amortizado en:
              </div>
              <div className="text-sm font-mono font-bold text-[var(--text-primary)] mt-0.5">
                {schedule.nuMonthsToZero} Meses <span className="text-xs text-[var(--accent-blue)] font-normal">(Mayo 2027)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mini Curva Visual de Desendeudamiento Celular */}
        <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-1">
            <h4 className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <TrendingDown className="w-4 h-4 text-[#00A87E]" />
              Curva de Liquidación de Deuda Celular ({formatCop(state.debts.cellCurrentBalance)} al {state.debts.cellRateMv}% M.V.)
            </h4>
            <p className="text-xs text-[var(--text-secondary)] max-w-md">
              Abonando los $800k en Noviembre y ~$1.28M con la Prima de Diciembre, el capital baja de $3M a $0 en solo 3 meses, ahorrando más de $350.000 en intereses.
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
                const x = (i / (schedule.rows.length - 1)) * (svgWidth - 40) + 20;
                const y = svgHeight - (r.cellEndingBalance / initialCell) * (svgHeight - 30) - 15;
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
              <span>Nov $3.0M</span>
              <span>Dic $2.0M</span>
              <span>Ene $750k</span>
              <span className="text-[#00A87E] font-bold">Feb $0</span>
            </div>
          </div>
        </div>

        {/* MÓVIL: Tarjetas Multi-Mes */}
        <div className="md:hidden space-y-3">
          {schedule.rows.map((row, idx) => {
            const isCurrentMonth = idx === 0;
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
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Pago Nu</span>
                    <span className="font-semibold text-[var(--text-primary)]">{formatCop(row.nuPayment)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Pago Celular</span>
                    <span className="font-semibold text-[#00A87E]">{formatCop(row.cellPayment)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Saldo Celular</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {row.isCellPaidOff ? '$0 (Pagado)' : formatCop(row.cellEndingBalance)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[var(--text-tertiary)] block">Saldo Nu</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {row.isNuPaidOff ? '$0 (Pagado)' : formatCop(row.nuEndingBalance)}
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
                  <th className="py-3.5 px-4 text-right">Pago Nu</th>
                  <th className="py-3.5 px-4 text-right">Pago Celular (Cuota+Abono)</th>
                  <th className="py-3.5 px-4 text-right">Eventos / Extras</th>
                  <th className="py-3.5 px-4 text-center">Bolsillo $800k</th>
                  <th className="py-3.5 px-4 text-right">Saldo Celular</th>
                  <th className="py-3.5 px-4 text-right">Saldo Nu Restante</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-primary)]">
                {schedule.rows.map((row, idx) => {
                  const isCurrentMonth = idx === 0;

                  return (
                    <tr
                      key={row.monthName}
                      className={`hover:bg-white/[0.02] transition-colors ${
                        isCurrentMonth ? 'bg-[var(--accent-blue-soft)]/20' : ''
                      }`}
                    >
                      {/* Mes */}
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

                      {/* Ingresos */}
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[var(--text-primary)]">
                        {formatCop(row.income)}
                      </td>

                      {/* Fijos */}
                      <td className="py-3.5 px-4 text-right font-mono text-[var(--text-secondary)]">
                        {formatCop(row.fixedExpenses)}
                      </td>

                      {/* Pago Nu */}
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[var(--text-primary)]">
                        {formatCop(row.nuPayment)}
                      </td>

                      {/* Celular */}
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-[#00A87E]">
                        {formatCop(row.cellPayment)}
                      </td>

                      {/* Eventos */}
                      <td className="py-3.5 px-4 text-right font-mono text-[var(--text-secondary)]">
                        {row.specialEvents > 0 ? formatCop(row.specialEvents) : '—'}
                      </td>

                      {/* Bolsillo */}
                      <td className="py-3.5 px-4 text-center font-mono">
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[#00A87E] border border-[#00A87E]/30 font-medium text-[11px]">
                          {formatCop(row.pocketBuffer)}
                        </span>
                      </td>

                      {/* Saldo Celular */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold">
                        {row.isCellPaidOff ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#00A87E]/15 text-[#00A87E] border border-[#00A87E]/30 text-xs">
                            <CheckCircle2 className="w-3.5 h-3.5" /> $0 LIQUIDADO
                          </span>
                        ) : (
                          <span className="text-[var(--text-primary)]">
                            {formatCop(row.cellEndingBalance)}
                          </span>
                        )}
                      </td>

                      {/* Saldo Nu Restante */}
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
