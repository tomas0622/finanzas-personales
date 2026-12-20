'use client';

import React, { useState, useEffect } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Check } from 'lucide-react';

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
  const { state, updateAppTitle, updateTargetBuffer, updateIncome, updateDebts } = useFinance();

  const [section, setSection] = useState<'INCOMES' | 'DEBTS'>(initialSection);
  const [title, setTitle] = useState(state.appTitle);
  const [buffer, setBuffer] = useState(state.targetMonthlyBuffer.toString());
  const [salary, setSalary] = useState(state.incomes.salary.toString());
  const [savingsNov, setSavingsNov] = useState(state.incomes.savingsNov.toString());
  const [primaDic, setPrimaDic] = useState(state.incomes.primaDic.toString());
  const [extras, setExtras] = useState(state.incomes.extras.toString());

  const [motoMonthly, setMotoMonthly] = useState(state.debts.motoMonthly.toString());
  const [uniMonthly, setUniMonthly] = useState(state.debts.uniMonthly.toString());
  const [cellBalance, setCellBalance] = useState(state.debts.cellCurrentBalance.toString());
  const [cellMonthly, setCellMonthly] = useState(state.debts.cellMandatoryMonthly.toString());
  const [cellExtra, setCellExtra] = useState(state.debts.cellExtraPaymentNov.toString());

  useEffect(() => {
    if (!isOpen) return;
    setSection(initialSection);
    setTitle(state.appTitle);
    setBuffer(state.targetMonthlyBuffer.toString());
    setSalary(state.incomes.salary.toString());
    setSavingsNov(state.incomes.savingsNov.toString());
    setPrimaDic(state.incomes.primaDic.toString());
    setExtras(state.incomes.extras.toString());
    setMotoMonthly(state.debts.motoMonthly.toString());
    setUniMonthly(state.debts.uniMonthly.toString());
    setCellBalance(state.debts.cellCurrentBalance.toString());
    setCellMonthly(state.debts.cellMandatoryMonthly.toString());
    setCellExtra(state.debts.cellExtraPaymentNov.toString());
  }, [isOpen, initialSection, state]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim()) updateAppTitle(title.trim());
    updateTargetBuffer(Math.max(0, parseFloat(buffer) || 0));
    updateIncome('salary', Math.max(0, parseFloat(salary) || 0));
    updateIncome('savingsNov', Math.max(0, parseFloat(savingsNov) || 0));
    updateIncome('primaDic', Math.max(0, parseFloat(primaDic) || 0));
    updateIncome('extras', Math.max(0, parseFloat(extras) || 0));
    updateDebts({
      motoMonthly: Math.max(0, parseFloat(motoMonthly) || 0),
      uniMonthly: Math.max(0, parseFloat(uniMonthly) || 0),
      cellCurrentBalance: Math.max(0, parseFloat(cellBalance) || 0),
      cellMandatoryMonthly: Math.max(0, parseFloat(cellMonthly) || 0),
      cellExtraPaymentNov: Math.max(0, parseFloat(cellExtra) || 0),
    });
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Editar mis cifras"
      subtitle="Ajusta tus ingresos, meta mensual libre y deudas estructurales"
    >
      <form onSubmit={handleSave} className="space-y-4">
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
            Deudas y Cuotas
          </button>
        </div>

        {section === 'INCOMES' ? (
          <div className="space-y-3">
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
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Cuota vehículo / moto
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={motoMonthly}
                  onChange={(e) => setMotoMonthly(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Cuota educación
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={uniMonthly}
                  onChange={(e) => setUniMonthly(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Saldo deuda prioritaria (ej. Celular)
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={cellBalance}
                onChange={(e) => setCellBalance(e.target.value)}
                className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Cuota obligatoria
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={cellMonthly}
                  onChange={(e) => setCellMonthly(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Abono extra este mes
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={cellExtra}
                  onChange={(e) => setCellExtra(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-sm mt-2"
        >
          <Check className="w-4 h-4" />
          <span>Guardar cambios</span>
        </button>
      </form>
    </BottomSheet>
  );
}
