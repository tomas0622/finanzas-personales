'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { projectFuture12Months } from '@/domain/healthAndSimulators';
import { formatCop } from '@/domain/financialEngine';
import { CalendarRange, SlidersHorizontal, Sparkles } from 'lucide-react';

export function Future12MView() {
  const { state } = useFinance();
  const [showScenario, setShowScenario] = useState(false);
  const [extraIncome, setExtraIncome] = useState('0');
  const [extraFixed, setExtraFixed] = useState('0');

  const rows = projectFuture12Months(state, {
    extraMonthlyIncome: Math.max(0, Math.round(parseFloat(extraIncome) || 0)),
    extraMonthlyFixedExpense: Math.max(0, Math.round(parseFloat(extraFixed) || 0)),
  });

  const deficitCount = rows.filter((r) => r.status === 'DEFICIT').length;

  return (
    <div
      style={{ boxShadow: 'var(--card-shadow)' }}
      className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-7 border border-[var(--border-primary)] space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Proyección Futuro (12 meses)
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Cruza ingresos, Cajitas fijas, tarjetas, cuotas de deudas, eventos y tu bolsillo meta mes a mes.{' '}
              {deficitCount > 0 ? `${deficitCount} mes(es) en riesgo de déficit.` : 'Flujo positivo en los próximos 12 meses.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowScenario((p) => !p)}
          className="min-h-[38px] px-3.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          <span>Simular escenario</span>
        </button>
      </div>

      {showScenario && (
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-accent)] space-y-3">
          <span className="text-xs font-semibold text-[var(--text-primary)] block">
            Simulador de escenario (no altera tus datos reales)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block mb-1">Aumento salarial / ingreso extra mensual</span>
              <input
                type="number"
                inputMode="numeric"
                value={extraIncome}
                onChange={(e) => setExtraIncome(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs tabular-nums"
              />
            </div>
            <div>
              <span className="text-[11px] text-[var(--text-secondary)] block mb-1">Nuevo gasto fijo o cuota mensual (ej. vehículo)</span>
              <input
                type="number"
                inputMode="numeric"
                value={extraFixed}
                onChange={(e) => setExtraFixed(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs tabular-nums"
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {rows.map((r) => (
          <div
            key={r.monthOffset}
            className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">{r.monthLabel}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    r.status === 'SURPLUS'
                      ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                      : r.status === 'TIGHT'
                      ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      : 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
                  }`}
                >
                  {r.status === 'SURPLUS' ? 'Superávit' : r.status === 'TIGHT' ? 'Ajustado' : 'Déficit'}
                </span>
              </div>

              <span
                className={`text-sm font-bold tabular-nums ${
                  r.netBalance < 0
                    ? 'text-[var(--accent-rose)]'
                    : r.netBalance < 200000
                    ? 'text-[var(--accent-amber)]'
                    : 'text-[var(--accent-teal)]'
                }`}
              >
                {r.netBalance >= 0 ? `+${formatCop(r.netBalance)}` : formatCop(r.netBalance)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] text-[var(--text-secondary)] tabular-nums">
              <span>Ingresos: {formatCop(r.projectedIncome)}</span>
              <span>Fijos + Bolsillo: {formatCop(r.fixedAndSinkingAndPocket)}</span>
              <span>Tarjetas: {formatCop(r.cardStatementsTotal)}</span>
              <span>Deudas: {formatCop(r.debtQuotasTotal)}</span>
              <span>Eventos: {r.specialEventsTotal > 0 ? formatCop(r.specialEventsTotal) : '$0'}</span>
            </div>

            {r.freedNotes.length > 0 && (
              <div className="text-[11px] text-[var(--accent-teal)] font-medium flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{r.freedNotes.join(' · ')}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
