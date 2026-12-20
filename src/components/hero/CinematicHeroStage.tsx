'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { useFinance } from '@/context/FinanceContext';
import { calculateCurrentMonth, formatCop } from '@/domain/financialEngine';
import { NuCard3D } from '@/components/hero/NuCard3D';
import { CheckCircle2, AlertTriangle, XCircle, ArrowUpRight, ArrowDownRight, ShieldCheck, Sparkles, Sun, Moon } from 'lucide-react';

export function CinematicHeroStage() {
  const { state, toggleTheme } = useFinance();
  const current = calculateCurrentMonth(state);
  const isDark = state.theme === 'dark';

  const getStatusColor = () => {
    switch (current.status) {
      case 'POSITIVE':
        return {
          pill: 'bg-[var(--accent-teal-soft)] text-[#00F5A0] border-[#00F5A0]/40',
          numberColor: 'text-[#00F5A0]',
          icon: <CheckCircle2 className="w-4 h-4 text-[#00F5A0]" />,
        };
      case 'WARNING':
        return {
          pill: 'bg-[var(--accent-amber-soft)] text-[#FFB703] border-[#FFB703]/40',
          numberColor: 'text-[#FFB703]',
          icon: <AlertTriangle className="w-4 h-4 text-[#FFB703]" />,
        };
      case 'NEGATIVE':
        return {
          pill: 'bg-[var(--accent-rose-soft)] text-[#FF3366] border-[#FF3366]/40',
          numberColor: 'text-[#FF3366]',
          icon: <XCircle className="w-4 h-4 text-[#FF3366]" />,
        };
    }
  };

  const statusStyle = getStatusColor();

  return (
    <section className="relative min-h-[90vh] flex flex-col justify-center py-12 sm:py-16 border-b border-[var(--border-primary)] bg-[var(--stage-hero)] overflow-hidden transition-colors duration-300">
      {/* Luces Teatrales de Fondo */}
      <div className="absolute inset-0 revolut-spotlight pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[850px] h-[550px] revolut-aura pointer-events-none" />

      <div className="max-w-[1200px] mx-auto px-6 relative z-10 w-full space-y-10">
        
        {/* Cabecera Superior: Estado de Noviembre + Selector de Tema */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00F5A0] animate-ping" />
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Control mensual · Noviembre 2026
              </span>
            </div>

            {/* Selector de Tema */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--border-active)] text-[var(--text-primary)] transition-all active:scale-95 shadow-sm"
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
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md shadow-sm ${statusStyle.pill}`}
          >
            {statusStyle.icon}
            <span>{current.statusBadgeText}</span>
          </div>
        </motion.div>

        {/* Hero Split: Número Central + Tarjeta 3D Nu */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          
          {/* Lado Izquierdo: Cifras Monumentales */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="lg:col-span-7 space-y-6"
          >
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2 font-medium">
                Dinero libre este mes
              </p>
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className={`text-5xl sm:text-7xl font-mono font-black tracking-tight drop-shadow-sm ${statusStyle.numberColor}`}>
                  {formatCop(current.netFreeMoney)}
                </span>
                <span className="text-sm font-mono text-[var(--text-secondary)]">
                  disponible para ti
                </span>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Ya cubriste tus gastos fijos, las cuotas de la moto, universidad, el abono extraordinario de $800.000 al crédito celular y el extracto de Nu. Tu bolsillo de <strong className="text-[var(--text-primary)]">{formatCop(current.targetBuffer)} libres</strong> para uso personal está completamente a salvo.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] shadow-sm">
                <ShieldCheck className="w-4 h-4 text-[#00F5A0]" />
                <span>Bolsillo personal: <strong className="text-[var(--text-primary)]">{formatCop(current.pocketAvailable)}</strong> disponibles hoy</span>
              </div>

              {current.marginVsBuffer > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--accent-teal-soft)] text-[#00F5A0] text-xs font-mono font-semibold border border-[#00F5A0]/30 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>+{formatCop(current.marginVsBuffer)} de colchón extra</span>
                </div>
              )}
            </div>
          </motion.div>

          {/* Lado Derecho: Tarjeta Física 3D Nu Escultórica con Cinemática y Reactividad al Scroll */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="lg:col-span-5 flex justify-center"
          >
            <NuCard3D />
          </motion.div>

        </div>

        {/* 4 Tarjetas de Resumen con Animación Escalonada */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2"
        >
          {/* Ingresos Totales */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--accent-blue)] rounded-[22px] p-5 flex flex-col justify-between shadow-sm transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-3">
              <span className="text-xs uppercase font-mono tracking-wider">Ingresos Nov</span>
              <ArrowUpRight className="w-4 h-4 text-[#00F5A0]" />
            </div>
            <div>
              <span className="text-2xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.totalIncome)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">
                Salario + Ahorro recogido
              </span>
            </div>
          </div>

          {/* Gastos Fijos Activos */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--border-active)] rounded-[22px] p-5 flex flex-col justify-between shadow-sm transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-3">
              <span className="text-xs uppercase font-mono tracking-wider">Gastos Fijos</span>
              <ArrowDownRight className="w-4 h-4 text-[var(--text-secondary)]" />
            </div>
            <div>
              <span className="text-2xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.activeFixedExpenses)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">
                {state.fixedExpenses.filter((f) => f.isActive).length} rubros mensuales
              </span>
            </div>
          </div>

          {/* Cuotas y Deudas Estructurales */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[#00F5A0]/40 rounded-[22px] p-5 flex flex-col justify-between shadow-sm transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-3">
              <span className="text-xs uppercase font-mono tracking-wider">Deudas + Abono</span>
              <ArrowDownRight className="w-4 h-4 text-[#00F5A0]" />
            </div>
            <div>
              <span className="text-2xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.cuotasAndDebtsTotal)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">
                Moto + Uni + Celular ($800k extra)
              </span>
            </div>
          </div>

          {/* Extracto Tarjeta Nu Dic */}
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[#820ad1]/60 rounded-[22px] p-5 flex flex-col justify-between shadow-sm transition-all hover:scale-[1.01]">
            <div className="flex items-center justify-between text-[var(--text-secondary)] mb-3">
              <span className="text-xs uppercase font-mono tracking-wider">Extracto Nu</span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#820ad1]/25 text-[#c084fc] font-semibold border border-[#820ad1]/40">
                Pagar Dic 4
              </span>
            </div>
            <div>
              <span className="text-2xl font-mono font-bold text-[var(--text-primary)] block">
                {formatCop(current.nuPayment)}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">
                Mínimo del 15 de Nov
              </span>
            </div>
          </div>

        </motion.div>

      </div>
    </section>
  );
}