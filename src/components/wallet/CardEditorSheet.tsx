'use client';

import React, { useState, useEffect } from 'react';
import { CreditCardAccount, BankId } from '@/types/finance';
import { BANK_LIST, BANK_THEMES } from '@/data/banks';
import { useFinance } from '@/context/FinanceContext';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Trash2, Check } from 'lucide-react';

interface CardEditorSheetProps {
  isOpen: boolean;
  onClose: () => void;
  editingCard?: CreditCardAccount | null;
}

export function CardEditorSheet({ isOpen, onClose, editingCard }: CardEditorSheetProps) {
  const { state, addCard, updateCard, deleteCard } = useFinance();

  const [bankId, setBankId] = useState<BankId>('nu');
  const [alias, setAlias] = useState('');
  const [last4, setLast4] = useState('');
  const [cutDay, setCutDay] = useState('15');
  const [payDay, setPayDay] = useState('4');
  const [minPay, setMinPay] = useState('');
  const [totalDebt, setTotalDebt] = useState('');

  useEffect(() => {
    if (editingCard) {
      setBankId(editingCard.bankId);
      setAlias(editingCard.alias);
      setLast4(editingCard.last4);
      setCutDay(editingCard.cutDay.toString());
      setPayDay(editingCard.payDay.toString());
      setMinPay(editingCard.minimumPayment.toString());
      setTotalDebt(editingCard.totalDebt.toString());
    } else {
      const theme = BANK_THEMES.bancolombia;
      setBankId('bancolombia');
      setAlias(theme.name);
      setLast4('1234');
      setCutDay(theme.defaultCutDay.toString());
      setPayDay(theme.defaultPayDay.toString());
      setMinPay('0');
      setTotalDebt('0');
    }
  }, [editingCard, isOpen]);

  const handleSelectBank = (id: BankId) => {
    setBankId(id);
    const theme = BANK_THEMES[id];
    if (!editingCard) {
      setAlias(theme.name);
      setCutDay(theme.defaultCutDay.toString());
      setPayDay(theme.defaultPayDay.toString());
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const theme = BANK_THEMES[bankId];
    const parsedCut = Math.min(31, Math.max(1, parseInt(cutDay, 10) || 15));
    const parsedPay = Math.min(31, Math.max(1, parseInt(payDay, 10) || 4));
    const parsedMin = Math.max(0, parseFloat(minPay) || 0);
    const parsedDebt = Math.max(0, parseFloat(totalDebt) || 0);
    const cleanLast4 = (last4.replace(/\D/g, '') || '0000').slice(-4).padStart(4, '0');

    if (editingCard) {
      updateCard(editingCard.id, {
        bankId,
        bankName: theme.name,
        alias: alias.trim() || theme.name,
        last4: cleanLast4,
        cutDay: parsedCut,
        payDay: parsedPay,
        minimumPayment: parsedMin,
        totalDebt: parsedDebt,
      });
    } else {
      addCard({
        bankId,
        bankName: theme.name,
        alias: alias.trim() || theme.name,
        last4: cleanLast4,
        cutDay: parsedCut,
        payDay: parsedPay,
        minimumPayment: parsedMin,
        totalDebt: parsedDebt,
        purchases: [],
        statements: [
          {
            monthName: 'Mes Actual',
            cutDate: `Corte día ${parsedCut}`,
            payDate: `Pago día ${parsedPay}`,
            minimumPayment: parsedMin,
            isEstimated: false,
          },
        ],
      });
    }
    onClose();
  };

  const canDelete = Boolean(editingCard && (state.cards?.length || 1) > 1);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={editingCard ? 'Editar tarjeta' : 'Agregar tarjeta o banco'}
      subtitle="Personaliza el banco, fecha de corte, pago límite y saldo del mes"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Selector visual de bancos */}
        <div>
          <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
            Selecciona el banco
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {BANK_LIST.map((b) => {
              const selected = bankId === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelectBank(b.id)}
                  className={`min-h-[46px] p-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all ${
                    selected
                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue-soft)]'
                      : 'border-[var(--border-primary)] bg-[var(--surface-sunken)] hover:border-[var(--border-active)]'
                  }`}
                >
                  <span
                    style={{ background: b.gradientCss }}
                    className={`w-7 h-7 rounded-lg bg-gradient-to-br ${b.gradientClass} text-white text-[10px] font-bold flex items-center justify-center shrink-0`}
                  >
                    {b.logoText}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {b.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Nombre o alias
            </label>
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="Ej. Nu Platinum, Visa Clásica"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Últimos 4 dígitos
            </label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={last4}
              onChange={(e) => setLast4(e.target.value)}
              placeholder="4092"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Día de corte (1-31)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={cutDay}
              onChange={(e) => setCutDay(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Día límite de pago
            </label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={31}
              value={payDay}
              onChange={(e) => setPayDay(e.target.value)}
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Pago mínimo mes (COP)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={minPay}
              onChange={(e) => setMinPay(e.target.value)}
              placeholder="550000"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              Deuda total tarjeta (COP)
            </label>
            <input
              type="number"
              inputMode="numeric"
              value={totalDebt}
              onChange={(e) => setTotalDebt(e.target.value)}
              placeholder="1500000"
              className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2">
          {canDelete && editingCard ? (
            <button
              type="button"
              onClick={() => {
                deleteCard(editingCard.id);
                onClose();
              }}
              className="min-h-[46px] px-4 rounded-full bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform"
            >
              <Trash2 className="w-4 h-4" />
              <span>Eliminar</span>
            </button>
          ) : (
            <div />
          )}

          <button
            type="submit"
            className="min-h-[46px] px-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-2 active:scale-95 transition-transform shadow-sm"
          >
            <Check className="w-4 h-4" />
            <span>{editingCard ? 'Guardar cambios' : 'Agregar tarjeta'}</span>
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
