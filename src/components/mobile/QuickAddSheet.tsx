'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import {
  calculateCurrentMonth,
  calculateInstallmentPayment,
  formatCop,
  getConsolidatedCards,
  getConsolidatedDebts,
  getMonthKeyFromDate,
  getMonthLabelFromDate,
} from '@/domain/financialEngine';
import { IncomeCategory, DebtPaymentSource } from '@/types/finance';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Check, Coffee, Calculator, TrendingUp, ArrowRight } from 'lucide-react';

interface QuickAddSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToSimulator: () => void;
}

type QuickTab = 'EXPENSE' | 'INCOME' | 'EVENT' | 'DEBT_PAY';

export function QuickAddSheet({ isOpen, onClose, onGoToSimulator }: QuickAddSheetProps) {
  const { state, addPocketExpense, addIncomeEntry, addCustomSpecialExpense, applySavingsToDebt } = useFinance();
  const current = calculateCurrentMonth(state);
  const debts = getConsolidatedDebts(state).filter((d) => d.isActive);
  const cards = getConsolidatedCards(state);
  const availableSurplus = Math.max(0, current.marginVsBuffer);
  const availableSavings = Math.max(0, state.incomes.savingsDic || 0);
  const availablePocket = Math.max(0, current.pocketAvailable);

  const [tab, setTab] = useState<QuickTab>('EXPENSE');
  const [desc, setDesc] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [isReimbursable, setIsReimbursable] = useState(false);

  // Ingresos
  const [incomeCategory, setIncomeCategory] = useState<IncomeCategory>('OVERTIME');
  const [incomeStatus, setIncomeStatus] = useState<'RECEIVED' | 'PENDING'>('RECEIVED');

  // Abono a deuda
  const [selectedDebtId, setSelectedDebtId] = useState<string>(debts[0]?.id || '');
  const [debtPaySource, setDebtPaySource] = useState<DebtPaymentSource>(
    availableSurplus > 0 ? 'SURPLUS' : availableSavings > 0 ? 'SAVINGS' : 'POCKET'
  );

  // Evento / Gasto programado por mes
  const [eventMonthKey, setEventMonthKey] = useState<string>(() => getMonthKeyFromDate(0));
  const [eventInstallments, setEventInstallments] = useState<string>('1');
  const [eventCardId, setEventCardId] = useState<string>('CASH');
  const [eventRateMv, setEventRateMv] = useState<string>('0');

  const [savedToast, setSavedToast] = useState<string | null>(null);

  const finishWithToast = (msg: string) => {
    setDesc('');
    setAmountStr('');
    setIsReimbursable(false);
    setSavedToast(msg);
    setTimeout(() => {
      setSavedToast(null);
      onClose();
    }, 700);
  };

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amountStr);
    if (!desc.trim() || isNaN(val) || val <= 0) return;
    addPocketExpense(desc.trim(), val, 'MANUAL', { isReimbursable });
    finishWithToast('¡Gasto registrado!');
  };

  const handleSubmitIncome = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amountStr);
    if (!desc.trim() || isNaN(val) || val <= 0) return;
    addIncomeEntry({
      description: desc.trim(),
      amount: Math.round(val),
      date: new Date().toISOString().split('T')[0],
      category: incomeCategory,
      status: incomeStatus,
    });
    finishWithToast(incomeStatus === 'RECEIVED' ? '¡Ingreso sumado!' : '¡Cuenta por cobrar guardada!');
  };

  const handleSubmitDebtPay = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedDebtId || debts[0]?.id;
    const val = Math.round(parseFloat(amountStr) || 0);
    if (!targetId || val <= 0) return;
    applySavingsToDebt(targetId, val, debtPaySource);
    finishWithToast('¡Abono aplicado a deuda!');
  };

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(parseFloat(amountStr) || 0);
    const inst = Math.max(1, Math.min(36, parseInt(eventInstallments, 10) || 1));
    const rate = inst > 1 ? Math.max(0, parseFloat(eventRateMv) || 0) : 0;
    if (!desc.trim() || val <= 0) return;
    const sim = calculateInstallmentPayment(val, inst, rate);
    addCustomSpecialExpense({
      name: desc.trim(),
      totalAmount: val,
      installments: inst,
      monthlyPayment: sim.monthlyPayment,
      interestRateMv: rate,
      startMonth: eventMonthKey,
      totalWithInterest: sim.totalWithInterest,
      remainingInstallments: inst,
      cardId: eventCardId !== 'CASH' ? eventCardId : undefined,
    });
    finishWithToast('¡Evento programado!');
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Registro rápido"
      subtitle={`Bolsillo hoy: ${formatCop(current.pocketAvailable)} · Excedente libre: ${formatCop(availableSurplus)}`}
    >
      <div className="space-y-4">
        {/* Selector de 4 modos */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <button
            type="button"
            onClick={() => setTab('EXPENSE')}
            className={`min-h-[38px] rounded-xl text-[11px] font-semibold transition-all ${
              tab === 'EXPENSE'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Gasto
          </button>
          <button
            type="button"
            onClick={() => setTab('INCOME')}
            className={`min-h-[38px] rounded-xl text-[11px] font-semibold transition-all ${
              tab === 'INCOME'
                ? 'bg-[var(--accent-teal)] text-white'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Ingreso
          </button>
          <button
            type="button"
            onClick={() => setTab('EVENT')}
            className={`min-h-[38px] rounded-xl text-[11px] font-semibold transition-all ${
              tab === 'EVENT'
                ? 'bg-[var(--accent-amber)] text-black'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Evento
          </button>
          <button
            type="button"
            onClick={() => setTab('DEBT_PAY')}
            className={`min-h-[38px] rounded-xl text-[11px] font-semibold transition-all ${
              tab === 'DEBT_PAY'
                ? 'bg-[var(--accent-blue)] text-white'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            Abono
          </button>
        </div>

        {tab === 'EXPENSE' && (
          <div className="space-y-4">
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
                  className="min-h-[36px] px-3 py-1.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--accent-blue)] text-xs font-medium text-[var(--text-primary)] active:scale-95 transition-all"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmitExpense} className="space-y-3">
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="¿En qué gastaste? (Ej. Almuerzo, Uber)"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] text-base sm:text-sm"
              />
              <input
                type="number"
                inputMode="numeric"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="Valor en COP"
                className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums text-base sm:text-sm"
              />
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer px-1">
                <input
                  type="checkbox"
                  checked={isReimbursable}
                  onChange={(e) => setIsReimbursable(e.target.checked)}
                />
                <span>Es reembolsable (no descontar de mi bolsillo de {formatCop(current.targetBuffer)})</span>
              </label>

              <button
                type="submit"
                disabled={!desc.trim() || !amountStr || parseFloat(amountStr) <= 0}
                className="w-full min-h-[48px] rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-40 shadow-sm"
              >
                {savedToast ? (
                  <>
                    <Check className="w-4 h-4 text-[var(--accent-teal)]" />
                    <span>{savedToast}</span>
                  </>
                ) : (
                  <>
                    <Coffee className="w-4 h-4" />
                    <span>Registrar gasto</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {tab === 'INCOME' && (
          <form onSubmit={handleSubmitIncome} className="space-y-3">
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Concepto (Ej. Horas extras, Reembolso salida)"
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] text-base sm:text-sm"
            />
            <input
              type="number"
              inputMode="numeric"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              placeholder="Valor en COP"
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums text-base sm:text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={incomeCategory}
                onChange={(e) => setIncomeCategory(e.target.value as IncomeCategory)}
                className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                <option value="OVERTIME">Horas extras / Bono</option>
                <option value="REIMBURSEMENT">Reembolso / Cobro</option>
                <option value="YIELD">Rendimiento / Intereses</option>
                <option value="SALARY">Salario / Honorarios</option>
                <option value="OTHER">Otro ingreso</option>
              </select>
              <select
                value={incomeStatus}
                onChange={(e) => setIncomeStatus(e.target.value as 'RECEIVED' | 'PENDING')}
                className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                <option value="RECEIVED">Ya recibido (suma hoy)</option>
                <option value="PENDING">Por cobrar (pendiente)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={!desc.trim() || !amountStr || parseFloat(amountStr) <= 0}
              className="w-full min-h-[48px] rounded-full bg-[var(--accent-teal)] text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-40 shadow-sm"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{savedToast}</span>
                </>
              ) : (
                <>
                  <TrendingUp className="w-4 h-4" />
                  <span>{incomeStatus === 'RECEIVED' ? 'Sumar ingreso al mes' : 'Guardar cuenta por cobrar'}</span>
                </>
              )}
            </button>
          </form>
        )}

        {tab === 'EVENT' && (() => {
          const val = Math.round(parseFloat(amountStr) || 0);
          const inst = Math.max(1, Math.min(36, parseInt(eventInstallments, 10) || 1));
          const rate = inst > 1 ? Math.max(0, parseFloat(eventRateMv) || 0) : 0;
          const preview = val > 0 ? calculateInstallmentPayment(val, inst, rate) : null;

          return (
            <form onSubmit={handleSubmitEvent} className="space-y-3">
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                Programa un gasto futuro (ej. Paseo familiar, SOAT, regalo) en el mes exacto en que se efectuará.
              </p>
              <input
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Nombre del evento (ej. Paseo familiar)"
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base text-[var(--text-primary)]"
              />
              <input
                type="number"
                inputMode="numeric"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="Monto total COP"
                className="w-full min-h-[44px] px-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base font-mono text-[var(--text-primary)]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={eventMonthKey}
                  onChange={(e) => setEventMonthKey(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
                >
                  {[0, 1, 2, 3, 4, 5].map((offset) => {
                    const key = getMonthKeyFromDate(offset);
                    const label = getMonthLabelFromDate(offset);
                    const tag = offset === 0 ? ' (Hoy)' : offset === 1 ? ' (Próx.)' : ` (+${offset}m)`;
                    return (
                      <option key={key} value={key}>
                        {label}{tag}
                      </option>
                    );
                  })}
                </select>
                <select
                  value={eventInstallments}
                  onChange={(e) => {
                    setEventInstallments(e.target.value);
                    if (e.target.value !== '1' && eventCardId !== 'CASH' && eventRateMv === '0') {
                      setEventRateMv('2.1');
                    }
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
                >
                  <option value="1">1 pago (Contado)</option>
                  <option value="2">2 cuotas</option>
                  <option value="3">3 cuotas</option>
                  <option value="6">6 cuotas</option>
                  <option value="12">12 cuotas</option>
                  <option value="18">18 cuotas</option>
                  <option value="24">24 cuotas</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={eventCardId}
                  onChange={(e) => {
                    const nextCard = e.target.value;
                    setEventCardId(nextCard);
                    if (nextCard !== 'CASH' && eventInstallments !== '1' && eventRateMv === '0') {
                      setEventRateMv('2.1');
                    }
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
                >
                  <option value="CASH">Efectivo / Débito</option>
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      Tarjeta {c.alias || c.bankName}
                    </option>
                  ))}
                  {cards.length === 0 && <option value="GENERIC_CARD">Tarjeta de Crédito</option>}
                </select>

                {inst > 1 ? (
                  <div className="flex items-center gap-1.5 px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
                    <span className="text-[11px] text-[var(--text-secondary)] whitespace-nowrap">Tasa % M.V.:</span>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      value={eventRateMv}
                      onChange={(e) => setEventRateMv(e.target.value)}
                      className="w-full min-h-[40px] bg-transparent font-mono text-xs text-right text-[var(--text-primary)] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-center px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[11px] font-mono text-[var(--text-tertiary)]">
                    Sin intereses (1 pago)
                  </div>
                )}
              </div>

              {preview && inst > 1 && (
                <div className="px-3.5 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[var(--text-secondary)]">
                    {inst} cuotas ({rate}% M.V.):
                  </span>
                  <span className="font-bold text-[var(--text-primary)]">
                    {formatCop(preview.monthlyPayment)}/mes · Total {formatCop(preview.totalWithInterest)}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={!desc.trim() || !amountStr || Number(amountStr) <= 0}
                className="w-full min-h-[48px] rounded-2xl bg-[var(--accent-amber)] text-black font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-40"
              >
                {savedToast ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{savedToast}</span>
                  </>
                ) : (
                  <>
                    <span>Programar evento</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          );
        })()}

        {tab === 'DEBT_PAY' && (() => {
          const maxForSource =
            debtPaySource === 'SURPLUS'
              ? availableSurplus
              : debtPaySource === 'SAVINGS'
              ? availableSavings
              : availablePocket;

          return (
            <form onSubmit={handleSubmitDebtPay} className="space-y-3">
              {debts.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] p-3 rounded-xl bg-[var(--surface-sunken)]">
                  No tienes deudas activas registradas para abonar.
                </p>
              ) : (
                <>
                  <select
                    value={selectedDebtId || debts[0]?.id}
                    onChange={(e) => setSelectedDebtId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                  >
                    {debts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} (Saldo: {formatCop(d.remainingBalance)})
                      </option>
                    ))}
                  </select>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-[var(--text-primary)] block">
                      ¿De dónde sale el dinero?
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'SURPLUS' as const, label: 'Excedente', avail: availableSurplus },
                          { id: 'SAVINGS' as const, label: 'Ahorro', avail: availableSavings },
                          { id: 'POCKET' as const, label: 'Bolsillo', avail: availablePocket },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setDebtPaySource(opt.id)}
                          className={`p-2 rounded-xl border text-left transition-all ${
                            debtPaySource === opt.id
                              ? 'bg-[var(--accent-blue-soft)] border-[var(--accent-blue)] text-[var(--text-primary)]'
                              : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <span className="text-[11px] font-semibold block">{opt.label}</span>
                          <span className="text-[10px] font-mono text-[var(--accent-teal)] block">
                            {formatCop(opt.avail)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="number"
                    inputMode="numeric"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    placeholder={`Monto (disp. ${formatCop(maxForSource)})`}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono tabular-nums text-base sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!amountStr || parseFloat(amountStr) <= 0}
                    className="w-full min-h-[48px] rounded-full bg-[var(--accent-blue)] text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-40 shadow-sm"
                  >
                    {savedToast ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>{savedToast}</span>
                      </>
                    ) : (
                      <>
                        <span>Confirmar abono</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </>
              )}
            </form>
          );
        })()}

        <div className="pt-2 border-t border-[var(--border-primary)]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToSimulator();
            }}
            className="w-full min-h-[40px] rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-2"
          >
            <Calculator className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span>¿Compra a cuotas? Probar en el Simulador</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
