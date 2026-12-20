'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { Plus, Trash2, Wallet, Coffee } from 'lucide-react';

export function PocketTracker() {
  const { state, addPocketExpense, deletePocketExpense } = useFinance();
  const current = calculateCurrentMonth(state);

  const [desc, setDesc] = useState('');
  const [amt, setAmt] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim() || !amt) return;
    addPocketExpense(desc.trim(), parseFloat(amt), 'MANUAL');
    setDesc('');
    setAmt('');
  };

  const percentSpent = Math.min(100, (current.pocketSpent / current.targetBuffer) * 100);

  return (
    <div className="bg-[var(--surface-raised)] rounded-[24px] p-6 sm:p-8 border border-[var(--border-primary)] space-y-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-[var(--border-primary)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--accent-blue)]">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
              Bolsillo para gastos personales ({formatCop(current.targetBuffer)})
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Tu margen mensual para salidas, antojos y comidas fuera
            </p>
          </div>
        </div>

        <div className="text-right font-mono">
          <span className="text-xs text-[var(--text-secondary)] block">Disponible Hoy</span>
          <span className="text-xl font-bold text-[#00F5A0] drop-shadow-[0_0_8px_rgba(0,245,160,0.4)]">
            {formatCop(current.pocketAvailable)}
          </span>
        </div>
      </div>

      {/* Barra de Progreso con Gradiente */}
      <div>
        <div className="flex justify-between text-xs font-mono text-[var(--text-secondary)] mb-2">
          <span>Gastado: {formatCop(current.pocketSpent)} ({percentSpent.toFixed(0)}%)</span>
          <span>Presupuesto: {formatCop(current.targetBuffer)}</span>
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

      {/* Formulario Rápido para Anotar Gasto Diario */}
      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          type="text"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="ej. Almuerzo, Café, Salida"
          className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] text-xs focus:border-[var(--accent-blue)] transition-colors"
        />
        <input
          type="number"
          value={amt}
          onChange={(e) => setAmt(e.target.value)}
          placeholder="$ Valor"
          className="w-28 px-4 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] placeholder-[var(--text-tertiary)] font-mono text-xs focus:border-[var(--accent-blue)] transition-colors"
        />
        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-1.5 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden sm:inline">Anotar</span>
        </button>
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
              <div className="flex items-center gap-2">
                <Coffee className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <span className="text-[var(--text-primary)] font-medium">{p.description}</span>
                {p.source && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--border-primary)] text-[var(--text-secondary)]">
                    {p.source}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-semibold text-[var(--text-primary)]">
                  -{formatCop(p.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => deletePocketExpense(p.id)}
                  title="Eliminar gasto"
                  className="text-[var(--text-tertiary)] hover:text-[#E61E49] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
