'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { computeFinancialHealthV4 } from '@/domain/healthAndSimulators';
import { formatCop } from '@/domain/financialEngine';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { Activity, AlertTriangle, CheckCircle2, Shield, TrendingUp, Info, ArrowRight } from 'lucide-react';

interface FinancialHealthSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToSimulator: () => void;
}

export function FinancialHealthSheet({ isOpen, onClose, onGoToSimulator }: FinancialHealthSheetProps) {
  const { state } = useFinance();
  const report = computeFinancialHealthV4(state);
  const [selectedMetricInfo, setSelectedMetricInfo] = useState<string | null>(null);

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
        className="w-full text-left p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--border-active)] transition-all space-y-1"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-xs font-semibold text-[var(--text-primary)] block">{title}</span>
            {subtitle && <span className="text-[10px] font-mono text-[var(--text-tertiary)] block">{subtitle}</span>}
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`text-sm font-mono font-bold tabular-nums ${toneColor}`}>{value}</span>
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
      subtitle="Toca cualquier métrica para ver cómo se calculó y cómo mejorarla"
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
            subtitle="DTI · Cuotas fijas + diferidos >1 cuota"
            value={`${report.dtiPct}%`}
            tone={report.dtiPct <= 30 ? 'teal' : report.dtiPct <= 35 ? 'amber' : 'rose'}
            explanation={`Tus cuotas de créditos y compras diferidas suman ${formatCop(report.monthlyDebtAndDeferredQuotas)} frente a ${formatCop(report.monthlyIncome)} de ingreso (no incluye compras a 1 cuota cubiertas por Cajitas). Lo ideal es mantenerlo bajo 30%.`}
          />

          <MetricTile
            id="interest"
            title="Plata que se va en intereses"
            subtitle={`Más costosa: ${report.highestInterestName}`}
            value={`${formatCop(report.monthlyInterestCost)}/mes`}
            tone={report.monthlyInterestCost === 0 ? 'teal' : 'amber'}
            explanation={`Equivale a ${formatCop(report.annualInterestCost)} al año solo en intereses. "${report.highestInterestName}" genera ${formatCop(report.highestInterestMonthly)}/mes; adelantar capital allí es tu mejor retorno.`}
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
            subtitle="Ahorro en metas + abonos a capital de deuda"
            value={`${report.savingsProgressPct}% (${formatCop(report.savingsProgressAmount)})`}
            tone={report.savingsProgressPct >= 15 ? 'teal' : 'neutral'}
            explanation="Suma lo que guardaste en Metas/Fondo de Emergencia más tus abonos extraordinarios a capital de deudas (excluye reservas de tarjeta). Intenta acercarte al 15%-20%."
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
                  className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                    al.kind === 'RISK'
                      ? 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)]/35'
                      : 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)]/35'
                  }`}
                >
                  {al.kind === 'RISK' ? (
                    <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold text-[var(--text-primary)] block">{al.title}</span>
                    <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">{al.detail}</span>
                  </div>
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

          <MetricTile
            id="emergency"
            title="Fondo de Emergencia"
            subtitle={`1 mes esencial = ${formatCop(report.essentialMonthlyCost)}`}
            value={`${report.emergencyMonthsCovered} meses`}
            tone={report.emergencyMonthsCovered >= 3 ? 'teal' : report.emergencyMonthsCovered >= 1 ? 'amber' : 'rose'}
            explanation={`Tienes ${formatCop(report.emergencyFundBalance)} en tu Cajita de Fondo de Emergencia (sin contar reservas de tarjeta ni eventos). La meta recomendada es cubrir de 3 a 6 meses esenciales.`}
          />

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
            explanation="Suma tu saldo líquido en cuentas + bienes registrados (según tu % de propiedad) menos tus deudas y tarjetas. Cada abono a capital y cada peso ahorrado lo hace crecer."
          />
        </div>
      </div>
    </BottomSheet>
  );
}
