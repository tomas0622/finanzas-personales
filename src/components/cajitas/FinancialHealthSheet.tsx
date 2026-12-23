'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { computeFinancialHealthV4 } from '@/domain/healthAndSimulators';
import { formatCop } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Shield,
  TrendingUp,
  Info,
  ArrowRight,
  Plus,
  Trash2,
} from 'lucide-react';

interface FinancialHealthSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToSimulator: () => void;
  onGoToCajitas: () => void;
  onGoToFuture12M: () => void;
}

export function FinancialHealthSheet({
  isOpen,
  onClose,
  onGoToSimulator,
  onGoToCajitas,
  onGoToFuture12M,
}: FinancialHealthSheetProps) {
  const {
    state,
    transferBetweenCajitas,
    addPersonalAsset,
    deletePersonalAsset,
  } = useFinance();
  const report = computeFinancialHealthV4(state);
  const [selectedMetricInfo, setSelectedMetricInfo] = useState<string | null>(null);

  // Quick deposit to Emergency Fund
  const emergencyCajita = (state.cajitas || []).find((c) => c.goalRole === 'EMERGENCY_FUND');
  const [showEmergencyTopUp, setShowEmergencyTopUp] = useState(false);
  const [emergencyAmtStr, setEmergencyAmtStr] = useState('');

  // PersonalAsset editor
  const [showAssetsEditor, setShowAssetsEditor] = useState(false);
  const [assetName, setAssetName] = useState('');
  const [assetValue, setAssetValue] = useState('');
  const [assetPct, setAssetPct] = useState('100');

  const emergencyGoal3m = report.essentialMonthlyCost * 3;
  const emergencyPct3m =
    emergencyGoal3m > 0
      ? Math.min(100, Math.round((report.emergencyFundBalance / emergencyGoal3m) * 100))
      : 0;

  const handleSaveEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(parseFloat(emergencyAmtStr) || 0);
    if (!emergencyCajita || val <= 0) return;
    transferBetweenCajitas('UNASSIGNED', emergencyCajita.id, val, 'Aporte a Fondo de Emergencia');
    setEmergencyAmtStr('');
    setShowEmergencyTopUp(false);
  };

  const handleAddAsset = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.round(parseFloat(assetValue) || 0);
    const pct = Math.max(1, Math.min(100, parseFloat(assetPct) || 100));
    if (!assetName.trim() || val <= 0) return;
    addPersonalAsset({
      name: assetName.trim(),
      estimatedValue: val,
      ownershipPercent: pct,
    });
    setAssetName('');
    setAssetValue('');
    setAssetPct('100');
  };

  const MetricTile = ({
    id,
    title,
    subtitle,
    value,
    tone = 'neutral',
    explanation,
  }: {
    id: string;
    title: string;
    subtitle?: string;
    value: string;
    tone?: 'neutral' | 'teal' | 'amber' | 'rose';
    explanation: string;
  }) => {
    const isSelected = selectedMetricInfo === id;
    const toneColor =
      tone === 'teal'
        ? 'text-[var(--accent-teal)]'
        : tone === 'amber'
        ? 'text-[var(--accent-amber)]'
        : tone === 'rose'
        ? 'text-[var(--accent-rose)]'
        : 'text-[var(--text-primary)]';

    return (
      <button
        type="button"
        onClick={() => setSelectedMetricInfo(isSelected ? null : id)}
        className="w-full text-left p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--border-active)] transition-all space-y-1.5"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-xs font-semibold text-[var(--text-primary)] block">{title}</span>
            {subtitle && <span className="text-[11px] text-[var(--text-tertiary)] block truncate">{subtitle}</span>}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`text-sm font-bold tabular-nums whitespace-nowrap ${toneColor}`}>{value}</span>
            <Info className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
          </div>
        </div>
        {isSelected && (
          <p className="text-[11px] text-[var(--text-secondary)] pt-1.5 border-t border-[var(--border-primary)] leading-relaxed">
            {explanation}
          </p>
        )}
      </button>
    );
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Salud Financiera"
      subtitle="Toca cualquier indicador para ver cómo se calculó y cómo mejorarlo"
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-5">
        {/* (a) Termómetro de hoy */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Activity className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>1. Termómetro de hoy</span>
          </div>

          <MetricTile
            id="dti"
            title="Peso de tus deudas"
            subtitle="DTI · Cuotas fijas + diferidos > 1 cuota"
            value={`${report.dtiPct}%`}
            tone={report.dtiPct < 25 ? 'teal' : report.dtiPct <= 35 ? 'amber' : 'rose'}
            explanation={`Tus cuotas de créditos fijos y diferidos suman ${formatCop(report.monthlyDebtAndDeferredQuotas)} sobre tu salario base (excluye compras a 1 cuota cubiertas por Cajitas). Mantenerlo por debajo de 25% es óptimo y entre 25%–35% requiere precaución.`}
          />

          <MetricTile
            id="interest"
            title="Plata que se va en intereses"
            subtitle={`Más costosa: ${report.highestInterestName} · Mayor tasa: ${report.highestInterestRateMv}% M.V.`}
            value={`${formatCop(report.monthlyInterestCost)}/mes · ~${formatCop(report.annualInterestCost)}/año`}
            tone={report.monthlyInterestCost === 0 ? 'teal' : 'amber'}
            explanation={`Equivale a ${formatCop(report.annualInterestCost)} al año en intereses. La de mayor costo mensual es "${report.highestInterestName}" (${formatCop(report.highestInterestMonthly)}/mes) y la tasa más alta es "${report.highestInterestRateName}" (${report.highestInterestRateMv}% M.V.).`}
          />

          {report.monthlyInterestCost > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToSimulator();
              }}
              className="w-full min-h-[38px] px-4 rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <span>Simular cómo bajar estos intereses</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}

          <MetricTile
            id="progress"
            title="Progreso del mes"
            subtitle="Ahorro neto en metas + abonos extraordinarios a capital"
            value={`${report.savingsProgressPct}% · ${formatCop(report.savingsProgressAmount)}`}
            tone={report.savingsProgressPct >= 15 ? 'teal' : 'neutral'}
            explanation="Mide el ahorro neto en tus metas/fondo de emergencia más tus abonos extraordinarios a capital frente al ingreso nuevo de este mes (sin contar reservas de tarjeta)."
          />
        </div>

        {/* (b) Radar de alertas 6-12 meses */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <TrendingUp className="w-4 h-4 text-[var(--accent-teal)]" />
            <span>2. Radar de alertas (6–12 meses)</span>
          </div>

          {report.alerts.length === 0 ? (
            <div className="p-3.5 rounded-2xl bg-[var(--accent-teal-soft)] border border-[var(--accent-teal)]/30 text-xs text-[var(--text-primary)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
              <span>Sin alertas de riesgo próximas. Tus fijos, provisiones y cuotas lucen equilibrados.</span>
            </div>
          ) : (
            <div className="space-y-2">
              {report.alerts.map((al) => (
                <div
                  key={al.id}
                  className={`p-3.5 rounded-2xl border text-xs flex items-start justify-between gap-3 ${
                    al.kind === 'RISK'
                      ? 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)]/35'
                      : 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)]/35'
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    {al.kind === 'RISK' ? (
                      <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text-primary)] block">{al.title}</span>
                      <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">{al.detail}</span>
                    </div>
                  </div>
                  {al.actionLabel && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        if (al.actionType === 'CAJITAS') onGoToCajitas();
                        else if (al.actionType === 'FUTURO') onGoToFuture12M();
                        else onGoToSimulator();
                      }}
                      className="px-2.5 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-semibold text-[var(--text-primary)] shrink-0"
                    >
                      {al.actionLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* (c) Blindaje y patrimonio */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Shield className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>3. Blindaje y patrimonio</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-[var(--text-primary)] block">Fondo de Emergencia</span>
                <span className="text-[11px] text-[var(--text-tertiary)] tabular-nums block">
                  1 mes esencial = {formatCop(report.essentialMonthlyCost)} (fijos esenciales + cuotas)
                </span>
              </div>
              <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {report.emergencyMonthsCovered} / 3 meses
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--surface-raised)] overflow-hidden">
              <div style={{ width: `${emergencyPct3m}%` }} className="h-full bg-[var(--accent-teal)] rounded-full" />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] tabular-nums">
              <span>
                Saldo: {formatCop(report.emergencyFundBalance)} · Meta 3m: {formatCop(emergencyGoal3m)}
              </span>
              {emergencyCajita && (
                <button
                  type="button"
                  onClick={() => setShowEmergencyTopUp((p) => !p)}
                  className="text-[var(--accent-blue)] font-semibold"
                >
                  + Guardar ahora
                </button>
              )}
            </div>
            {showEmergencyTopUp && emergencyCajita && (
              <form onSubmit={handleSaveEmergency} className="flex gap-2 pt-1">
                <input
                  type="number"
                  inputMode="numeric"
                  value={emergencyAmtStr}
                  onChange={(e) => setEmergencyAmtStr(e.target.value)}
                  placeholder={`Desde Sin asignar (${formatCop(state.unassignedBalance || 0)})`}
                  className="flex-1 min-h-[36px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs tabular-nums"
                />
                <button type="submit" className="px-3.5 rounded-xl bg-[var(--accent-teal)] text-white text-xs font-semibold">
                  Guardar
                </button>
              </form>
            )}
          </div>

          <div className="space-y-2">
            <MetricTile
              id="networth"
              title="Patrimonio Neto"
              subtitle={
                report.netWorthDelta !== null
                  ? `Variación vs. mes anterior: ${report.netWorthDelta >= 0 ? '+' : ''}${formatCop(report.netWorthDelta)}`
                  : 'Se comparará automáticamente al cerrar tu primer mes'
              }
              value={formatCop(report.netWorth)}
              tone={report.netWorth >= 0 ? 'teal' : 'amber'}
              explanation="Suma tu saldo líquido en cuentas más el % tuyo de bienes registrados, menos deudas y tarjetas."
            />

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAssetsEditor((p) => !p)}
                className="text-xs font-semibold text-[var(--accent-blue)] inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showAssetsEditor ? 'Ocultar bienes' : 'Agregar / editar bienes'}</span>
              </button>
            </div>

            {showAssetsEditor && (
              <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2.5">
                {(state.assets || []).map((ast) => (
                  <div key={ast.id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-[var(--surface-raised)]">
                    <div>
                      <span className="font-semibold text-[var(--text-primary)] block">{ast.name}</span>
                      <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                        Valor: {formatCop(ast.estimatedValue)} · Propiedad: {ast.ownershipPercent}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deletePersonalAsset(ast.id)}
                      className="p-1 text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                <form onSubmit={handleAddAsset} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={assetName}
                    onChange={(e) => setAssetName(e.target.value)}
                    placeholder="Bien (ej. Moto XTZ)"
                    className="min-h-[38px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs sm:col-span-2"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    value={assetValue}
                    onChange={(e) => setAssetValue(e.target.value)}
                    placeholder="Valor COP"
                    className="min-h-[38px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs tabular-nums"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={assetPct}
                      onChange={(e) => setAssetPct(e.target.value)}
                      title="% de propiedad"
                      className="w-16 min-h-[38px] px-2 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-center tabular-nums"
                    />
                    <button type="submit" className="flex-1 px-3 rounded-xl bg-[var(--accent-blue)] text-white text-xs font-semibold">
                      Guardar
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
