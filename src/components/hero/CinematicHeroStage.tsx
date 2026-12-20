'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { NuCard3D } from '@/components/hero/NuCard3D';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Sparkles,
  Sun,
  Moon,
  ChevronRight,
  CreditCard,
} from 'lucide-react';

export function CinematicHeroStage() {
  const { state, toggleTheme } = useFinance();
  const current = calculateCurrentMonth(state);
  const isDark = state.theme === 'dark';
  const [isCardSheetOpen, setIsCardSheetOpen] = useState(false);

  const getStatusColor = () => {
    switch (current.status) {
      case 'POSITIVE':
        return {
          pill: 'bg-[var(--accent-teal-soft)] text-[#00A87E] border-[#00A87E]/30',
          numberColor: 'text-[#00A87E] dark:text-[#00F5A0]',
          icon: <CheckCircle2 className="w-4 h-4 text-[#00A87E] dark:text-[#00F5A0]" />,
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
  const nextNuMin = state.nuStatements[0]?.minimumPayment || 0;

  return (
    <section className="relative md:min-h-[82vh] flex flex-col justify-center py-6 sm:py-12 md:py-14 border-b border-[var(--border-primary)] bg-[var(--stage-hero)] overflow-hidden transition-colors duration-300">
      {/* Luces sutiles de fondo */}
      <div className="absolute inset-0 revolut-spotlight pointer-events-none" />
      <div className="hidden md:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[550px] revolut-aura pointer-events-none" />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 relative z-10 w-full space-y-6 sm:space-y-9">
        
        {/* Cabecera Superior: Estado + Selector de Tema */}
        <motion.div 
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#00A87E] dark:bg-[#00F5A0]" />
            <span className="text-xs font-mono text-[var(--text-secondary)] font-medium">
              Control mensual · {state.appTitle}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--border-active)] text-[var(--text-primary)] transition-all active:scale-95 shadow-sm"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span className="text-[11px]">Modo claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  <span className="text-[11px]">Modo oscuro</span>
                </>
              )}
            </button>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md shadow-sm ${statusStyle.pill}`}
          >
            {statusStyle.icon}
            <span className="truncate max-w-[260px] sm:max-w-none">{current.statusBadgeText}</span>
          </div>
        </motion.div>

        {/* Hero Split: Balance Principal (Izq) + Tarjeta Nu (Compacta en móvil, 3D completa en desktop) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
          
          {/* Lado Izquierdo: Balance Libre del Mes */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 space-y-4 sm:space-y-6"
          >
            <div>
              <p className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Dinero libre este mes
              </p>
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className={`text-4xl sm:text-6xl lg:text-7xl font-mono font-black tracking-tight tabular-nums ${statusStyle.numberColor}`}>
                  {formatCop(current.netFreeMoney)}
                </span>
                <span className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  disponible para ti
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Después de cubrir tus gastos fijos activos, cuotas mensuales y extracto de tarjeta, tu meta de <strong className="text-[var(--text-primary)] tabular-nums">{formatCop(current.targetBuffer)}</strong> libres para gastos personales queda auditada en tiempo real.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] shadow-sm">
                <ShieldCheck className="w-4 h-4 text-[#00A87E] dark:text-[#00F5A0]" />
                <span>
                  Bolsillo hoy: <strong className="text-[var(--text-primary)] tabular-nums">{formatCop(current.pocketAvailable)}</strong>
                </span>
              </div>

              {current.marginVsBuffer > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--accent-teal-soft)] text-[#00A87E] dark:text-[#00F5A0] text-xs font-mono font-semibold border border-[#00A87E]/25 tabular-nums">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>+{formatCop(current.marginVsBuffer)} extra</span>
                </div>
              )}
            </div>
          </motion.div>

          {/* MÓVIL: Tarjeta Nu Compacta estilo Apple Wallet (no roba protagonismo, abre Sheet 3D al tocar) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden"
          >
            <button
              type="button"
              onClick={() => setIsCardSheetOpen(true)}
              className="w-full text-left rounded-[20px] p-4 border border-white/15 bg-gradient-to-r from-[#320656] via-[#21023B] to-[#120022] text-white shadow-lg flex items-center justify-between gap-3 active:scale-[0.98] transition-transform"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-8 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-purple-200" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold tracking-wide">Tarjeta Nu</span>
                    <span className="text-[10px] font-mono text-white/70">•••• 4092</span>
                  </div>
                  <p className="text-[11px] text-purple-200/80 truncate mt-0.5 tabular-nums">
                    Próximo mínimo: <strong className="text-[#00F5A0]">{formatCop(nextNuMin)}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 text-[11px] font-medium text-white/85 bg-white/10 px-2.5 py-1.5 rounded-full shrink-0">
                <span>Ver 3D</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </button>
          </motion.div>

          {/* ESCRITORIO: Tarjeta Física 3D Nu completa */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="hidden lg:flex lg:col-span-5 justify-center"
          >
            <NuCard3D />
          </motion.div>

        </div>

        {/* 4 Tarjetas de Resumen con tipografía tabular */}
        <motion.div 
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pt-1"
        >
          {/* Ingresos Totales */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] p-4 sm:p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-[11px] font-medium">Ingresos mes</span>
              <ArrowUpRight className="w-4 h-4 text-[#00A87E] dark:text-[#00F5A0]" />
            </div>
            <div>
              <span className="text-lg sm:text-2xl font-mono font-bold text-[var(--text-primary)] block tabular-nums">
                {formatCop(current.totalIncome)}
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
                Salario + ahorros
              </span>
            </div>
          </div>

          {/* Gastos Fijos Activos */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] p-4 sm:p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-[11px] font-medium">Gastos fijos</span>
              <ArrowDownRight className="w-4 h-4 text-[var(--text-secondary)]" />
            </div>
            <div>
              <span className="text-lg sm:text-2xl font-mono font-bold text-[var(--text-primary)] block tabular-nums">
                {formatCop(current.activeFixedExpenses)}
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
                {state.fixedExpenses.filter((f) => f.isActive).length} rubros activos
              </span>
            </div>
          </div>

          {/* Cuotas y Deudas */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] p-4 sm:p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-[11px] font-medium">Cuotas y abonos</span>
              <ArrowDownRight className="w-4 h-4 text-[#00A87E] dark:text-[#00F5A0]" />
            </div>
            <div>
              <span className="text-lg sm:text-2xl font-mono font-bold text-[var(--text-primary)] block tabular-nums">
                {formatCop(current.cuotasAndDebtsTotal)}
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
                Créditos del mes
              </span>
            </div>
          </div>

          {/* Extracto Tarjeta */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] p-4 sm:p-5 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-2">
              <span className="text-[11px] font-medium">Extracto Nu</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#820ad1]/20 text-[#c084fc] font-semibold">
                Pago día 4
              </span>
            </div>
            <div>
              <span className="text-lg sm:text-2xl font-mono font-bold text-[var(--text-primary)] block tabular-nums">
                {formatCop(current.nuPayment)}
              </span>
              <span className="text-[11px] text-[var(--text-tertiary)] block mt-0.5">
                Corte día 15
              </span>
            </div>
          </div>

        </motion.div>
      </div>

      {/* Sheet 3D Interactivo para Móvil */}
      <BottomSheet
        isOpen={isCardSheetOpen}
        onClose={() => setIsCardSheetOpen(false)}
        title="Tarjeta Nu · Vista 3D"
        subtitle="Toca la tarjeta para voltear y ver CVV o usa el giro 360°"
      >
        <div className="py-2">
          <NuCard3D interactive />
        </div>
      </BottomSheet>
    </section>
  );
}
