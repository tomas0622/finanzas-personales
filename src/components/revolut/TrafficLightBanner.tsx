'use client';

import React from 'react';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { NuCard3D } from '@/components/hero/NuCard3D';
import { CheckCircle2, AlertTriangle, XCircle, ArrowUpRight, ArrowDownRight, ShieldCheck, Sparkles } from 'lucide-react';

export function TrafficLightBanner() {
  const { state } = useFinance();
  const current = calculateCurrentMonth(state);

  const getStatusColor = () => {
    switch (current.status) {
      case 'POSITIVE':
        return {
          pill: 'bg-[var(--accent-teal-soft)] text-[#00A87E] border-[#00A87E]/30',
          numberColor: 'text-[#00A87E]',
          icon: <CheckCircle2 className="w-4 h-4 text-[#00A87E]" />,
        };
      case 'WARNING':
        return {
          pill: 'bg-[var(--accent-amber-soft)] text-[#F59E0B] border-[#F59E0B]/30',
          numberColor: 'text-[#F59E0B]',
          icon: <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />,
        };
      case 'NEGATIVE':
        return {
          pill: 'bg-[var(--accent-rose-soft)] text-[#E61E49] border-[#E61E49]/30',
          numberColor: 'text-[#E61E49]',
          icon: <XCircle className="w-4 h-4 text-[#E61E49]" />,
        };
    }
  };

  const statusStyle = getStatusColor();

  return (
    <section className="py-12 border-b border-[var(--border-primary)] bg-[var(--surface-base)] relative overflow-hidden">
      <div className="max-w-[1200px] mx-auto px-6 space-y-8">
        
        {/* Badge Semáforo Superior */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs uppercase font-mono tracking-widest text-[var(--text-secondary)]">
              Auditor de Flujo en Vivo • Noviembre 2026
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium border ${statusStyle.pill}`}
          >
            {statusStyle.icon}
            <span className="font-semibold">{current.statusBadgeText}</span>
          </div>
        </div>

        {/* Hero Split: Número Monumental (Izq) + Tarjeta 3D Nu (Der) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Lado Izquierdo: Cifras Monumentales Revolut */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                Dinero Libre Resultante en Noviembre
              </p>
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className={`text-4xl sm:text-6xl lg:text-7xl font-mono font-bold tracking-tight ${statusStyle.numberColor}`}>
                  {formatCop(current.netFreeMoney)}
                </span>
                <span className="text-sm font-mono text-[var(--text-secondary)]">
                  libres para ti
                </span>
              </div>
            </div>

            <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Meta obligatoria: <strong className="text-[var(--text-primary)]">{formatCop(current.targetBuffer)} libres</strong> para gastos personales (Bolsillo Intocable). Ya cubriste todos los gastos fijos activos, las cuotas de la moto, universidad, el abono de $800k al celular y el extracto de Nu.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)]">
                <ShieldCheck className="w-4 h-4 text-[#00A87E]" />
                <span>Bolsillo Intocable: <strong>{formatCop(current.pocketAvailable)}</strong> disponibles hoy</span>
              </div>

              {current.marginVsBuffer > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--accent-teal-soft)] text-[#00A87E] text-xs font-mono">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>+{formatCop(current.marginVsBuffer)} de holgura extra</span>
                </div>
              )}
            </div>
          </div>

          {/* Lado Derecho: Tarjeta Física 3D Nu con Parallax */}
          <div className="lg:col-span-5 flex justify-center">
            <NuCard3D />
          </div>

        </div>

        {/* 4 Tarjetas de Breakdown de Compromisos */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
          
          {/* Ingresos Totales */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-xs uppercase font-mono tracking-wider">Ingresos Nov</span>
              <ArrowUpRight className="w-4 h-4 text-[#00A87E]" />
            </div>
            <div>
              <span className="text-xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.totalIncome)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block">
                Salario + Ahorro recogido
              </span>
            </div>
          </div>

          {/* Gastos Fijos Activos */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-xs uppercase font-mono tracking-wider">Fijos Activos</span>
              <ArrowDownRight className="w-4 h-4 text-[var(--text-secondary)]" />
            </div>
            <div>
              <span className="text-xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.activeFixedExpenses)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block">
                {state.fixedExpenses.filter((f) => f.isActive).length} rubros mensuales
              </span>
            </div>
          </div>

          {/* Cuotas y Deudas Estructurales */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-xs uppercase font-mono tracking-wider">Deudas + Abono</span>
              <ArrowDownRight className="w-4 h-4 text-[#00A87E]" />
            </div>
            <div>
              <span className="text-xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.cuotasAndDebtsTotal)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block">
                Moto + Uni + Celular ($800k extra)
              </span>
            </div>
          </div>

          {/* Extracto Tarjeta Nu Dic */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-xs uppercase font-mono tracking-wider">Nu Dic (Corte 15)</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#820ad1]/20 text-[#a855f7]">
                Pagar Dic 4
              </span>
            </div>
            <div>
              <span className="text-xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.nuPayment)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block">
                Pago mínimo exigido
              </span>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
