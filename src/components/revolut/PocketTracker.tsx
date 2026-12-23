'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { Plus, Trash2, Wallet, Coffee, Pencil, Check } from 'lucide-react';

export function PocketTracker() {
  const { state, addPocketExpense, deletePocketExpense, togglePocketReimbursable, updateTargetBuffer } = useFinance();
  const current = calculateCurrentMonth(state);

  const now = new Date();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(1, lastDayOfMonth - now.getDate() + 1);
  const dailySafeBudget = Math.round(current.pocketAvailable / daysRemaining);

  const [desc, setDesc] = useState('');
  const [amt, setAmt] = useState('');
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(state.targetMonthlyBuffer.toString());
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0, Math.round(parseFloat(goalInput) || 0));
    updateTargetBuffer(val);
    setIsEditingGoal(false);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim() || !amt) return;
    addPocketExpense(desc.trim(), parseFloat(amt), 'MANUAL');
    setDesc('');
    setAmt('');
  };

  const realPocketCap = Math.min(current.targetBuffer, Math.max(0, current.netFreeMoney));
  const percentSpent =
    realPocketCap > 0
      ? Math.min(100, (current.pocketSpent / realPocketCap) * 100)
      : 0;

  return (
    <div className="bg-[var(--surface-raised)] rounded-[24px] p-4 sm:p-8 border border-[var(--border-primary)] space-y-5 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-[var(--border-primary)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--accent-blue)]">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
                Bolsillo personal (Meta: {formatCop(current.targetBuffer)})
              </h3>
              {!isEditingGoal && (
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput(current.targetBuffer.toString());
                    setIsEditingGoal(true);
                  }}
                  className="px-2 py-0.5 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] border border-[var(--border-primary)] text-[11px] font-medium text-[var(--accent-blue)] inline-flex items-center gap-1 transition-colors"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Cambiar</span>
                </button>
              )}
            </div>

            {isEditingGoal && (
              <form onSubmit={handleSaveGoal} className="flex items-center gap-1.5 mt-2">
                <input
                  type="number"
                  inputMode="numeric"
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  placeholder="Ej. 900000"
                  className="w-36 min-h-[36px] px-2.5 py-1 rounded-xl bg-[var(--surface-sunken)] border border-[var(--accent-blue)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
                />
                <button
                  type="submit"
                  className="min-h-[36px] px-3 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingGoal(false)}
                  className="min-h-[36px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)]"
                >
                  Cancelar
                </button>
              </form>
            )}

            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {current.netFreeMoney >= current.targetBuffer
                ? `Cumples la meta: tienes ${formatCop(current.targetBuffer)} libres + ${formatCop(current.marginVsBuffer)} de margen extra.`
                : current.netFreeMoney > 0
                ? `Según tu flujo real, solo alcanzas ${formatCop(realPocketCap)} de los ${formatCop(current.targetBuffer)} deseados.`
                : 'Sin dinero libre disponible este mes para gastos personales.'}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right font-mono">
          <span className="text-xs text-[var(--text-secondary)] block">Disponible real hoy</span>
          <span
            className={`text-xl font-bold tabular-nums ${
              current.pocketAvailable > 0 ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-rose)]'
            }`}
          >
            {formatCop(current.pocketAvailable)}
          </span>
        </div>
      </div>

      {/* Barra de Progreso */}
      <div>
        <div className="flex justify-between text-xs font-mono text-[var(--text-secondary)] mb-2 flex-wrap gap-1">
          <span>Gastado: {formatCop(current.pocketSpent)} ({percentSpent.toFixed(0)}%)</span>
          <span>
            Ritmo sugerido: <strong className="text-[var(--text-primary)]">{formatCop(dailySafeBudget)}/día</strong> ({daysRemaining}d) · Tope: {formatCop(realPocketCap)}
          </span>
        </div>
        <div className="w-full h-3 bg-[var(--surface-sunken)] rounded-full overflow-hidden border border-[var(--border-primary)] p-0.5">
          <div
            style={{ width: `${percentSpent}%` }}
            className={`h-full transition-all duration-500 rounded-full ${
              percentSpent > 85 ? 'bg-[#E61E49]' : percentSpent > 50 ? 'bg-[#F59E0B]' : 'bg-[#00A87E]'
            }`}
          />
        </div>
      </div>

      {/* Formulario Rápido para Anotar Gasto Diario (responsivo sin desborde en iOS) */}
      <form onSubmit={handleAdd} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="ej. Almuerzo, Café, Salida"
          className="w-full min-w-0 sm:flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] text-base sm:text-xs focus:border-[var(--accent-blue)] transition-colors"
        />
        <div className="flex gap-2 shrink-0">
          <input
            type="number"
            inputMode="numeric"
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            placeholder="$ Valor"
            className="flex-1 min-w-0 sm:w-28 sm:flex-none min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] font-mono text-base sm:text-xs focus:border-[var(--accent-blue)] transition-colors"
          />
          <button
            type="submit"
            aria-label="Anotar gasto"
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-1.5 shadow-sm shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Anotar</span>
          </button>
        </div>
      </form>

      {/* Lista de Gastos Sueltos Registrados */}
      <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
        {state.pocketExpenses.length === 0 ? (
          <p className="text-xs text-[var(--text-tertiary)] text-center py-4 font-mono">
            No has registrado gastos sueltos hoy. Tienes tus {formatCop(current.targetBuffer)} intactos.
          </p>
        ) : (
          state.pocketExpenses.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs hover:border-[var(--border-active)] transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <Coffee className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                <span className={`font-medium truncate ${p.isReimbursable ? 'line-through text-[var(--text-tertiary)]' : 'text-[var(--text-primary)]'}`}>
                  {p.description}
                </span>
                {p.source && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--border-primary)] text-[var(--text-secondary)]">
                    {p.cardName ? `${p.cardName}` : p.source}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => togglePocketReimbursable(p.id)}
                  title="Marcar como reembolsable (no resta del bolsillo)"
                  className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors ${
                    p.isReimbursable
                      ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/30'
                      : 'bg-[var(--surface-raised)] text-[var(--text-tertiary)] border-[var(--border-primary)]'
                  }`}
                >
                  {p.isReimbursable ? 'Reembolsable' : 'Propio'}
                </button>
                <span className={`font-mono font-semibold ${p.isReimbursable ? 'text-[var(--text-tertiary)] line-through' : 'text-[var(--text-primary)]'}`}>
                  -{formatCop(p.amount)}
                </span>
                {confirmDeleteId === p.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        deletePocketExpense(p.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 rounded-full text-[10px] font-semibold bg-[var(--accent-rose)] text-white"
                    >
                      ¿Borrar?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 rounded-full text-[10px] bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-secondary)]"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(p.id)}
                    title="Eliminar gasto"
                    className="text-[var(--text-tertiary)] hover:text-[#E61E49] transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
