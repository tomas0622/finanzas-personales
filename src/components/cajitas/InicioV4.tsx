'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { assertLiquidityInvariant } from '@/domain/cajitasEngine';
import { computeFinancialHealthV4 } from '@/domain/healthAndSimulators';
import { calculateCurrentMonth, formatCop, getConsolidatedCards } from '@/domain/financialEngine';
import { Landmark, Sparkles, CreditCard, Wallet, Activity, ArrowRight, ChevronRight } from 'lucide-react';
import { AccountsOnboardingModal } from './AccountsOnboardingModal';
import { FinancialHealthSheet } from './FinancialHealthSheet';

interface InicioV4Props {
  onGoToCajitas: () => void;
  onGoToCards: () => void;
  onGoToMovements: () => void;
  onGoToSimulator: () => void;
  onGoToFuture12M: () => void;
}

export function InicioV4({ onGoToCajitas, onGoToCards, onGoToMovements, onGoToSimulator, onGoToFuture12M }: InicioV4Props) {
  const { state, payCreditCardFromReserve } = useFinance();
  const [forceAccountsModal, setForceAccountsModal] = useState(false);
  const [isHealthOpen, setIsHealthOpen] = useState(false);

  const invariant = assertLiquidityInvariant(state);
  const current = calculateCurrentMonth(state);
  const health = computeFinancialHealthV4(state);
  const cards = getConsolidatedCards(state);
  const cajitas = state.cajitas || [];
  const accounts = state.accounts || [];

  const pocketCajita = cajitas.find((c) => c.cajitaType === 'POCKET');
  const pocketBalance = pocketCajita ? pocketCajita.balance : current.pocketAvailable;

  const now = new Date();
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, lastDay - now.getDate() + 1);
  const dailySafe = Math.round(Math.max(0, pocketBalance) / daysLeft);

  const reserves = cajitas.filter((c) => c.cajitaType === 'CREDIT_CARD_RESERVE' && c.isActive);
  const totalReservedNext = reserves.reduce((s, r) => s + Math.max(0, r.reservedNextStatement || 0), 0);
  const totalReservedForCards = reserves.reduce((s, r) => {
    const nextRes = Math.max(0, r.reservedNextStatement || 0);
    const curRes =
      typeof r.reservedCurrentStatement === 'number'
        ? Math.max(0, r.reservedCurrentStatement)
        : Math.max(0, r.balance - nextRes);
    return s + curRes;
  }, 0);
  const totalCardMin = cards.reduce((s, c) => s + (c.statements?.[0]?.minimumPayment ?? c.minimumPayment ?? 0), 0);
  const cardCoveragePct = totalCardMin > 0 ? Math.min(100, Math.round((totalReservedForCards / totalCardMin) * 100)) : 100;

  return (
    <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-5">
      {/* Bloque Principal: Saldo Líquido + Sin Asignar + Cuadrar Bancos */}
      <div
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="bg-[var(--surface-raised)] rounded-[26px] p-5 sm:p-7 border border-[var(--border-primary)] space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)] font-medium block">
              {state.currentMonthLabel || 'Este mes'} · {accounts.length} {accounts.length === 1 ? 'cuenta' : 'cuentas'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums mt-1">
              {formatCop(invariant.sumAccounts)}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Plata líquida total en tus cuentas bancarias y efectivo
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setForceAccountsModal(true)}
              className="min-h-[40px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Landmark className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              <span>Cuadrar con bancos</span>
            </button>
            <button
              type="button"
              onClick={onGoToCajitas}
              className="min-h-[40px] px-4 rounded-full bg-[var(--accent-blue)] text-white text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ir a Cajitas / Fondear</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">Disponible sin asignar</span>
            <span className="text-xl font-bold text-[var(--accent-teal)] tabular-nums block mt-0.5">
              {formatCop(invariant.unassignedBalance)}
            </span>
            <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
              Listo para repartir en tus Cajitas
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">Guardado en Cajitas ({cajitas.filter((c) => c.isActive).length})</span>
            <span className="text-xl font-bold text-[var(--accent-blue)] tabular-nums block mt-0.5">
              {formatCop(invariant.sumCajitas)}
            </span>
            <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
              Fijos, Bolsillo, Metas y Reservas
            </span>
          </div>
        </div>
      </div>

      {/* Tarjetas Ejecutivas: Bolsillo Libre + Cobertura de Tarjetas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          style={{ boxShadow: 'var(--card-shadow)' }}
          className="bg-[var(--surface-raised)] rounded-[24px] p-5 border border-[var(--border-primary)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[var(--accent-teal)]" />
              Bolsillo Libre
            </span>
            <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
              Ritmo: {formatCop(dailySafe)}/día
            </span>
          </div>
          <span
            className={`text-2xl font-bold tabular-nums block ${
              pocketBalance < 0 ? 'text-[var(--accent-rose)]' : 'text-[var(--text-primary)]'
            }`}
          >
            {formatCop(pocketBalance)}
          </span>
          <p className="text-xs text-[var(--text-secondary)]">
            {pocketBalance < 0
              ? 'Tu bolsillo está en negativo. Toca "Ir a Cajitas" para cubrirlo desde Sin asignar.'
              : `Te quedan ${daysLeft} días del mes. Puedes gastar ~${formatCop(dailySafe)} al día sin tocar tus fijos.`}
          </p>
        </div>

        <div
          style={{ boxShadow: 'var(--card-shadow)' }}
          className="bg-[var(--surface-raised)] rounded-[24px] p-5 border border-[var(--border-primary)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[var(--accent-blue)]" />
              Cobertura Próximo Pago Tarjetas
            </span>
            <span className="text-xs font-bold tabular-nums text-[var(--accent-blue)]">{cardCoveragePct}%</span>
          </div>
          <div className="flex items-baseline justify-between tabular-nums">
            <span className="text-xl font-bold text-[var(--text-primary)]">
              {formatCop(totalReservedForCards)}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">
              de {formatCop(totalCardMin)} mínimo
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[var(--surface-sunken)] overflow-hidden">
            <div style={{ width: `${cardCoveragePct}%` }} className="h-full bg-[var(--accent-blue)] rounded-full" />
          </div>
          {totalReservedNext > 0 && (
            <p className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
              + {formatCop(totalReservedNext)} reservados para el próximo corte
            </p>
          )}
          {cards.length > 0 && totalCardMin > 0 && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={onGoToCards}
                className="text-xs font-semibold text-[var(--accent-blue)] inline-flex items-center gap-1"
              >
                <span>Ver tarjetas y cuotas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              {totalReservedForCards > 0 && (
                <button
                  type="button"
                  onClick={() => payCreditCardFromReserve(cards[0].id, accounts[0]?.id, Math.min(totalReservedForCards, totalCardMin))}
                  className="px-3 py-1 rounded-full bg-[var(--accent-teal)] text-white text-[11px] font-semibold"
                >
                  Pagar desde Reserva
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Semáforo Compacto de Salud Financiera (toca para abrir los 3 bloques) */}
      <button
        type="button"
        onClick={() => setIsHealthOpen(true)}
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="w-full text-left bg-[var(--surface-raised)] rounded-[24px] p-5 border border-[var(--border-primary)] hover:border-[var(--border-active)] flex items-center justify-between gap-4 transition-all active:scale-[0.99]"
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              health.overallStatus === 'HEALTHY'
                ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]'
                : health.overallStatus === 'CAUTION'
                ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)]'
            }`}
          >
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Salud Financiera:{' '}
              {health.overallStatus === 'HEALTHY'
                ? 'Estable'
                : health.overallStatus === 'CAUTION'
                ? 'Precaución'
                : 'Alerta'}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Peso de deudas: <strong className="font-mono">{health.dtiPct}%</strong> · Emergencia:{' '}
              <strong className="font-mono">{health.emergencyMonthsCovered}m</strong> · Toca para ver alertas y patrimonio
            </p>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-[var(--text-tertiary)] shrink-0" />
      </button>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onGoToMovements}
          className="min-h-[36px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          Ver trazabilidad completa ({(state.transactions || []).length})
        </button>
      </div>

      {forceAccountsModal && (
        <AccountsOnboardingModal forceOpen onCloseForce={() => setForceAccountsModal(false)} />
      )}
      <FinancialHealthSheet
        isOpen={isHealthOpen}
        onClose={() => setIsHealthOpen(false)}
        onGoToSimulator={onGoToSimulator}
        onGoToCajitas={onGoToCajitas}
        onGoToFuture12M={onGoToFuture12M}
      />
    </div>
  );
}
