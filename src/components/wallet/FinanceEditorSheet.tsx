'use client';

import React, { useState, useEffect } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { getConsolidatedDebts, formatCop } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Check, Plus, Trash2, RotateCcw } from 'lucide-react';

interface FinanceEditorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  initialSection?: 'INCOMES' | 'DEBTS';
}

export function FinanceEditorSheet({
  isOpen,
  onClose,
  initialSection = 'INCOMES',
}: FinanceEditorSheetProps) {
  const {
    state,
    updateAppTitle,
    updateTargetBuffer,
    updateIncome,
    addCustomDebt,
    updateCustomDebt,
    deleteCustomDebt,
    startFromScratch,
  } = useFinance();

  const [section, setSection] = useState<'INCOMES' | 'DEBTS'>(initialSection);
  const [title, setTitle] = useState(state.appTitle);
  const [buffer, setBuffer] = useState(state.targetMonthlyBuffer.toString());
  const [salary, setSalary] = useState(state.incomes.salary.toString());
  const [savingsNov, setSavingsNov] = useState(state.incomes.savingsNov.toString());
  const [primaDic, setPrimaDic] = useState(state.incomes.primaDic.toString());
  const [extras, setExtras] = useState(state.incomes.extras.toString());

  // Estado local para agregar una nueva deuda/cuota personalizada
  const [newDebtName, setNewDebtName] = useState('');
  const [newDebtQuota, setNewDebtQuota] = useState('');
  const [newDebtBalance, setNewDebtBalance] = useState('');
  const [newDebtExtra, setNewDebtExtra] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const debtsList = getConsolidatedDebts(state);

  useEffect(() => {
    if (!isOpen) return;
    setSection(initialSection);
    setTitle(state.appTitle);
    setBuffer(state.targetMonthlyBuffer.toString());
    setSalary(state.incomes.salary.toString());
    setSavingsNov(state.incomes.savingsNov.toString());
    setPrimaDic(state.incomes.primaDic.toString());
    setExtras(state.incomes.extras.toString());
  }, [isOpen, initialSection, state]);

  const handleSaveIncomes = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim()) updateAppTitle(title.trim());
    updateTargetBuffer(Math.max(0, parseFloat(buffer) || 0));
    updateIncome('salary', Math.max(0, parseFloat(salary) || 0));
    updateIncome('savingsNov', Math.max(0, parseFloat(savingsNov) || 0));
    updateIncome('primaDic', Math.max(0, parseFloat(primaDic) || 0));
    updateIncome('extras', Math.max(0, parseFloat(extras) || 0));
    onClose();
  };

  const handleAddDebt = () => {
    if (!newDebtName.trim()) return;
    addCustomDebt({
      name: newDebtName.trim(),
      monthlyQuota: Math.max(0, parseFloat(newDebtQuota) || 0),
      remainingBalance: Math.max(0, parseFloat(newDebtBalance) || 0),
      extraPaymentThisMonth: Math.max(0, parseFloat(newDebtExtra) || 0),
      isActive: true,
    });
    setNewDebtName('');
    setNewDebtQuota('');
    setNewDebtBalance('');
    setNewDebtExtra('');
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Configurar mis cifras"
      subtitle="Personaliza tus ingresos, meta libre y únicamente las deudas que tengas"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <button
            type="button"
            onClick={() => setSection('INCOMES')}
            className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all ${
              section === 'INCOMES'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Ingresos y Meta
          </button>
          <button
            type="button"
            onClick={() => setSection('DEBTS')}
            className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all ${
              section === 'DEBTS'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Deudas y Cuotas ({debtsList.length})
          </button>
        </div>

        {section === 'INCOMES' ? (
          <form onSubmit={handleSaveIncomes} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Nombre del panel
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Salario neto (COP)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Meta libre mensual
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={buffer}
                  onChange={(e) => setBuffer(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Ahorros / saldo mes
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={savingsNov}
                  onChange={(e) => setSavingsNov(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Prima próximo mes
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={primaDic}
                  onChange={(e) => setPrimaDic(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Ingresos extras
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={extras}
                onChange={(e) => setExtras(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[48px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Guardar cambios</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  startFromScratch();
                  onClose();
                }}
                className="min-h-[48px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent-rose)] flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Empezar desde $0</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)]">
              Agrega créditos, préstamos o cuotas recurrentes (ej. Vehículo, Educación, Préstamo). Si no tienes deudas, puedes eliminarlas todas.
            </p>

            {/* Lista dinámica de deudas */}
            <div className="space-y-2.5 max-h-[38vh] overflow-y-auto pr-1">
              {debtsList.length === 0 ? (
                <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-dashed border-[var(--border-primary)] text-center text-xs text-[var(--text-tertiary)]">
                  No tienes deudas o cuotas registradas ($0/mes).
                </div>
              ) : (
                debtsList.map((debt) => (
                  <div
                    key={debt.id}
                    className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2.5 overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <input
                        type="text"
                        value={debt.name}
                        onChange={(e) => updateCustomDebt(debt.id, { name: e.target.value })}
                        className="font-semibold text-sm bg-transparent border-b border-transparent focus:border-[var(--accent-blue)] text-[var(--text-primary)] outline-none flex-1 min-w-0"
                      />
                      {confirmDeleteId === debt.id ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              deleteCustomDebt(debt.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--accent-rose)] text-white"
                          >
                            ¿Borrar?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-full text-[11px] text-[var(--text-secondary)] bg-[var(--surface-raised)] border border-[var(--border-primary)]"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Eliminar ${debt.name}`}
                          onClick={() => setConfirmDeleteId(debt.id)}
                          className="min-w-[34px] min-h-[34px] rounded-full flex items-center justify-center shrink-0 text-[var(--text-tertiary)] hover:text-[var(--accent-rose)] hover:bg-[var(--surface-raised)] transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomDebt(debt.id, {
                            frequency: debt.frequency === 'BIWEEKLY' ? 'MONTHLY' : 'BIWEEKLY',
                          })
                        }
                        className="px-2.5 py-1 rounded-full text-[11px] font-medium border bg-[var(--surface-raised)] text-[var(--text-secondary)] border-[var(--border-primary)]"
                      >
                        {debt.frequency === 'BIWEEKLY' ? 'Quincenal (×2)' : 'Mensual'}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCustomDebt(debt.id, { isActive: !debt.isActive })}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                          debt.isActive
                            ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/30'
                            : 'bg-[var(--surface-raised)] text-[var(--text-tertiary)] border-[var(--border-primary)]'
                        }`}
                      >
                        {debt.isActive ? 'Activa' : 'Pausada'}
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <span className="text-[10px] text-[var(--text-tertiary)] block mb-0.5">Cuota</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={debt.monthlyQuota}
                          onChange={(e) =>
                            updateCustomDebt(debt.id, {
                              monthlyQuota: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-tertiary)] block mb-0.5">Saldo total</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={debt.remainingBalance}
                          onChange={(e) =>
                            updateCustomDebt(debt.id, {
                              remainingBalance: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-tertiary)] block mb-0.5">Abono extra</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={debt.extraPaymentThisMonth}
                          onChange={(e) =>
                            updateCustomDebt(debt.id, {
                              extraPaymentThisMonth: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-tertiary)] block mb-0.5">Tasa % M.V.</span>
                        <input
                          type="number"
                          step="0.01"
                          value={debt.interestRateMv ?? 0}
                          onChange={(e) =>
                            updateCustomDebt(debt.id, {
                              interestRateMv: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono tabular-nums"
                        />
                      </div>
                    </div>
                    {debt.monthlyQuota > 0 && debt.remainingBalance === 0 && (
                      <p className="text-[10px] text-[var(--accent-amber)]">
                        Saldo pendiente en $0: si aún debes capital, ingrésalo arriba para proyectar liquidación real.
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Formulario para agregar nueva deuda */}
            <div className="p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] space-y-2.5">
              <span className="text-xs font-semibold text-[var(--text-primary)] block">
                + Agregar nueva deuda o cuota
              </span>
              <input
                type="text"
                placeholder="Nombre (ej. Crédito libre, Estudio, Vehículo)"
                value={newDebtName}
                onChange={(e) => setNewDebtName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-sm text-[var(--text-primary)]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Cuota/mes"
                  value={newDebtQuota}
                  onChange={(e) => setNewDebtQuota(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-mono"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Saldo total"
                  value={newDebtBalance}
                  onChange={(e) => setNewDebtBalance(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-mono"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Abono extra"
                  value={newDebtExtra}
                  onChange={(e) => setNewDebtExtra(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-mono"
                />
              </div>
              <button
                type="button"
                onClick={handleAddDebt}
                disabled={!newDebtName.trim()}
                className="w-full min-h-[42px] rounded-full bg-[var(--accent-blue)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar a mis deudas</span>
              </button>
            </div>

            <div className="flex items-center justify-between pt-1 text-xs text-[var(--text-secondary)]">
              <span>
                Total cuotas activas:{' '}
                <strong className="text-[var(--text-primary)] font-mono">
                  {formatCop(
                    debtsList
                      .filter((d) => d.isActive)
                      .reduce(
                        (sum, d) =>
                          sum +
                          (d.frequency === 'BIWEEKLY' ? d.monthlyQuota * 2 : d.monthlyQuota) +
                          d.extraPaymentThisMonth,
                        0
                      )
                  )}
                </strong>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold"
              >
                Listo
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
