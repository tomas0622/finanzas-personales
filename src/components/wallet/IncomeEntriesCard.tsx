'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { formatCop } from '@/domain/financialEngine';
import { TrendingUp, Clock, CheckCircle2, Trash2 } from 'lucide-react';

export function IncomeEntriesCard() {
  const { state, toggleIncomeEntryStatus, deleteIncomeEntry } = useFinance();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const entries = state.incomeEntries || [];

  if (entries.length === 0) return null;

  const receivedTotal = entries.filter((e) => e.status === 'RECEIVED').reduce((s, e) => s + e.amount, 0);
  const pendingTotal = entries.filter((e) => e.status === 'PENDING').reduce((s, e) => s + e.amount, 0);

  return (
    <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pb-4">
      <div
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="bg-[var(--surface-raised)] rounded-[22px] p-5 border border-[var(--border-primary)] space-y-3"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--accent-teal)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Ingresos adicionales y cuentas por cobrar ({entries.length})
            </h3>
          </div>
          <div className="text-xs font-mono text-[var(--text-secondary)]">
            Recibido: <strong className="text-[var(--accent-teal)]">{formatCop(receivedTotal)}</strong>
            {pendingTotal > 0 && (
              <>
                {' · '}Por cobrar: <strong className="text-[var(--accent-amber)]">{formatCop(pendingTotal)}</strong>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const isReceived = entry.status === 'RECEIVED';
            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-[var(--text-primary)] block truncate">{entry.description}</span>
                  <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                    {entry.date} · {entry.category}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleIncomeEntryStatus(entry.id)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border inline-flex items-center gap-1 ${
                      isReceived
                        ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/30'
                        : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/30'
                    }`}
                  >
                    {isReceived ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    <span>{isReceived ? 'Recibido' : 'Por cobrar'}</span>
                  </button>

                  <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                    +{formatCop(entry.amount)}
                  </span>

                  {confirmId === entry.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deleteIncomeEntry(entry.id);
                          setConfirmId(null);
                        }}
                        className="px-2 py-1 rounded-full text-[10px] font-semibold bg-[var(--accent-rose)] text-white"
                      >
                        ¿Borrar?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="px-2 py-1 rounded-full text-[10px] bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-secondary)]"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label="Eliminar ingreso"
                      onClick={() => setConfirmId(entry.id)}
                      className="text-[var(--text-tertiary)] hover:text-[var(--accent-rose)] p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
