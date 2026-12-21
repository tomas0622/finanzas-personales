'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { calculateNextMonthRadar, calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { Compass, CheckCircle2, AlertTriangle, ShieldCheck, Sparkles, Plus, TrendingUp, RotateCcw } from 'lucide-react';

export function NextMonthRadar() {
  const { state, updateNextMonthSavings } = useFinance();
  const radar = calculateNextMonthRadar(state);
  const current = calculateCurrentMonth(state);

  const [inputVal, setInputVal] = useState<string>(
    state.incomes.savingsDic ? state.incomes.savingsDic.toString() : ''
  );
  const [isEditing, setIsEditing] = useState(false);

  const handleSaveSavings = (amount: number) => {
    updateNextMonthSavings(amount);
    setInputVal(amount > 0 ? amount.toString() : '');
    setIsEditing(false);
  };

  const handleApplyNovLeftover = () => {
    const leftover = Math.max(0, current.pocketAvailable);
    handleSaveSavings((state.incomes.savingsDic || 0) + leftover);
  };

  const currentExtraSavings = state.incomes.savingsDic || 0;
  const improvementPercent = radar.baseSurplusForCellExtra > 0 && currentExtraSavings > 0
    ? ((currentExtraSavings / radar.baseSurplusForCellExtra) * 100).toFixed(0)
    : null;

  return (
    <div className="bg-[var(--surface-raised)] rounded-[24px] p-6 sm:p-8 border border-[var(--border-primary)] space-y-6 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-4 border-b border-[var(--border-primary)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--accent-sky)]">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
              Proyección Mes Siguiente
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Balance estimado con tus ingresos, gastos fijos, tarjetas y ahorros
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold border ${
            radar.isViable
              ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/40 shadow-sm'
              : 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-[var(--accent-rose)]/40 shadow-sm'
          }`}
        >
          {radar.isViable ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
          <span>{radar.contrastStatus === 'AHEAD' ? 'Superando Meta' : radar.isViable ? 'Meta en Positivo' : 'Revisar Gastos'}</span>
        </span>
      </div>

      {/* Resumen mensual con contraste */}
      <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-[11px] uppercase font-mono text-[var(--text-secondary)] tracking-wider flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
            Balance proyectado de Diciembre
          </p>

          {currentExtraSavings > 0 && (
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] font-semibold border border-[var(--accent-teal)]/30 flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              +{formatCop(currentExtraSavings)} ahorrados
            </span>
          )}
        </div>

        <p className="text-sm font-medium text-[var(--text-primary)] leading-relaxed">
          {radar.verdictText}
        </p>

        {currentExtraSavings > 0 && (
          <p className="text-xs text-[var(--accent-teal)] font-mono bg-[var(--accent-teal)]/10 p-2.5 rounded-xl border border-[var(--accent-teal)]/20 flex items-center justify-between">
            <span>
              ✓ <strong>Vas mejor de lo planeado:</strong> Tu excedente creció en {formatCop(currentExtraSavings)}
              {improvementPercent ? ` (+${improvementPercent}% vs plan base)` : ''}.
            </span>
            <button
              type="button"
              onClick={() => handleSaveSavings(0)}
              title="Restablecer al plan base"
              className="text-xs opacity-75 hover:opacity-100 flex items-center gap-1 ml-2 text-[var(--text-secondary)]"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </p>
        )}
      </div>

      {/* ── Módulo de Registro de Ahorros para Contrastar ── */}
      <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-[var(--text-primary)] block">
              ¿Ahorraste algo para sumar a Diciembre?
            </span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Registra lo que lograste ahorrar en Noviembre para ver cómo mejora tu balance de cierre de año.
            </span>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="h-[34px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--border-primary)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)] font-medium flex items-center gap-1.5 self-start sm:self-auto transition-all shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
              <span>{currentExtraSavings > 0 ? 'Editar Ahorro' : 'Registrar Ahorro'}</span>
            </button>
          )}
        </div>

        {/* Formulario / Presets rápidos */}
        {isEditing ? (
          <div className="space-y-3 pt-1">
            <div className="flex gap-2">
              <input
                type="number"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder="ej. 200000"
                className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-blue)]"
              />
              <button
                type="button"
                onClick={() => handleSaveSavings(parseFloat(inputVal) || 0)}
                className="px-4 py-2 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-3 py-2 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)]"
              >
                Cancelar
              </button>
            </div>

            {/* Presets Rápidos */}
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-[11px] text-[var(--text-tertiary)] font-mono">Sugeridos:</span>
              {[100000, 200000, 500000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleSaveSavings(val)}
                  className="px-2.5 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--accent-blue)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  +{formatCop(val)}
                </button>
              ))}

              {current.pocketAvailable > 0 && (
                <button
                  type="button"
                  onClick={handleApplyNovLeftover}
                  className="px-3 py-1 rounded-full bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-[11px] font-mono text-[var(--accent-teal)] font-semibold hover:opacity-90"
                >
                  + Traer disponible Nov ({formatCop(current.pocketAvailable)})
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            {[100000, 200000, 500000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => handleSaveSavings(val)}
                className="px-3 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--accent-blue)] text-xs font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
              >
                +{formatCop(val)}
              </button>
            ))}

            {current.pocketAvailable > 0 && currentExtraSavings === 0 && (
              <button
                type="button"
                onClick={handleApplyNovLeftover}
                className="px-3 py-1 rounded-full bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-xs font-mono text-[var(--accent-teal)] font-semibold hover:opacity-90 transition-all flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Traer disponible de Noviembre ({formatCop(current.pocketAvailable)})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Desglose de Factores Críticos de Diciembre */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <p className="text-[var(--text-secondary)] text-[10px] uppercase font-mono font-medium">Ingresos Dic</p>
          <p className="text-base font-bold text-[var(--accent-teal)] font-mono mt-0.5">
            {formatCop(radar.totalIncome)}
          </p>
          <p className="text-[10px] text-[var(--text-tertiary)]">
            Salario + Prima{currentExtraSavings > 0 ? ` (+${formatCop(currentExtraSavings)} ahorro)` : ''}
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <p className="text-[var(--text-secondary)] text-[10px] uppercase font-mono font-medium">Fijos + Cuotas</p>
          <p className="text-base font-bold text-[var(--text-primary)] font-mono mt-0.5">
            {formatCop(radar.fixedExpenses + radar.cuotasAndDebts)}
          </p>
          <p className="text-[10px] text-[var(--text-tertiary)]">Gastos fijos + cuotas activas</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <p className="text-[var(--text-secondary)] text-[10px] uppercase font-mono font-medium">Eventos especiales</p>
          <p className="text-base font-bold text-[var(--accent-amber)] font-mono mt-0.5">
            {formatCop(radar.specialEvents)}
          </p>
          <p className="text-[10px] text-[var(--text-tertiary)]">Gastos puntuales del mes</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <p className="text-[var(--text-secondary)] text-[10px] uppercase font-mono font-medium">Excedente / Balance</p>
          <p className={`text-base font-bold font-mono mt-0.5 ${radar.surplusForCellExtra >= 0 ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-rose)]'}`}>
            {radar.surplusForCellExtra >= 0 ? '+' : ''}{formatCop(radar.surplusForCellExtra)}
          </p>
          <p className="text-[10px] text-[var(--text-tertiary)]">Disponible para ahorro o deuda</p>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-[var(--surface-sunken)] text-[11px] text-[var(--text-secondary)] flex items-center justify-between font-mono">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)]" />
          Bolsillo de {formatCop(radar.targetBuffer)} protegido
        </span>
        <span className="text-[var(--text-primary)] font-semibold">
          {radar.isViable ? 'Garantizado' : 'Por ajustar'}
        </span>
      </div>
    </div>
  );
}