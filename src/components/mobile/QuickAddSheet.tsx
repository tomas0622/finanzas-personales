'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { calculateInstallmentPayment, formatCop, getConsolidatedCards } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { CopAmountInput } from '@/components/ui/CopAmountInput';
import { ArrowRight, Check } from 'lucide-react';

interface QuickAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToSimulator: () => void;
}

type QuickTab = 'EXPENSE' | 'INCOME' | 'MOVE';

export function QuickAddSheet({ isOpen, onClose }: QuickAddSheetProps) {
  const {
    state,
    recordExpenseV4,
    recordIncomeV4Action,
    transferBetweenCajitas,
    addCardPurchase,
  } = useFinance();

  const cajitas = (state.cajitas || []).filter((c) => c.isActive && c.cajitaType !== 'CREDIT_CARD_RESERVE');
  const allCajitas = (state.cajitas || []).filter((c) => c.isActive);
  const accounts = state.accounts || [];
  const cards = getConsolidatedCards(state);

  const defaultPocketId = cajitas.find((c) => c.cajitaType === 'POCKET')?.id || cajitas[0]?.id || 'caj-pocket';

  const [tab, setTab] = useState<QuickTab>('EXPENSE');
  const [desc, setDesc] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [cajitaId, setCajitaId] = useState(defaultPocketId);
  const [payCardId, setPayCardId] = useState<string>('CASH');
  const [cardInstallments, setCardInstallments] = useState<string>('1');
  const [cardRateMv, setCardRateMv] = useState<string>('2.1');
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id || '');
  const [incomeStatus, setIncomeStatus] = useState<'RECEIVED' | 'PENDING'>('RECEIVED');
  const [moveFromId, setMoveFromId] = useState<string>('UNASSIGNED');
  const [moveToId, setMoveToId] = useState<string>(defaultPocketId);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const finish = (msg: string) => {
    setDesc('');
    setAmountStr('');
    setCardInstallments('1');
    setSavedToast(msg);
    setTimeout(() => {
      setSavedToast(null);
      onClose();
    }, 600);
  };

  const handleExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(parseFloat(amountStr) || 0);
    if (!desc.trim() || val <= 0) return;

    const inst = Math.max(1, parseInt(cardInstallments, 10) || 1);
    if (payCardId !== 'CASH' && inst > 1) {
      const rate = Math.max(0, parseFloat(cardRateMv) || 0);
      const calc = calculateInstallmentPayment(val, inst, rate);
      addCardPurchase(payCardId, {
        merchant: desc.trim(),
        monthlyAmount: calc.monthlyPayment,
        totalInstallments: inst,
        currentInstallment: 1,
        interestRateMv: rate,
        remainingBalance: val,
      });
      finish(`¡Compra a ${inst} cuotas guardada!`);
      return;
    }

    recordExpenseV4({
      amount: val,
      description: desc.trim(),
      cajitaId: cajitaId || defaultPocketId,
      cardId: payCardId !== 'CASH' ? payCardId : undefined,
      accountId: payCardId === 'CASH' ? accountId || accounts[0]?.id : undefined,
    });
    finish('¡Gasto aplicado!');
  };

  const handleIncome = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(parseFloat(amountStr) || 0);
    if (!desc.trim() || val <= 0) return;
    recordIncomeV4Action({
      amount: val,
      description: desc.trim(),
      accountId: accountId || accounts[0]?.id,
      status: incomeStatus,
    });
    finish('¡Ingreso guardado!');
  };

  const handleMove = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(parseFloat(amountStr) || 0);
    if (val <= 0 || moveFromId === moveToId) return;
    transferBetweenCajitas(moveFromId, moveToId, val, desc.trim() || 'Movimiento entre Cajitas');
    finish('¡Saldo movido!');
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Nuevo movimiento"
      subtitle={`Sin asignar: ${formatCop(state.unassignedBalance || 0)}`}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          {(
            [
              { id: 'EXPENSE', label: 'Gasto' },
              { id: 'INCOME', label: 'Ingreso' },
              { id: 'MOVE', label: 'Mover Cajita' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all ${
                tab === t.id
                  ? 'bg-[var(--accent-blue)] text-white'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === 'EXPENSE' && (
          <form onSubmit={handleExpense} className="space-y-3">
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Comercio o concepto (ej. Texaco, Almuerzo)"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-sm"
            />
            <CopAmountInput
              value={amountStr}
              onValueChange={setAmountStr}
              placeholder="Monto COP"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-sm"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={payCardId}
                onChange={(e) => setPayCardId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                <option value="CASH">Débito / Efectivo</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    Tarjeta {c.alias}
                  </option>
                ))}
              </select>

              {payCardId === 'CASH' ? (
                <select
                  value={accountId || accounts[0]?.id || ''}
                  onChange={(e) => setAccountId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  {accounts.length === 0 && <option value="">Cuenta Principal</option>}
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      Cuenta: {a.name}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={cardInstallments}
                  onChange={(e) => setCardInstallments(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  <option value="1">1 cuota (Reserva)</option>
                  <option value="2">2 cuotas</option>
                  <option value="3">3 cuotas</option>
                  <option value="6">6 cuotas</option>
                  <option value="12">12 cuotas</option>
                  <option value="24">24 cuotas</option>
                </select>
              )}
            </div>

            {payCardId === 'CASH' || cardInstallments === '1' ? (
              <select
                value={cajitaId}
                onChange={(e) => setCajitaId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                {cajitas.map((c) => (
                  <option key={c.id} value={c.id}>
                    Cajita: {c.name} ({formatCop(c.balance)})
                  </option>
                ))}
              </select>
            ) : (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs">
                <span className="text-[var(--text-secondary)]">Tasa mensual (% M.V.):</span>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={cardRateMv}
                  onChange={(e) => setCardRateMv(e.target.value)}
                  className="w-20 px-2 py-1 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-primary)] text-right tabular-nums"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={!desc.trim() || !amountStr || parseFloat(amountStr) <= 0}
              className="w-full min-h-[46px] rounded-full bg-[var(--accent-blue)] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {savedToast ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              <span>{savedToast || 'Registrar gasto'}</span>
            </button>
          </form>
        )}

        {tab === 'INCOME' && (
          <form onSubmit={handleIncome} className="space-y-3">
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Concepto (ej. Nómina, Horas extras, Reembolso)"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-sm"
            />
            <CopAmountInput
              value={amountStr}
              onValueChange={setAmountStr}
              placeholder="Monto COP"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={accountId || accounts[0]?.id || ''}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                {accounts.length === 0 && <option value="">Cuenta Principal</option>}
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                value={incomeStatus}
                onChange={(e) => setIncomeStatus(e.target.value as 'RECEIVED' | 'PENDING')}
                className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                <option value="RECEIVED">Recibido (suma hoy)</option>
                <option value="PENDING">Por cobrar (pendiente)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={!desc.trim() || !amountStr || parseFloat(amountStr) <= 0}
              className="w-full min-h-[46px] rounded-full bg-[var(--accent-teal)] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {savedToast ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              <span>{savedToast || 'Guardar ingreso'}</span>
            </button>
          </form>
        )}

        {tab === 'MOVE' && (
          <form onSubmit={handleMove} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-[11px] text-[var(--text-tertiary)] block mb-1">Origen</span>
                <select
                  value={moveFromId}
                  onChange={(e) => setMoveFromId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  <option value="UNASSIGNED">Sin asignar ({formatCop(state.unassignedBalance || 0)})</option>
                  {allCajitas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({formatCop(c.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[11px] text-[var(--text-tertiary)] block mb-1">Destino</span>
                <select
                  value={moveToId}
                  onChange={(e) => setMoveToId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  <option value="UNASSIGNED">Sin asignar</option>
                  {allCajitas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({formatCop(c.balance)})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <CopAmountInput
              value={amountStr}
              onValueChange={setAmountStr}
              placeholder="Monto a mover COP"
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-sm"
            />
            <button
              type="submit"
              disabled={!amountStr || parseFloat(amountStr) <= 0 || moveFromId === moveToId}
              className="w-full min-h-[46px] rounded-full bg-[var(--accent-blue)] text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
            >
              {savedToast ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
              <span>{savedToast || 'Mover saldo'}</span>
            </button>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}
