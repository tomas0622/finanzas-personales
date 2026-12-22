'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop, getMonthLabelFromDate } from '@/domain/financialEngine';
import { BankWalletCarousel } from '@/components/wallet/BankWalletCarousel';
import { FinanceEditorSheet } from '@/components/wallet/FinanceEditorSheet';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';

interface TodayOverviewProps {
  onGoToExpenses: () => void;
}

export function TodayOverview({ onGoToExpenses }: TodayOverviewProps) {
  const { state } = useFinance();
  const current = calculateCurrentMonth(state);
  const monthLabel = state.currentMonthLabel || getMonthLabelFromDate(0);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editorSection, setEditorSection] = useState<'INCOMES' | 'DEBTS'>('INCOMES');

  const getStatus = () => {
    switch (current.status) {
      case 'POSITIVE':
        return {
          pill: 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/25',
          number: 'text-[var(--accent-teal)]',
          bar: 'bg-[var(--accent-teal)]',
          icon: <CheckCircle2 className="w-4 h-4 shrink-0" />,
          label: 'Meta cumplida',
        };
      case 'WARNING':
        return {
          pill: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-[var(--accent-amber)]/25',
          number: 'text-[var(--accent-amber)]',
          bar: 'bg-[var(--accent-amber)]',
          icon: <AlertTriangle className="w-4 h-4 shrink-0" />,
          label: 'Margen ajustado',
        };
      case 'NEGATIVE':
        return {
          pill: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-[var(--accent-rose)]/25',
          number: 'text-[var(--accent-rose)]',
          bar: 'bg-[var(--accent-rose)]',
          icon: <XCircle className="w-4 h-4 shrink-0" />,
          label: 'Déficit mensual',
        };
    }
  };

  const st = getStatus();
  const pocketPct = current.targetBuffer > 0
    ? Math.min(100, Math.max(0, (current.pocketAvailable / current.targetBuffer) * 100))
    : 0;

  return (
    <section className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 space-y-6 sm:space-y-8">
      
      {/* ══════════ BLOQUE 1: SALDO LIBRE + BOLSILLO PERSONAL ══════════ */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-5 sm:p-8 space-y-6"
      >
        {/* Fila superior: Estado + Mes Actual + Editar */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${st.pill}`}>
              {st.icon}
              <span>{st.label}</span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
              Mes actual: <strong className="text-[var(--text-primary)]">{monthLabel}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditorSection('INCOMES');
              setIsEditorOpen(true);
            }}
            className="min-h-[38px] px-3.5 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] border border-[var(--border-primary)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 active:scale-95 transition-all"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span>Editar cifras</span>
          </button>
        </div>

        {/* Cifra Protagonista */}
        <div className="space-y-1">
          <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
            Dinero libre en {monthLabel}
          </p>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <span className={`text-4xl sm:text-6xl font-bold tracking-tight font-mono tabular-nums ${st.number}`}>
              {formatCop(current.netFreeMoney)}
            </span>
            {current.marginVsBuffer !== 0 && (
              <span className="text-xs font-mono text-[var(--text-secondary)] tabular-nums">
                ({current.marginVsBuffer > 0 ? '+' : ''}{formatCop(current.marginVsBuffer)} vs meta)
              </span>
            )}
          </div>
        </div>

        {/* Barra de Bolsillo Personal */}
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)] block">
                Bolsillo personal disponible hoy
              </span>
              <span className="text-lg sm:text-xl font-mono font-bold text-[var(--text-primary)] tabular-nums">
                {formatCop(current.pocketAvailable)}
                <span className="text-xs font-normal text-[var(--text-tertiary)] ml-1.5">
                  de {formatCop(current.targetBuffer)}
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={onGoToExpenses}
              className="min-h-[40px] px-4 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-transform shadow-sm shrink-0"
            >
              <span>Ver en Gastos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-full h-2.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] overflow-hidden">
            <div
              style={{ width: `${pocketPct}%` }}
              className={`h-full rounded-full transition-all duration-500 ${st.bar}`}
            />
          </div>
        </div>

        {/* Métricas limpias (incluye Eventos del mes cuando existen) */}
        <div className={`grid gap-2.5 sm:gap-4 pt-1 ${current.specialExpensesTotal > 0 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
          <button
            type="button"
            onClick={() => {
              setEditorSection('INCOMES');
              setIsEditorOpen(true);
            }}
            className="text-left p-3 rounded-2xl bg-[var(--surface-sunken)] hover:border-[var(--border-active)] border border-transparent transition-colors"
          >
            <span className="text-[11px] text-[var(--text-secondary)] block">Ingresos</span>
            <span className="text-sm sm:text-base font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5 truncate">
              {formatCop(current.totalIncome)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditorSection('DEBTS');
              setIsEditorOpen(true);
            }}
            className="text-left p-3 rounded-2xl bg-[var(--surface-sunken)] hover:border-[var(--border-active)] border border-transparent transition-colors"
          >
            <span className="text-[11px] text-[var(--text-secondary)] block">Fijos y cuotas</span>
            <span className="text-sm sm:text-base font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5 truncate">
              {formatCop(current.activeFixedExpenses + current.cuotasAndDebtsTotal)}
            </span>
            {current.creditFixedExpenses > 0 && (
              <span className="text-[10px] text-[var(--text-tertiary)] block mt-0.5 truncate">
                Incl. {formatCop(current.creditFixedExpenses)} prov. crédito
              </span>
            )}
          </button>

          <div className="p-3 rounded-2xl bg-[var(--surface-sunken)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">Tarjetas mes</span>
            <span className="text-sm sm:text-base font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5 truncate">
              {formatCop(current.nuPayment)}
            </span>
          </div>

          {current.specialExpensesTotal > 0 && (
            <div className="p-3 rounded-2xl bg-[var(--surface-sunken)]">
              <span className="text-[11px] text-[var(--text-secondary)] block">Eventos del mes</span>
              <span className="text-sm sm:text-base font-mono font-bold text-[var(--accent-amber)] tabular-nums block mt-0.5 truncate">
                {formatCop(current.specialExpensesTotal)}
              </span>
            </div>
          )}
        </div>
      </motion.div>

      {/* ══════════ BLOQUE 2: WALLET MULTI-BANCO DESLIZABLE ══════════ */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
        <BankWalletCarousel compact />
      </motion.div>

      <FinanceEditorSheet
        isOpen={isEditorOpen}
        onClose={() => setIsEditorOpen(false)}
        initialSection={editorSection}
      />
    </section>
  );
}
