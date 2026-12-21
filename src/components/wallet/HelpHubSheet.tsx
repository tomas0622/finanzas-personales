'use client';

import React from 'react';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { useFinance } from '@/context/FinanceContext';
import {
  BookOpen,
  Smartphone,
  FileJson,
  Download,
  ShieldCheck,
  ChevronRight,
  Share,
} from 'lucide-react';

interface HelpHubSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenGettingStarted: () => void;
  onOpenIPhoneShortcuts: () => void;
  onOpenJsonGuide: () => void;
}

export function HelpHubSheet({
  isOpen,
  onClose,
  onOpenGettingStarted,
  onOpenIPhoneShortcuts,
  onOpenJsonGuide,
}: HelpHubSheetProps) {
  const { exportJson } = useFinance();

  const items = [
    {
      icon: <BookOpen className="w-5 h-5 text-[var(--accent-blue)]" />,
      bg: 'bg-[var(--accent-blue-soft)]',
      title: 'Guía rápida para empezar',
      desc: 'Paso a paso para iniciar desde $0, diferenciar gastos fijos vs. diarios y cargar tus datos.',
      action: () => {
        onClose();
        onOpenGettingStarted();
      },
    },
    {
      icon: <Smartphone className="w-5 h-5 text-[var(--accent-teal)]" />,
      bg: 'bg-[var(--accent-teal-soft)]',
      title: 'Configurar iPhone, Apple Pay y Siri',
      desc: 'Crea atajos de voz, automatiza pagos de Apple Wallet y registra gastos con 1 toque.',
      action: () => {
        onClose();
        onOpenIPhoneShortcuts();
      },
    },
    {
      icon: <FileJson className="w-5 h-5 text-[var(--accent-amber)]" />,
      bg: 'bg-[var(--accent-amber-soft)]',
      title: 'Plantilla JSON y Prompt para IA',
      desc: 'Usa una IA para armar tu presupuesto inicial o pega/sube tu respaldo JSON validado.',
      action: () => {
        onClose();
        onOpenJsonGuide();
      },
    },
  ];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Centro de Ayuda y Guías"
      subtitle="Todo lo que necesitas para configurar la app en tu iPhone o PC"
    >
      <div className="space-y-3">
        {items.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={item.action}
            className="w-full text-left p-4 rounded-2xl bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)]/40 border border-[var(--border-primary)] flex items-center justify-between gap-3 transition-colors active:scale-[0.99]"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl ${item.bg} flex items-center justify-center shrink-0`}>
                {item.icon}
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</h4>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[var(--text-tertiary)] shrink-0" />
          </button>
        ))}

        {/* Instalar como App en iPhone */}
        <div className="p-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Share className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>Instalar como App en tu iPhone (PWA)</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Abre esta página en <strong>Safari</strong>, toca el botón <strong>Compartir</strong> (cuadro con flecha arriba) y elige <strong>&quot;Agregar a inicio&quot;</strong>. Se abrirá en pantalla completa como app nativa.
          </p>
        </div>

        {/* Privacidad y respaldo */}
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-secondary)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)] shrink-0 mt-0.5" />
            <span>
              Tus datos viven <strong>solo en este navegador</strong>. Si cambias de equipo, descarga tu respaldo JSON.
            </span>
          </div>
          <button
            type="button"
            onClick={exportJson}
            className="min-h-[36px] px-3.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Guardar JSON</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
