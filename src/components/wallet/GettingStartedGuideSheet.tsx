'use client';

import React from 'react';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { useFinance } from '@/context/FinanceContext';
import {
  RotateCcw,
  Wallet,
  CreditCard,
  Receipt,
  FileSpreadsheet,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

interface GettingStartedGuideSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenIncomesEditor: () => void;
  onGoToExpenses: () => void;
  onGoToCards: () => void;
  onGoToFuture: () => void;
  onOpenJsonGuide: () => void;
}

export function GettingStartedGuideSheet({
  isOpen,
  onClose,
  onOpenIncomesEditor,
  onGoToExpenses,
  onGoToCards,
  onGoToFuture,
  onOpenJsonGuide,
}: GettingStartedGuideSheetProps) {
  const { startFromScratch, resetToDefaults } = useFinance();

  const steps = [
    {
      num: '1',
      icon: <Wallet className="w-4 h-4 text-[var(--accent-blue)]" />,
      title: 'Configura tus ingresos y meta libre',
      desc: 'Define tu salario neto y cuánto dinero libre quieres dejar cada mes para gastos personales. Si prefieres, limpia los datos demo y empieza desde $0.',
      actionLabel: 'Editar ingresos',
      onAction: () => {
        onClose();
        onOpenIncomesEditor();
      },
    },
    {
      num: '2',
      icon: <CreditCard className="w-4 h-4 text-[var(--accent-nu)]" />,
      title: 'Agrega tus tarjetas o bancos',
      desc: 'Registra tu Nu, Bancolombia, Davivienda, RappiCard o Lulo con su día de corte, día límite de pago y saldo del mes.',
      actionLabel: 'Ir a Tarjetas',
      onAction: () => {
        onClose();
        onGoToCards();
      },
    },
    {
      num: '3',
      icon: <Receipt className="w-4 h-4 text-[var(--accent-teal)]" />,
      title: 'Distingue Gastos Fijos vs. Gastos de este mes',
      desc: 'Los Gastos Fijos se repiten todos los meses (arriendo, servicios, internet). Los Gastos de este mes son compras diarias (almuerzo, café, Uber) que salen de tu bolsillo libre.',
      actionLabel: 'Ir a Gastos',
      onAction: () => {
        onClose();
        onGoToExpenses();
      },
    },
    {
      num: '4',
      icon: <FileSpreadsheet className="w-4 h-4 text-[var(--accent-amber)]" />,
      title: 'Carga tus extractos PDF / CSV o usa la IA',
      desc: 'En la pestaña Futuro puedes subir tu extracto bancario (incluso PDF con contraseña, procesado 100% en tu celular) o generar tu JSON inicial con ayuda de IA.',
      actionLabel: 'Ver extractos en Futuro',
      onAction: () => {
        onClose();
        onGoToFuture();
      },
    },
  ];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Guía rápida para empezar"
      subtitle="Cómo cargar tu información paso a paso desde cero"
      maxWidthClass="sm:max-w-2xl"
    >
      <div className="space-y-4">
        {/* Barra rápida: Empezar desde $0 o Restaurar Demo */}
        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-[var(--text-secondary)]">
            <strong className="text-[var(--text-primary)] block">¿Vas a empezar con tus datos reales?</strong>
            Limpia los montos de ejemplo para comenzar en blanco.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                startFromScratch();
                onClose();
              }}
              className="min-h-[38px] px-3.5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Empezar desde $0</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetToDefaults();
                onClose();
              }}
              className="min-h-[38px] px-3.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Cargar demo
            </button>
          </div>
        </div>

        {/* Pasos */}
        <div className="space-y-2.5">
          {steps.map((step) => (
            <div
              key={step.num}
              className="p-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-bold flex items-center justify-center text-[var(--text-primary)]">
                    {step.num}
                  </span>
                  {step.icon}
                  <h4 className="text-sm font-semibold text-[var(--text-primary)]">{step.title}</h4>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed pl-8">
                  {step.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={step.onAction}
                className="ml-8 sm:ml-0 shrink-0 min-h-[36px] px-3.5 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 self-start sm:self-center"
              >
                <span>{step.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenJsonGuide();
          }}
          className="w-full min-h-[44px] rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--accent-blue)]/25 text-xs font-semibold flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span>También puedes generar todo tu perfil inicial con el Prompt para IA</span>
        </button>
      </div>
    </BottomSheet>
  );
}
