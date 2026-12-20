'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { generatePayoffSchedule, getConsolidatedCards, formatCop } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { DebtLiquidationTable } from '@/components/revolut/DebtLiquidationTable';
import { StatementUploader } from '@/components/revolut/StatementUploader';
import { FinanceEditorSheet } from '@/components/wallet/FinanceEditorSheet';
import { FileText, SlidersHorizontal, ChevronRight, TrendingDown } from 'lucide-react';

export function DebtFutureSummary() {
  const { state } = useFinance();
  const schedule = generatePayoffSchedule(state);
  const cards = getConsolidatedCards(state);
  const totalCardDebt = cards.reduce((sum, c) => sum + c.totalDebt, 0);

  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [isUploaderOpen, setIsUploaderOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  return (
    <div
      style={{ boxShadow: 'var(--card-shadow)' }}
      className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-8 border border-[var(--border-primary)] space-y-5"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
            Ruta a deuda $0
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Tus compromisos actuales y horizonte de liquidación
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsEditorOpen(true)}
          className="min-h-[38px] px-3.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--border-active)] text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5 active:scale-95 transition-all"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
          <span>Editar deudas</span>
        </button>
      </div>

      {/* 3 datos clave limpios */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)]">
          <span className="text-[11px] text-[var(--text-secondary)] block">Deuda prioritaria</span>
          <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5">
            {formatCop(state.debts.cellCurrentBalance)}
          </span>
          <span className="text-[11px] text-[var(--accent-teal)] font-medium block mt-1">
            Estimado a $0 en {schedule.cellMonthsToZero} meses
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)]">
          <span className="text-[11px] text-[var(--text-secondary)] block">Total tarjetas ({cards.length})</span>
          <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5">
            {formatCop(totalCardDebt)}
          </span>
          <span className="text-[11px] text-[var(--accent-blue)] font-medium block mt-1">
            Amortizado en {schedule.nuMonthsToZero} meses
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)]">
          <span className="text-[11px] text-[var(--text-secondary)] block">Cuotas fijas (Vehículo + Edu)</span>
          <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums block mt-0.5">
            {formatCop(state.debts.motoMonthly + state.debts.uniMonthly)}/mes
          </span>
          <span className="text-[11px] text-[var(--text-tertiary)] block mt-1">
            Educación cuota {state.debts.uniCurrentInstallment}/{state.debts.uniTotalInstallments}
          </span>
        </div>
      </div>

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
