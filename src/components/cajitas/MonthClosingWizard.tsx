'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { LiquidAccount } from '@/types/finance';
import { SurplusAction } from '@/domain/monthClosing';
import { computeNetWorthV4 } from '@/domain/cajitasEngine';
import { formatCop, getConsolidatedCards, getConsolidatedDebts } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { CheckCircle2, ArrowRight, Landmark, Layers, Sparkles } from 'lucide-react';

interface MonthClosingWizardProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MonthClosingWizard({ isOpen, onClose }: MonthClosingWizardProps) {
  const { state, closeMonth } = useFinance();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [reconciled, setReconciled] = useState<LiquidAccount[]>(() =>
    (state.accounts || []).length > 0
      ? (state.accounts || []).map((a) => ({ ...a }))
      : [{ id: 'acc-principal', bankId: 'custom', name: 'Cuenta Principal', type: 'SAVINGS', balance: 0 }]
  );

  const [surplusAction, setSurplusAction] = useState<SurplusAction>('KEEP_UNASSIGNED');
  const goalCajitas = (state.cajitas || []).filter(
    (c) => c.isActive && (c.cajitaType === 'GOAL' || c.cajitaType === 'SINKING_FUND')
  );
  const activeDebts = getConsolidatedDebts(state).filter((d) => d.isActive && d.remainingBalance > 0);
  const [targetGoalId, setTargetGoalId] = useState<string>(goalCajitas[0]?.id || '');
  const [targetDebtId, setTargetDebtId] = useState<string>(activeDebts[0]?.id || '');

  const nw = computeNetWorthV4(state);
  const cards = getConsolidatedCards(state);
  const activePurchasesCount = cards.reduce((s, c) => s + (c.purchases || []).length, 0);

  const sumReconciled = reconciled.reduce((s, a) => s + (a.balance || 0), 0);
  const sumCajitas = (state.cajitas || []).reduce((s, c) => s + (c.balance || 0), 0);
  const projectedUnassigned = Math.max(0, sumReconciled - sumCajitas);

  const handleFinish = () => {
    closeMonth({
      reconciledAccounts: reconciled,
      surplusAction,
      targetGoalCajitaId: surplusAction === 'TO_GOAL' ? targetGoalId || goalCajitas[0]?.id : undefined,
      targetDebtId: surplusAction === 'TO_DEBT' ? targetDebtId || activeDebts[0]?.id : undefined,
      surplusAmountToAllocate: projectedUnassigned,
    });
    setStep(1);
    onClose();
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Cerrar mes (${state.currentMonthLabel || 'Actual'})`}
      subtitle={`Paso ${step} de 3 · Asistente guiado de cierre`}
      maxWidthClass="sm:max-w-lg"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 rounded-full transition-colors ${
                step >= n ? 'bg-[var(--accent-blue)]' : 'bg-[var(--surface-sunken)]'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Landmark className="w-4 h-4 text-[var(--accent-blue)]" />
              <span>1. Cuadra el saldo real de tus bancos hoy</span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Confirma cuánta plata real tienes hoy en cada cuenta para que el nuevo mes arranque cuadrado al peso.
            </p>
            <div className="space-y-2">
              {reconciled.map((acc, idx) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]"
                >
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{acc.name}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={acc.balance}
                    onChange={(e) =>
                      setReconciled((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, balance: Math.max(0, parseFloat(e.target.value) || 0) } : item
                        )
                      )
                    }
                    className="w-32 px-2.5 py-1.5 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-primary)] text-right font-mono text-xs"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full min-h-[44px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <span>Siguiente: Ver cuotas y resumen</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Layers className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>2. Snapshot y avance automático de cuotas</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Patrimonio neto al cierre:</span>
                <strong className="font-mono">{formatCop(nw.netWorth)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Compras en cuotas que avanzan (+1):</span>
                <strong className="font-mono">{activePurchasesCount}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-secondary)]">Deudas activas que actualizan cuota:</span>
                <strong className="font-mono">{activeDebts.length}</strong>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
              Se guardará el extracto cerrado de <strong>{state.currentMonthLabel}</strong> en tu Historial, se reiniciarán los contadores mensuales de Cajitas fijas y se archivarán eventos completados.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                Atrás
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="flex-1 min-h-[44px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span>Siguiente: Destino del sobrante</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Sparkles className="w-4 h-4 text-[var(--accent-amber)]" />
              <span>3. ¿Qué hacemos con tu sobrante ({formatCop(projectedUnassigned)})?</span>
            </div>

            <div className="space-y-2">
              {(
                [
                  { id: 'KEEP_UNASSIGNED', label: 'Dejarlo en Disponible sin asignar' },
                  { id: 'TO_GOAL', label: 'Pasarlo a una Cajita de Meta / Fondo de Emergencia' },
                  { id: 'TO_DEBT', label: 'Abonarlo directo a capital de una Deuda' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSurplusAction(opt.id)}
                  className={`w-full text-left p-3 rounded-xl border text-xs font-medium ${
                    surplusAction === opt.id
                      ? 'bg-[var(--accent-blue-soft)] border-[var(--accent-blue)] text-[var(--text-primary)]'
                      : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {surplusAction === 'TO_GOAL' && goalCajitas.length > 0 && (
              <select
                value={targetGoalId}
                onChange={(e) => setTargetGoalId(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                {goalCajitas.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} (Saldo: {formatCop(g.balance)})
                  </option>
                ))}
              </select>
            )}

            {surplusAction === 'TO_DEBT' && activeDebts.length > 0 && (
              <select
                value={targetDebtId}
                onChange={(e) => setTargetDebtId(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                {activeDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} (Saldo: {formatCop(d.remainingBalance)})
                  </option>
                ))}
              </select>
            )}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                Atrás
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="flex-1 min-h-[44px] rounded-full bg-[var(--accent-teal)] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Confirmar cierre de mes</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
