'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { formatCop } from '@/domain/financialEngine';
import { History, Search, Trash2, Layers, CalendarCheck2, Archive, ArrowLeftRight } from 'lucide-react';
import { MonthClosingWizard } from './MonthClosingWizard';

type TxFilter = 'ALL' | 'EXPENSE' | 'INCOME' | 'TRANSFER' | 'DEBT_PAYMENT';

export function LedgerV4() {
  const { state, revertTransactionV4, convertCredit1xToInstallments, resolveAlreadyPaidAlert } = useFinance();
  const transactions = state.transactions || [];
  const snapshots = state.monthlySnapshots || [];
  const cajitas = state.cajitas || [];

  const [isClosingOpen, setIsClosingOpen] = useState(false);

  const [filter, setFilter] = useState<TxFilter>('ALL');
  const [query, setQuery] = useState('');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [instCount, setInstCount] = useState('3');
  const [rateMv, setRateMv] = useState('2.1');

  const getBucketName = (id?: string) => {
    if (!id) return '';
    if (id === 'UNASSIGNED') return 'Sin asignar';
    return cajitas.find((c) => c.id === id)?.name || 'Cajita';
  };

  const filtered = transactions.filter((tx) => {
    if (filter === 'EXPENSE' && !tx.kind.startsWith('EXPENSE')) return false;
    if (filter === 'INCOME' && tx.kind !== 'INCOME') return false;
    if (filter === 'TRANSFER' && tx.kind !== 'TRANSFER' && tx.kind !== 'CREDIT_CARD_PAYMENT') return false;
    if (filter === 'DEBT_PAYMENT' && tx.kind !== 'DEBT_PAYMENT') return false;
    if (query.trim() && !tx.description.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  return (
    <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-4">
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
              <h2 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
                Movimientos y Trazabilidad ({transactions.length})
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Cada movimiento guarda origen, destino y se puede revertir en 2 toques restaurando tus saldos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar movimiento..."
                className="w-full min-h-[38px] pl-8 pr-3 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsClosingOpen(true)}
              className="min-h-[38px] px-3.5 rounded-full bg-[var(--accent-teal)] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <CalendarCheck2 className="w-3.5 h-3.5" />
              <span>Cerrar mes</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'ALL', label: 'Todos' },
              { id: 'EXPENSE', label: 'Gastos' },
              { id: 'INCOME', label: 'Ingresos' },
              { id: 'TRANSFER', label: 'Cajitas / Tarjetas' },
              { id: 'DEBT_PAYMENT', label: 'Abonos deuda' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border ${
                filter === f.id
                  ? 'bg-[var(--accent-blue)] text-white border-transparent'
                  : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[var(--surface-sunken)] border border-dashed border-[var(--border-primary)] text-xs text-[var(--text-tertiary)] text-center">
            Aún no hay movimientos registrados en esta vista. Usa el botón <strong>+</strong> o tus atajos de Siri/Apple Pay.
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((tx) => {
              const isIncome = tx.kind === 'INCOME';
              const isTransfer = tx.kind === 'TRANSFER';
              const canConvert1x = tx.kind === 'EXPENSE_CREDIT_1X' && Boolean(tx.cardId);
              return (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isTransfer && (
                          <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                        )}
                        <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {tx.description}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
                          {tx.source}
                        </span>
                        {tx.kind === 'EXPENSE_CREDIT_1X' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
                            1 cuota · Corte {tx.statementTarget === 'CURRENT' ? 'actual' : 'próximo'}
                          </span>
                        )}
                        {tx.alreadyPaidAlert === 'PENDING' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]">
                            Rubro ya cubierto este mes
                          </span>
                        )}
                        {tx.alreadyPaidAlert === 'IGNORED' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--surface-raised)] text-[var(--text-tertiary)]">
                            Ignorado
                          </span>
                        )}
                        {tx.alreadyPaidAlert === 'ADVANCED_NEXT_MONTH' && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                            Adelanto próximo mes
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
                        {tx.date}
                        {tx.fromCajitaId ? ` · De: ${getBucketName(tx.fromCajitaId)}` : ''}
                        {tx.toCajitaId ? ` → ${getBucketName(tx.toCajitaId)}` : ''}
                        {tx.status === 'PENDING' ? ' · Por cobrar' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          isIncome
                            ? 'text-[var(--accent-teal)]'
                            : isTransfer
                            ? 'text-[var(--text-secondary)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {isIncome ? '+' : isTransfer ? '' : '-'}
                        {formatCop(tx.amount)}
                      </span>

                      {confirmId === tx.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              revertTransactionV4(tx.id);
                              setConfirmId(null);
                            }}
                            className="px-2 py-1 rounded-full text-[10px] font-semibold bg-[var(--accent-rose)] text-white"
                          >
                            ¿Revertir?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="px-2 py-1 rounded-full text-[10px] bg-[var(--surface-raised)] border border-[var(--border-primary)]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Revertir ${tx.description}`}
                          onClick={() => setConfirmId(tx.id)}
                          className="p-1.5 rounded-full text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {tx.alreadyPaidAlert === 'PENDING' && (
                    <div className="pt-2 border-t border-[var(--accent-amber)]/30 space-y-2">
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Este gasto fijo ya figuraba cubierto al 100%. No tocamos tu bolsillo ni hicimos sobregiro. ¿Qué deseas hacer?
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => resolveAlreadyPaidAlert(tx.id, 'IGNORE')}
                          className="px-2.5 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-medium text-[var(--text-secondary)]"
                        >
                          1) Ignorar / Anular
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveAlreadyPaidAlert(tx.id, 'CHARGE_POCKET')}
                          className="px-2.5 py-1 rounded-full bg-[var(--accent-amber)] text-white text-[11px] font-semibold"
                        >
                          2) Cargar a Bolsillo Libre
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveAlreadyPaidAlert(tx.id, 'ADVANCE_NEXT_MONTH')}
                          className="px-2.5 py-1 rounded-full bg-[var(--accent-blue)] text-white text-[11px] font-semibold"
                        >
                          3) Adelanto próximo mes
                        </button>
                      </div>
                    </div>
                  )}

                  {canConvert1x && tx.alreadyPaidAlert !== 'PENDING' && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border-primary)]/60">
                      <button
                        type="button"
                        onClick={() => setConvertingId(convertingId === tx.id ? null : tx.id)}
                        className="text-[11px] font-semibold text-[var(--accent-blue)] inline-flex items-center gap-1"
                      >
                        <Layers className="w-3 h-3" />
                        <span>Pasar a cuotas (diferir)</span>
                      </button>

                      {convertingId === tx.id && (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={2}
                            max={36}
                            value={instCount}
                            onChange={(e) => setInstCount(e.target.value)}
                            className="w-16 px-2 py-1 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-mono"
                            placeholder="Cuotas"
                          />
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            value={rateMv}
                            onChange={(e) => setRateMv(e.target.value)}
                            className="w-16 px-2 py-1 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-mono"
                            placeholder="% M.V."
                          />
                          <button
                            type="button"
                            onClick={() => {
                              convertCredit1xToInstallments(
                                tx.id,
                                Math.max(2, parseInt(instCount, 10) || 3),
                                Math.max(0, parseFloat(rateMv) || 0)
                              );
                              setConvertingId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[var(--accent-blue)] text-white text-[11px] font-semibold"
                          >
                            Aplicar
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Extractos históricos cerrados */}
      {snapshots.length > 0 && (
        <div
          style={{ boxShadow: 'var(--card-shadow)' }}
          className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-6 border border-[var(--border-primary)] space-y-3"
        >
          <div className="flex items-center gap-2">
            <Archive className="w-4 h-4 text-[var(--accent-teal)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Meses cerrados ({snapshots.length})
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {snapshots.map((snap) => (
              <div
                key={snap.monthKey + snap.createdAt}
                className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">{snap.monthLabel}</span>
                  <span className="text-[10px] font-mono text-[var(--text-tertiary)]">{snap.monthKey}</span>
                </div>
                <div className="grid grid-cols-2 gap-1 text-[11px] font-mono text-[var(--text-secondary)]">
                  <span>Ingresos: {formatCop(snap.totalIncome)}</span>
                  <span>Gastos: {formatCop(snap.totalExpenses)}</span>
                  <span>Deudas: {formatCop(snap.totalDebtPayments)}</span>
                  <span className="text-[var(--accent-teal)] font-semibold">
                    Patrimonio: {formatCop(snap.netWorth)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <MonthClosingWizard isOpen={isClosingOpen} onClose={() => setIsClosingOpen(false)} />
    </div>
  );
}
