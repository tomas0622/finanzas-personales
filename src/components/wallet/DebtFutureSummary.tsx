'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import {
  calculateCurrentMonth,
  generatePayoffSchedule,
  getConsolidatedCards,
  getConsolidatedDebts,
  getMonthlyEquivalent,
  formatCop,
} from '@/domain/financialEngine';
import { DebtPaymentSource } from '@/types/finance';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { DebtLiquidationTable } from '@/components/revolut/DebtLiquidationTable';
import { StatementUploader } from '@/components/revolut/StatementUploader';
import { FinanceEditorSheet } from '@/components/wallet/FinanceEditorSheet';
import {
  FileText,
  SlidersHorizontal,
  ChevronRight,
  TrendingDown,
  Wallet,
  Trash2,
  ArrowUpRight,
} from 'lucide-react';

export function DebtFutureSummary() {
  const { state, applySavingsToDebt, deleteDebtPayment, updateCustomDebt } = useFinance();
  const schedule = generatePayoffSchedule(state);
  const current = calculateCurrentMonth(state);
  const cards = getConsolidatedCards(state);
  const debtsList = getConsolidatedDebts(state).filter((d) => d.isActive);
  const payments = state.debtPayments || [];

  const totalCardDebt = cards.reduce((sum, c) => sum + c.totalDebt, 0);
  const totalOtherDebtBalance = debtsList.reduce((sum, d) => sum + d.remainingBalance, 0);
  const totalMonthlyQuotas = debtsList.reduce(
    (sum, d) => sum + getMonthlyEquivalent(d.monthlyQuota, d.frequency),
    0
  );

  const surplusAvail = Math.max(0, current.marginVsBuffer);
  const savingsAvail = Math.max(0, state.incomes.savingsDic || 0);
  const pocketAvail = Math.max(0, current.pocketAvailable);

  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const [payingDebtId, setPayingDebtId] = useState<string | null>(null);
  const [paySource, setPaySource] = useState<DebtPaymentSource>(
    surplusAvail > 0 ? 'SURPLUS' : savingsAvail > 0 ? 'SAVINGS' : 'POCKET'
  );
  const [payAmountStr, setPayAmountStr] = useState('');
  const [confirmPayId, setConfirmPayId] = useState<string | null>(null);

  const sourceMax =
    paySource === 'SURPLUS' ? surplusAvail : paySource === 'SAVINGS' ? savingsAvail : pocketAvail;

  const handleConfirmPayment = (e: React.FormEvent, debtId: string) => {
    e.preventDefault();
    const amt = Math.round(parseFloat(payAmountStr) || 0);
    if (amt <= 0) return;
    applySavingsToDebt(debtId, amt, paySource);
    setPayAmountStr('');
    setPayingDebtId(null);
  };

  return (
    <div
      style={{ boxShadow: 'var(--card-shadow)' }}
      className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-8 border border-[var(--border-primary)] space-y-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            Mis Deudas, Créditos y Ruta a $0
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Visualiza cada crédito, registra abonos eligiendo de dónde sale el dinero y revisa su historial.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsEditorOpen(true)}
          className="min-h-[38px] px-3.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--border-active)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 active:scale-95 transition-all shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          <span>Editar deudas</span>
        </button>
      </div>

      {/* 3 datos clave limpios */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)]">
          <span className="text-[11px] text-[var(--text-secondary)] block">Saldo en deudas ({debtsList.length})</span>
          <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5">
            {formatCop(totalOtherDebtBalance)}
          </span>
          <span className="text-[11px] text-[var(--accent-teal)] font-medium block mt-1">
            {totalOtherDebtBalance > 0
              ? `En ${schedule.cellMonthsToZero}m (con excedente) · ${schedule.minPayMonthsToZero}m (solo cuotas)`
              : 'Sin saldo pendiente'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)]">
          <span className="text-[11px] text-[var(--text-secondary)] block">Total tarjetas ({cards.length})</span>
          <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5">
            {formatCop(totalCardDebt)}
          </span>
          <span className="text-[11px] text-[var(--accent-blue)] font-medium block mt-1">
            {totalCardDebt > 0
              ? `Amortizado en ${schedule.nuMonthsToZero} meses`
              : 'Sin deuda en tarjetas'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)]">
          <span className="text-[11px] text-[var(--text-secondary)] block">Cuotas activas del mes</span>
          <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5">
            {formatCop(totalMonthlyQuotas)}/mes
          </span>
          <span className="text-[11px] text-[var(--text-tertiary)] block mt-1 truncate">
            {debtsList.length > 0
              ? debtsList.map((d) => d.name).join(' · ')
              : 'Toca "Editar deudas" para agregar'}
          </span>
        </div>
      </div>

      {/* Listado claro de cada deuda / crédito con botón Abonar */}
      {debtsList.length > 0 && (
        <div className="space-y-2.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)] block">
            Tus créditos y deudas activas
          </span>
          {debtsList.map((d) => {
            const isPaying = payingDebtId === d.id;
            return (
              <div
                key={d.id}
                className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-[var(--text-primary)] block truncate">
                      {d.name}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-secondary)] tabular-nums mt-0.5">
                      <span>Cuota: {formatCop(d.monthlyQuota)}/m</span>
                      <span>·</span>
                      <label className="inline-flex items-center gap-1">
                        <span>Tasa:</span>
                        <input
                          type="number"
                          step="0.05"
                          min={0}
                          value={d.interestRateMv ?? 0}
                          onChange={(e) =>
                            updateCustomDebt(d.id, {
                              interestRateMv: Math.max(0, parseFloat(e.target.value) || 0),
                            })
                          }
                          aria-label={`Tasa M.V. de ${d.name}`}
                          className="w-14 px-1.5 py-0.5 rounded-lg bg-[var(--surface-raised)] border border-[var(--border-primary)] text-center tabular-nums text-[11px]"
                        />
                        <span>% M.V.</span>
                      </label>
                      {d.extraPaymentThisMonth > 0 && (
                        <span>· Abonado mes: {formatCop(d.extraPaymentThisMonth)}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--text-tertiary)] block">Saldo</span>
                      <span className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                        {d.remainingBalance === 0 ? '$0' : formatCop(d.remainingBalance)}
                      </span>
                    </div>
                    {d.remainingBalance === 0 ? (
                      <span className="px-2.5 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-medium text-[var(--text-secondary)]">
                        Cuota compartida
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setPayingDebtId(isPaying ? null : d.id);
                          setPayAmountStr('');
                        }}
                        className="min-h-[36px] px-3.5 rounded-full bg-[var(--accent-blue)] text-white text-xs font-semibold flex items-center gap-1 active:scale-95 transition-all"
                      >
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        <span>{isPaying ? 'Cerrar' : 'Abonar'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {isPaying && (
                  <form
                    onSubmit={(e) => handleConfirmPayment(e, d.id)}
                    className="pt-3 border-t border-[var(--border-primary)] space-y-3"
                  >
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-[var(--text-primary)] block">
                        ¿De dónde sale este abono?
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(
                          [
                            {
                              id: 'SURPLUS' as const,
                              label: 'Excedente libre',
                              desc: 'Sobrante sobre tus $800k',
                              avail: surplusAvail,
                            },
                            {
                              id: 'SAVINGS' as const,
                              label: 'Ahorro trasladado',
                              desc: 'Ahorro extra guardado',
                              avail: savingsAvail,
                            },
                            {
                              id: 'POCKET' as const,
                              label: 'Bolsillo mensual',
                              desc: 'Descuenta de tu bolsillo hoy',
                              avail: pocketAvail,
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPaySource(opt.id)}
                            className={`text-left p-2.5 rounded-xl border text-xs transition-all ${
                              paySource === opt.id
                                ? 'bg-[var(--accent-blue-soft)] border-[var(--accent-blue)] text-[var(--text-primary)]'
                                : 'bg-[var(--surface-raised)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <span className="font-semibold block">{opt.label}</span>
                            <span className="text-[10px] block opacity-80">{opt.desc}</span>
                            <span className="text-[11px] font-mono font-bold text-[var(--accent-teal)] block mt-0.5">
                              Disp: {formatCop(opt.avail)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={payAmountStr}
                        onChange={(e) => setPayAmountStr(e.target.value)}
                        placeholder={`Monto a abonar (disp. ${formatCop(sourceMax)})`}
                        className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!payAmountStr || parseFloat(payAmountStr) <= 0}
                        className="min-h-[42px] px-4 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold disabled:opacity-40"
                      >
                        Confirmar abono
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Trazabilidad de Abonos registrados */}
      {payments.length > 0 && (
        <div className="space-y-2 pt-1">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            Historial de abonos ({payments.length})
          </span>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {payments.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--text-primary)] block truncate">
                    Abono a {p.debtName}
                  </span>
                  <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                    {p.date} ·{' '}
                    {p.source === 'SURPLUS'
                      ? 'Excedente libre'
                      : p.source === 'POCKET'
                      ? 'Bolsillo mensual'
                      : 'Ahorro trasladado'}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono font-bold text-[var(--accent-teal)]">
                    {formatCop(p.amount)}
                  </span>
                  {confirmPayId === p.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deleteDebtPayment(p.id);
                          setConfirmPayId(null);
                        }}
                        className="px-2 py-1 rounded-full text-[10px] font-semibold bg-[var(--accent-rose)] text-white"
                      >
                        ¿Borrar?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmPayId(null)}
                        className="px-2 py-1 rounded-full text-[10px] bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-secondary)]"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Revertir abono ${p.debtName}`}
                      onClick={() => setConfirmPayId(p.id)}
                      className="min-w-[30px] min-h-[30px] rounded-full flex items-center justify-center text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Acciones bajo demanda (Progressive Disclosure) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => setIsScheduleOpen(true)}
          className="min-h-[46px] px-4 rounded-2xl bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-between active:scale-[0.98] transition-all"
        >
          <span className="flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-[var(--accent-teal)]" />
            <span>Ver cronograma y curva mes a mes</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
        </button>

        <button
          type="button"
          onClick={() => setIsUploaderOpen(true)}
          className="min-h-[46px] px-4 rounded-2xl bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-between active:scale-[0.98] transition-all"
        >
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>Importar extracto PDF / CSV</span>
          </span>
          <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)]" />
        </button>
      </div>

      <BottomSheet
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        title="Cronograma de liquidación"
        subtitle="Proyección mes a mes hasta llegar a $0"
        maxWidthClass="sm:max-w-4xl"
      >
        <DebtLiquidationTable />
      </BottomSheet>

      <BottomSheet
        isOpen={isUploaderOpen}
        onClose={() => setIsUploaderOpen(false)}
        title="Conciliar extractos"
        subtitle="Lee archivos PDF o CSV en tu dispositivo de forma 100% privada"
        maxWidthClass="sm:max-w-3xl"
      >
        <StatementUploader />
      </BottomSheet>

      <FinanceEditorSheet
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        initialSection="DEBTS"
      />
    </div>
  );
}
