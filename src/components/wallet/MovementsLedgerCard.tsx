'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { formatCop } from '@/domain/financialEngine';
import { History, ArrowDownLeft, ArrowUpRight, Sparkles, ShieldCheck, Trash2 } from 'lucide-react';

type FilterKind = 'ALL' | 'EXPENSE' | 'INCOME' | 'PAYMENT' | 'EVENT';

interface LedgerRow {
  id: string;
  rawId: string;
  kind: Exclude<FilterKind, 'ALL'>;
  title: string;
  subtitle: string;
  date: string;
  amount: number;
  sign: '+' | '-';
  badge: string;
}

export function MovementsLedgerCard() {
  const {
    state,
    deletePocketExpense,
    deleteIncomeEntry,
    deleteDebtPayment,
    deleteCustomSpecialExpense,
  } = useFinance();

  const [filter, setFilter] = useState<FilterKind>('ALL');
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const rows: LedgerRow[] = [
    ...(state.pocketExpenses || []).map((p) => ({
      id: `exp-${p.id}`,
      rawId: p.id,
      kind: 'EXPENSE' as const,
      title: p.description,
      subtitle: p.isReimbursable ? 'Reembolsable (no resta)' : p.cardName ? `Tarjeta ${p.cardName}` : 'Bolsillo mensual',
      date: p.date || 'Hoy',
      amount: p.amount,
      sign: '-' as const,
      badge: p.source === 'APPLE_PAY' ? 'Apple Pay' : 'Gasto',
    })),
    ...(state.incomeEntries || []).map((inc) => ({
      id: `inc-${inc.id}`,
      rawId: inc.id,
      kind: 'INCOME' as const,
      title: inc.description,
      subtitle: inc.status === 'RECEIVED' ? 'Recibido (suma al mes)' : 'Por cobrar (pendiente)',
      date: inc.date || 'Hoy',
      amount: inc.amount,
      sign: '+' as const,
      badge: 'Ingreso',
    })),
    ...(state.debtPayments || []).map((pay) => ({
      id: `pay-${pay.id}`,
      rawId: pay.id,
      kind: 'PAYMENT' as const,
      title: `Abono a ${pay.debtName}`,
      subtitle:
        pay.source === 'SURPLUS'
          ? 'Origen: Excedente libre (sobre bolsillo)'
          : pay.source === 'POCKET'
          ? 'Origen: Bolsillo mensual'
          : 'Origen: Ahorro trasladado',
      date: pay.date || 'Hoy',
      amount: pay.amount,
      sign: '-' as const,
      badge: 'Abono',
    })),
    ...(state.customSpecialExpenses || []).map((ev) => ({
      id: `evt-${ev.id}`,
      rawId: ev.id,
      kind: 'EVENT' as const,
      title: ev.name,
      subtitle: `${ev.installments} cuota(s) · Mes: ${ev.startMonth}`,
      date: ev.createdAt ? ev.createdAt.split('T')[0] : ev.startMonth,
      amount: ev.totalAmount,
      sign: '-' as const,
      badge: 'Evento',
    })),
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const filtered = filter === 'ALL' ? rows : rows.filter((r) => r.kind === filter);

  const handleDeleteRow = (row: LedgerRow) => {
    if (row.kind === 'EXPENSE') deletePocketExpense(row.rawId);
    else if (row.kind === 'INCOME') deleteIncomeEntry(row.rawId);
    else if (row.kind === 'PAYMENT') deleteDebtPayment(row.rawId);
    else if (row.kind === 'EVENT') deleteCustomSpecialExpense(row.rawId);
    setConfirmId(null);
  };

  return (
    <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pb-6">
      <div
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-6 border border-[var(--border-primary)] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] tracking-tight">
                Trazabilidad de movimientos ({rows.length})
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Historial unificado de gastos, ingresos, abonos y eventos. Toca el ícono de basura dos veces para revertir.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'ALL', label: 'Todos' },
                { id: 'EXPENSE', label: 'Gastos' },
                { id: 'INCOME', label: 'Ingresos' },
                { id: 'PAYMENT', label: 'Abonos' },
                { id: 'EVENT', label: 'Eventos' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium border transition-all ${
                  filter === f.id
                    ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] border-transparent'
                    : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-dashed border-[var(--border-primary)] text-xs text-[var(--text-tertiary)] text-center">
            No hay movimientos registrados en esta categoría todavía.
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {filtered.map((row) => {
              const isConfirming = confirmId === row.id;
              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        row.kind === 'INCOME'
                          ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                          : row.kind === 'PAYMENT'
                          ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                          : row.kind === 'EVENT'
                          ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                          : 'bg-[var(--surface-raised)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {row.kind === 'INCOME' ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : row.kind === 'PAYMENT' ? (
                        <ShieldCheck className="w-4 h-4" />
                      ) : row.kind === 'EVENT' ? (
                        <Sparkles className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-[var(--text-primary)] truncate">{row.title}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-secondary)] shrink-0">
                          {row.badge}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-[var(--text-tertiary)] block truncate">
                        {row.date} · {row.subtitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        row.sign === '+' ? 'text-[var(--accent-teal)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {row.sign}
                      {formatCop(row.amount)}
                    </span>

                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row)}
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
                        aria-label={`Eliminar ${row.title}`}
                        onClick={() => setConfirmId(row.id)}
                        className="min-w-[32px] min-h-[32px] rounded-full flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--accent-rose)] hover:bg-[var(--surface-raised)] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
