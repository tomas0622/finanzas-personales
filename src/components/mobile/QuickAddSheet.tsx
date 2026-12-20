'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Check, Coffee, Calculator } from 'lucide-react';

interface QuickAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToSimulator: () => void;
}

export function QuickAddSheet({ isOpen, onClose, onGoToSimulator }: QuickAddSheetProps) {
  const { state, addPocketExpense } = useFinance();
  const current = calculateCurrentMonth(state);

  const [desc, setDesc] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amountStr);
    if (!desc.trim() || isNaN(val) || val <= 0) return;
    addPocketExpense(desc.trim(), val, 'MANUAL');
    setDesc('');
    setAmountStr('');
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 700);
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Anotar gasto rápido"
      subtitle={`Disponible en bolsillo hoy: ${formatCop(current.pocketAvailable)}`}
    >
      <div className="space-y-5">
        {/* Presets rápidos táctiles */}
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'Café $8k', desc: 'Café', amt: '8000' },
            { label: 'Almuerzo $22k', desc: 'Almuerzo', amt: '22000' },
            { label: 'Transporte $15k', desc: 'Transporte', amt: '15000' },
            { label: 'Salida $50k', desc: 'Salida', amt: '50000' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setDesc(preset.desc);
                setAmountStr(preset.amt);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--accent-blue)] text-xs font-medium text-[var(--text-primary)] active:scale-95 transition-all"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              ¿En qué gastaste?
            </label>
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Ej. Almuerzo, Café, Uber"
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] focus:border-[var(--accent-blue)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Valor (COP)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="25000"
              className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums focus:border-[var(--accent-blue)]"
            />
          </div>

          <button
            type="submit"
            disabled={!desc.trim() || !amountStr || parseFloat(amountStr) <= 0}
            className="w-full min-h-[48px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-40 shadow-sm"
          >
            {savedToast ? (
              <>
                <Check className="w-4 h-4 text-[var(--accent-teal)]" />
                <span>¡Gasto registrado!</span>
              </>
            ) : (
              <>
                <Coffee className="w-4 h-4" />
                <span>Descontar del bolsillo</span>
              </>
            )}
          </button>
        </form>

        <div className="pt-3 border-t border-[var(--border-primary)]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToSimulator();
            }}
            className="w-full min-h-[44px] rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-2 active:scale-95 transition-all"
          >
            <Calculator className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>¿Es una compra a cuotas? Ir al Simulador</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
