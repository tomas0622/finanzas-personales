'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { BankId, LiquidAccount } from '@/types/finance';
import { formatCop } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Landmark, Plus, Trash2, CheckCircle2 } from 'lucide-react';

interface AccountsOnboardingModalProps {
  forceOpen?: boolean;
  onCloseForce?: () => void;
}

export function AccountsOnboardingModal({ forceOpen = false, onCloseForce }: AccountsOnboardingModalProps = {}) {
  const { state, completeAccountsOnboarding } = useFinance();
  const [dismissed, setDismissed] = useState(false);

  const shouldOpen = forceOpen || Boolean(state.needsAccountsOnboarding && !state.isBlankStart && !dismissed);

  const [drafts, setDrafts] = useState<Omit<LiquidAccount, 'id'>[]>(() =>
    state.accounts && state.accounts.length > 0
      ? state.accounts.map((a) => ({
          bankId: a.bankId,
          name: a.name,
          type: a.type,
          balance: a.balance,
          annualYieldEa: a.annualYieldEa,
        }))
      : [
          { bankId: 'nu', name: 'Cuenta Nu (Cajitas)', type: 'SAVINGS', balance: 0, annualYieldEa: 9.25 },
          { bankId: 'bancolombia', name: 'Bancolombia / Nómina', type: 'CHECKING', balance: 0 },
        ]
  );

  const totalLiquid = drafts.reduce((s, a) => s + (a.balance || 0), 0);

  const handleAddRow = () => {
    setDrafts((prev) => [
      ...prev,
      { bankId: 'custom', name: 'Otra cuenta / Efectivo', type: 'CASH', balance: 0 },
    ]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const accounts: LiquidAccount[] = drafts
      .filter((d) => d.name.trim())
      .map((d, idx) => ({
        ...d,
        id: `acc-${Date.now()}-${idx}`,
        balance: Math.max(0, Math.round(d.balance || 0)),
      }));
    completeAccountsOnboarding(
      accounts.length > 0
        ? accounts
        : [{ id: `acc-${Date.now()}`, bankId: 'custom', name: 'Cuenta Principal', type: 'SAVINGS', balance: 0 }]
    );
    setDismissed(true);
    onCloseForce?.();
  };

  return (
    <BottomSheet
      isOpen={shouldOpen}
      onClose={() => {
        setDismissed(true);
        onCloseForce?.();
      }}
      title="Configura tus cuentas reales"
      subtitle="Paso único (Opción B): dinos cuánta plata líquida tienes hoy en tus bancos para cuadrar tus Cajitas al peso."
      maxWidthClass="sm:max-w-lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-2.5">
          {drafts.map((acc, idx) => (
            <div
              key={idx}
              className="p-3 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2"
            >
              <div className="flex items-center gap-2">
                <Landmark className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
                <input
                  type="text"
                  value={acc.name}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                    )
                  }
                  placeholder="Nombre de la cuenta"
                  className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-[var(--text-primary)] outline-none"
                />
                {drafts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDrafts((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1 text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={acc.bankId}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, bankId: e.target.value as BankId } : item
                      )
                    )
                  }
                  className="min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
                >
                  <option value="nu">Nu</option>
                  <option value="bancolombia">Bancolombia</option>
                  <option value="lulo">Lulo Bank</option>
                  <option value="davivienda">Davivienda</option>
                  <option value="custom">Efectivo / Otro</option>
                </select>
                <input
                  type="number"
                  inputMode="numeric"
                  value={acc.balance || ''}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, balance: Math.max(0, parseFloat(e.target.value) || 0) } : item
                      )
                    )
                  }
                  placeholder="Saldo hoy COP"
                  className="min-h-[38px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono text-right text-[var(--text-primary)]"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleAddRow}
            className="inline-flex items-center gap-1.5 text-[var(--accent-blue)] font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar otra cuenta</span>
          </button>
          <span className="font-mono text-[var(--text-secondary)]">
            Total líquido: <strong className="text-[var(--text-primary)]">{formatCop(totalLiquid)}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setDismissed(true);
              onCloseForce?.();
            }}
            className="min-h-[44px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)]"
          >
            Configurar luego
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[44px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Guardar cuentas y cuadrar</span>
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
