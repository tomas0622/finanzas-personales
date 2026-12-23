'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { DebtStrategyType, simulateDebtAccelerationV4 } from '@/domain/healthAndSimulators';
import { formatCop, getConsolidatedDebts } from '@/domain/financialEngine';
import { Flame, Sparkles, TrendingDown } from 'lucide-react';

export function DebtAcceleratorCard() {
  const { state } = useFinance();
  const [strategy, setStrategy] = useState<DebtStrategyType>('AVALANCHE');
  const [extraMonthly, setExtraMonthly] = useState('300000');
  const [oneTimeExtra, setOneTimeExtra] = useState('0');

  const debts = getConsolidatedDebts(state).filter((d) => d.isActive && d.remainingBalance > 0);
  const [targetDebtId, setTargetDebtId] = useState<string>(debts[0]?.id || '');

  const result = simulateDebtAccelerationV4(state, {
    strategy,
    extraMonthly: Math.max(0, Math.round(parseFloat(extraMonthly) || 0)),
    oneTimeExtra: Math.max(0, Math.round(parseFloat(oneTimeExtra) || 0)),
    targetDebtId: strategy === 'CUSTOM' ? targetDebtId : undefined,
  });

  return (
    <div
      style={{ boxShadow: 'var(--card-shadow)' }}
      className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-7 border border-[var(--border-primary)] space-y-5"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center shrink-0">
          <Flame className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            Acelerador de Deudas (Sandbox)
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Simula sin alterar tus datos reales cuánto tiempo e intereses ahorras combinando créditos y compras con interés.
          </p>
        </div>
      </div>

      {/* Estrategias */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'AVALANCHE', label: 'Avalancha (Mayor tasa)' },
            { id: 'SNOWBALL', label: 'Bola de nieve (Menor saldo)' },
            { id: 'CUSTOM', label: 'Elegir deuda' },
            { id: 'BASE', label: 'Solo cuotas mínimas' },
          ] as const
        ).map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStrategy(s.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
              strategy === s.id
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] border-transparent'
                : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)]'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] block mb-1">Abono extra mensual (COP)</span>
          <input
            type="number"
            inputMode="numeric"
            value={extraMonthly}
            onChange={(e) => setExtraMonthly(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono text-xs"
          />
        </div>
        <div>
          <span className="text-[11px] text-[var(--text-secondary)] block mb-1">Abono puntual este mes (ej. Prima)</span>
          <input
            type="number"
            inputMode="numeric"
            value={oneTimeExtra}
            onChange={(e) => setOneTimeExtra(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono text-xs"
          />
        </div>
      </div>

      {strategy === 'CUSTOM' && debts.length > 0 && (
        <select
          value={targetDebtId}
          onChange={(e) => setTargetDebtId(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
        >
          {debts.map((d) => (
            <option key={d.id} value={d.id}>
              Atacar primero: {d.name} ({formatCop(d.remainingBalance)} · {d.interestRateMv ?? 0}% M.V.)
            </option>
          ))}
        </select>
      )}

      {/* Resultados */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <span className="text-[10px] font-mono uppercase text-[var(--text-tertiary)] block">Libertad de deudas</span>
          <span className="text-base font-mono font-bold text-[var(--text-primary)] block mt-0.5">
            {result.strategyMonthsToZero} meses ({result.freedomDateLabel})
          </span>
          <span className="text-[11px] text-[var(--accent-teal)] block">
            {result.monthsSaved > 0 ? `Ahorras ${result.monthsSaved} meses` : 'Ruta base'}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <span className="text-[10px] font-mono uppercase text-[var(--text-tertiary)] block">Intereses ahorrados</span>
          <span className="text-base font-mono font-bold text-[var(--accent-teal)] block mt-0.5">
            {formatCop(result.interestSavedCop)}
          </span>
          <span className="text-[11px] text-[var(--text-secondary)] block">
            Total interés: {formatCop(result.strategyTotalInterest)}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <span className="text-[10px] font-mono uppercase text-[var(--text-tertiary)] block">Recomendación</span>
          <span className="text-[11px] text-[var(--text-primary)] leading-relaxed block mt-0.5">
            <Sparkles className="w-3 h-3 inline text-[var(--accent-blue)] mr-1" />
            {result.firstMonthRecommendation}
          </span>
        </div>
      </div>

      {/* Mini comparación de curva */}
      {result.curvePoints.length > 0 && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto pt-1 text-[10px] font-mono text-[var(--text-tertiary)]">
          <TrendingDown className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
          {result.curvePoints.map((pt) => (
            <div key={pt.monthLabel} className="px-2.5 py-1 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border-primary)] shrink-0">
              <span className="text-[var(--text-primary)] font-semibold">{pt.monthLabel}: </span>
              <span className="text-[var(--accent-teal)]">{formatCop(pt.strategyBalance)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
