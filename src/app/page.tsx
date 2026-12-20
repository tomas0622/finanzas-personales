'use client';

import React, { useState, useEffect } from 'react';
import { motion, useScroll } from 'framer-motion';
import { FinanceProvider, useFinance } from '@/context/FinanceContext';
import { SmoothScrollProvider } from '@/providers/SmoothScrollProvider';
import { Header } from '@/components/revolut/Header';
import { CinematicHeroStage } from '@/components/hero/CinematicHeroStage';
import { PocketTracker } from '@/components/revolut/PocketTracker';
import { NextMonthRadar } from '@/components/revolut/NextMonthRadar';
import { SimuladorGastos } from '@/components/revolut/SimuladorGastos';
import { StatementUploader } from '@/components/revolut/StatementUploader';
import { NuCardSection } from '@/components/revolut/NuCardSection';
import { FixedExpensesTable } from '@/components/revolut/FixedExpensesTable';
import { DebtLiquidationTable } from '@/components/revolut/DebtLiquidationTable';
import { GeminiExportModal } from '@/components/revolut/GeminiExportModal';
import { IPhoneShortcutsModal } from '@/components/revolut/IPhoneShortcutsModal';
import { JsonGuideModal } from '@/components/revolut/JsonGuideModal';
import { formatCop } from '@/domain/financialEngine';
import { Sparkles, Download, Layers, Smartphone, CheckCircle2, FileJson, X } from 'lucide-react';

const CHAPTERS = [
  { id: 'resumen', label: 'Resumen Nov' },
  { id: 'diciembre', label: 'Diciembre' },
  { id: 'simulador', label: 'Simulador' },
  { id: 'extractos', label: 'Extractos' },
  { id: 'tarjeta-nu', label: 'Tarjeta Nu' },
  { id: 'gastos-fijos', label: 'Gastos Fijos' },
  { id: 'deudas', label: 'Deudas' },
];

function DashboardContent() {
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isJsonGuideOpen, setIsJsonGuideOpen] = useState(false);
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(false);
  const [activeChapter, setActiveChapter] = useState('resumen');
  const [shortcutNotice, setShortcutNotice] = useState<string | null>(null);

  const { state, isLoaded, exportJson, addPocketExpense } = useFinance();
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    if (!isLoaded || typeof window === 'undefined') return;
    const dismissed = localStorage.getItem('mi_finanza_onboarding_dismissed') === 'true';
    if (!dismissed && state.appTitle === 'MI FINANZA') {
      setShowOnboardingBanner(true);
    } else {
      setShowOnboardingBanner(false);
    }
  }, [isLoaded, state.appTitle]);

  const dismissOnboarding = () => {
    setShowOnboardingBanner(false);
    try {
      localStorage.setItem('mi_finanza_onboarding_dismissed', 'true');
    } catch {
      // ignore storage errors
    }
  };

  // Escuchar parámetros de Atajos de iPhone / Siri / Apple Pay (ej: ?gasto=25000&desc=Almuerzo)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const gastoStr = params.get('gasto') || params.get('add_pocket') || params.get('monto');
    const desc = params.get('desc') || params.get('concepto') || 'Gasto Apple Pay / Atajo';

    if (gastoStr) {
      const amount = parseFloat(gastoStr);
      if (!isNaN(amount) && amount > 0) {
        addPocketExpense(desc, amount, 'APPLE_PAY');
        setShortcutNotice(`✓ Gasto de ${formatCop(amount)} ("${desc}") registrado desde Atajo de iPhone`);
        setTimeout(() => setShortcutNotice(null), 4500);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [addPocketExpense]);

  // Detección activa del capítulo visible para el dock flotante
  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY + 250;
      for (const ch of CHAPTERS) {
        const el = document.getElementById(ch.id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveChapter(ch.id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-base)] text-[var(--text-primary)] flex flex-col font-sans transition-colors duration-300 relative">
      
      {/* ── Barra Superior Hairline de Progreso de Scroll ── */}
      <motion.div
        style={{ scaleX: scrollYProgress }}
        className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#820ad1] via-[#2563eb] to-[#00F5A0] origin-left z-50 pointer-events-none"
      />

      {/* 1. Header con Monograma, Toggle de Tema y Acciones */}
      <Header
        onOpenGeminiModal={() => setIsGeminiModalOpen(true)}
        onOpenJsonGuide={() => setIsJsonGuideOpen(true)}
      />

      {/* Barra intuitiva de bienvenida cuando se usan datos de ejemplo */}
      {showOnboardingBanner && (
        <div className="bg-[var(--surface-raised)] border-b border-[var(--border-primary)] px-6 py-3">
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
              <FileJson className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
              <span>
                Estás viendo <strong className="text-[var(--text-primary)]">datos de ejemplo</strong>. Descarga la plantilla JSON, personaliza tus cifras e impórtala — todo queda guardado solo en tu dispositivo.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsJsonGuideOpen(true)}
                className="px-3.5 py-1.5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold hover:opacity-90 transition-all"
              >
                Guía y Plantilla JSON
              </button>
              <button
                type="button"
                onClick={dismissOnboarding}
                aria-label="Cerrar aviso"
                className="p-1.5 rounded-full text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-sunken)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contenido Principal por Capítulos con Transiciones Suaves al Scrollear */}
      <main className="flex-1 flex flex-col pb-24 sm:pb-28">
        
        {/* Capítulo 1: Resumen General y Tarjeta Nu */}
        <section id="resumen">
          <CinematicHeroStage />
        </section>

        {/* Capítulo 2: Bolsillo Personal & Proyección Diciembre */}
        <motion.section
          id="diciembre"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="py-14 sm:py-16 border-b border-[var(--border-primary)] bg-[var(--stage-secondary)] transition-colors"
        >
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-6 h-full">
                <PocketTracker />
              </div>
              <div className="lg:col-span-6 h-full">
                <NextMonthRadar />
              </div>
            </div>
          </div>
        </motion.section>

        {/* Capítulo 3: Simulador de Compras y Cuotas */}
        <motion.section
          id="simulador"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[var(--stage-primary)] transition-colors"
        >
          <SimuladorGastos />
        </motion.section>

        {/* Capítulo 4: Carga y Conciliación de Extractos */}
        <motion.section
          id="extractos"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[var(--stage-secondary)] transition-colors"
        >
          <StatementUploader />
        </motion.section>

        {/* Capítulo 5: Extractos y Diferidos en Tarjeta Nu */}
        <motion.section
          id="tarjeta-nu"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[var(--stage-primary)] transition-colors"
        >
          <NuCardSection />
        </motion.section>

        {/* Capítulo 6: Gastos Fijos Mensuales */}
        <motion.section
          id="gastos-fijos"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[var(--stage-secondary)] transition-colors"
        >
          <FixedExpensesTable />
        </motion.section>

        {/* Capítulo 7: Plan para Liquidar Deudas a $0 */}
        <motion.section
          id="deudas"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
          className="bg-[var(--stage-primary)] transition-colors"
        >
          <DebtLiquidationTable />
        </motion.section>

        {/* Pie de Página Limpio */}
        <footer className="bg-[var(--stage-secondary)] border-t border-[var(--border-primary)] py-12 transition-colors">
          <div className="max-w-[1200px] mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-extrabold text-[11px] flex items-center justify-center shadow-sm">
                  TG
                </div>
                <span className="text-sm font-semibold tracking-tight text-[var(--text-primary)] font-sans">
                  {state.appTitle}
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
                  Privado · LocalStorage
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Tus datos se guardan exclusivamente en tu navegador. Compatible con iPhone y acceso offline.
              </p>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setIsShortcutsModalOpen(true)}
                className="h-[40px] px-4 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1.5"
              >
                <Smartphone className="w-4 h-4 text-[var(--accent-blue)]" />
                <span>Atajos iPhone</span>
              </button>

              <button
                type="button"
                onClick={exportJson}
                className="h-[40px] px-4 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1.5"
              >
                <Download className="w-4 h-4 text-[var(--text-secondary)]" />
                <span>Copia JSON</span>
              </button>

              <button
                type="button"
                onClick={() => setIsGeminiModalOpen(true)}
                className="h-[40px] px-5 rounded-full bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-2 transition-all active:scale-95 shadow-md"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                <span>Exporte Gemini</span>
              </button>
            </div>
          </div>
        </footer>
      </main>

      {/* Toast de confirmación de atajo */}
      {shortcutNotice && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#00F5A0] text-black px-4 py-2.5 rounded-full shadow-2xl font-semibold text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-4 h-4" />
          <span>{shortcutNotice}</span>
        </div>
      )}

      {/* ── Dock Flotante de Navegación por Capítulos (Interactivo al Scroll) ── */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] overflow-x-auto no-scrollbar">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="flex items-center gap-1 p-1.5 rounded-full bg-[var(--header-bg)] border border-[var(--border-primary)] backdrop-blur-xl shadow-xl"
        >
          <div className="px-2.5 py-1 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] border-r border-[var(--border-primary)] hidden sm:flex">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span>Secciones:</span>
          </div>

          <div className="flex items-center gap-1">
            {CHAPTERS.map((ch) => {
              const isActive = activeChapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => scrollToSection(ch.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap active:scale-95 ${
                    isActive
                      ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-sunken)]'
                  }`}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>
        </motion.div>
      </div>

      {/* Modal de Exporte para Gemini */}
      <GeminiExportModal
        isOpen={isGeminiModalOpen}
        onClose={() => setIsGeminiModalOpen(false)}
      />

      {/* Modal de Configuración de Atajos de iPhone */}
      <IPhoneShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      {/* Modal de Guía y Plantilla JSON */}
      <JsonGuideModal
        isOpen={isJsonGuideOpen}
        onClose={() => setIsJsonGuideOpen(false)}
      />
    </div>
  );
}

export default function Page() {
  return (
    <FinanceProvider>
      <SmoothScrollProvider>
        <DashboardContent />
      </SmoothScrollProvider>
    </FinanceProvider>
  );
}