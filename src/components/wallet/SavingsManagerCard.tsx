'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { getConsolidatedDebts, formatCop } from '@/domain/financialEngine';
import { PiggyBank, ArrowRight, CheckCircle2, Plus } from 'lucide-react';

export function SavingsManagerCard() {
  const { state, updateIncome, updateNextMonthSavings, applySavingsToDebt } = useFinance();
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const totalSavings = (state.incomes.savingsNov || 0) + (state.incomes.savingsDic || 0);

  const [addAmount, setAddAmount] = useState('');
  const [selectedDebtId, setSelectedDebtId] = useState<string>(debts[0]?.id || '');
  const [payAmount, setPayAmount] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const targetDebt = debts.find((d) => d.id === selectedDebtId) || debts[0];

  const handleAddSavings = (val: number) => {
    const clean = Math.max(0, Math.round(val));
    if (clean <= 0) return;
    updateNextMonthSavings((state.incomes.savingsDic || 0) + clean);
    setAddAmount('');
    setFeedback(`+${formatCop(clean)} sumados a tus ahorros.`);
    setTimeout(() => setFeedback(null), 2600);
  };

  const handlePayDebtFromSavings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetDebt) return;
    const val = Math.min(totalSavings, Math.max(0, Math.round(parseFloat(payAmount) || 0)));
    if (val <= 0) return;
    applySavingsToDebt(targetDebt.id, val);
    setPayAmount('');
    setFeedback(`Abonaste ${formatCop(val)} de tus ahorros a "${targetDebt.name}".`);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div
      style={{ boxShadow: 'var(--card-shadow)' }}
      className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-8 border border-[var(--border-primary)] space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-primary)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] flex items-center justify-center shrink-0">
            <PiggyBank className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Ahorros y Abono a Deudas
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Registra tus ahorros disponibles y destínalos directamente a bajar el saldo de una deuda
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right font-mono">
          <span className="text-[11px] text-[var(--text-secondary)] block">Ahorros disponibles</span>
          <span className="text-xl font-bold text-[var(--accent-teal)] tabular-nums">
            {formatCop(totalSavings)}
          </span>
        </div>
      </div>

      {/* Sumar ahorros rápidos */}
      <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)] space-y-3">
        <span className="text-xs font-semibold text-[var(--text-primary)] block">
          1. Sumar dinero a tus ahorros
        </span>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="number"
            inputMode="numeric"
            value={addAmount}
            onChange={(e) => setAddAmount(e.target.value)}
            placeholder="Monto a ahorrar (COP)"
            className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleAddSavings(parseFloat(addAmount) || 0)}
              disabled={!addAmount || parseFloat(addAmount) <= 0}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Sumar</span>
            </button>
            {totalSavings > 0 && (
              <button
                type="button"
                onClick={() => {
                  updateIncome('savingsNov', 0);
                  updateNextMonthSavings(0);
                }}
                className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)]"
              >
                Reiniciar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Destinar ahorros a una deuda */}
      <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)] space-y-3">
        <span className="text-xs font-semibold text-[var(--text-primary)] block">
          2. Destinar ahorros para abonar a una deuda
        </span>

        {debts.length === 0 ? (
          <p className="text-xs text-[var(--text-tertiary)]">
            No tienes deudas registradas. Si agregas una en &quot;Editar deudas&quot;, podrás abonarle desde aquí.
          </p>
        ) : totalSavings <= 0 ? (
          <p className="text-xs text-[var(--text-tertiary)]">
            Suma un ahorro arriba primero para poder destinarlo a una deuda.
          </p>
        ) : (
          <form onSubmit={handlePayDebtFromSavings} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={targetDebt?.id || ''}
              onChange={(e) => setSelectedDebtId(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
            >
              {debts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (Saldo: {formatCop(d.remainingBalance)})
                </option>
              ))}
            </select>

            <input
              type="number"
              inputMode="numeric"
              max={totalSavings}
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              placeholder={`Máx ${formatCop(totalSavings)}`}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
            />

            <button
              type="submit"
              disabled={!payAmount || parseFloat(payAmount) <= 0}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--accent-teal)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <span>Abonar a deuda</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-xs font-medium text-[var(--accent-teal)] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
    </div>
  );
}
