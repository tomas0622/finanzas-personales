'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FinanceProvider, useFinance } from '@/context/FinanceContext';
import { Header } from '@/components/revolut/Header';
import { BankWalletCarousel } from '@/components/wallet/BankWalletCarousel';
import { DebtFutureSummary } from '@/components/wallet/DebtFutureSummary';
import { GettingStartedGuideSheet } from '@/components/wallet/GettingStartedGuideSheet';
import { FinanceEditorSheet } from '@/components/wallet/FinanceEditorSheet';
import { HelpHubSheet } from '@/components/wallet/HelpHubSheet';
import { BiometricLockGate } from '@/components/wallet/BiometricLockGate';
import { GlobalToast } from '@/components/mobile/GlobalToast';
import { SimuladorGastos } from '@/components/revolut/SimuladorGastos';
import { NuCardSection } from '@/components/revolut/NuCardSection';
import { AccountsOnboardingModal } from '@/components/cajitas/AccountsOnboardingModal';
import { CajitasView } from '@/components/cajitas/CajitasView';
import { InicioV4 } from '@/components/cajitas/InicioV4';
import { LedgerV4 } from '@/components/cajitas/LedgerV4';
import { DebtAcceleratorCard } from '@/components/cajitas/DebtAcceleratorCard';
import { Future12MView } from '@/components/cajitas/Future12MView';
import { GeminiExportModal } from '@/components/revolut/GeminiExportModal';
import { IPhoneShortcutsModal } from '@/components/revolut/IPhoneShortcutsModal';
import { JsonGuideModal } from '@/components/revolut/JsonGuideModal';
import { BottomTabBar, MobileTabId } from '@/components/mobile/BottomTabBar';
import { QuickAddSheet } from '@/components/mobile/QuickAddSheet';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { formatCop } from '@/domain/financialEngine';
import {
  Sparkles,
  Download,
  Smartphone,
  CheckCircle2,
  FileJson,
  X,
  Home,
  Box,
  CreditCard,
  History,
  Plus,
  BookOpen,
} from 'lucide-react';

const TABS: { id: MobileTabId; label: string; icon: React.ReactNode }[] = [
  { id: 'hoy', label: 'Inicio', icon: <Home className="w-4 h-4" /> },
  { id: 'cajitas', label: 'Cajitas', icon: <Box className="w-4 h-4" /> },
  { id: 'tarjeta', label: 'Tarjetas', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'movimientos', label: 'Historial', icon: <History className="w-4 h-4" /> },
];

function DashboardContent() {
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false);
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [isJsonGuideOpen, setIsJsonGuideOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isCardDetailsOpen, setIsCardDetailsOpen] = useState(false);
  const [isGettingStartedOpen, setIsGettingStartedOpen] = useState(false);
  const [isIncomesEditorOpen, setIsIncomesEditorOpen] = useState(false);
  const [isHelpHubOpen, setIsHelpHubOpen] = useState(false);
  const [tarjetaSubView, setTarjetaSubView] = useState<'CARDS' | 'FUTURO_12M' | 'DEBTS_SIM'>('CARDS');
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(false);
  const [activeTab, setActiveTab] = useState<MobileTabId>('hoy');
  const [shortcutNotice, setShortcutNotice] = useState<string | null>(null);

  const { state, isLoaded, exportJson, addPocketExpense } = useFinance();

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
        setShortcutNotice(`✓ Gasto de ${formatCop(amount)} ("${desc}") registrado desde Atajo`);
        setTimeout(() => setShortcutNotice(null), 4500);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }
  }, [addPocketExpense]);

  const handleSelectTab = (tab: MobileTabId) => {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-[var(--surface-base)] text-[var(--text-primary)] flex flex-col font-sans transition-colors duration-300 relative overflow-x-hidden">
      
      {/* Header limpio */}
      <Header
        onOpenGeminiModal={() => setIsGeminiModalOpen(true)}
        onOpenJsonGuide={() => setIsJsonGuideOpen(true)}
        onOpenHelpHub={() => setIsHelpHubOpen(true)}
      />
      <GlobalToast />

      {/* Navegación Segmentada Escritorio */}
      <div className="hidden md:block bg-[var(--surface-base)] border-b border-[var(--border-primary)] sticky top-[72px] z-30 backdrop-blur-md">
        <div className="max-w-[1100px] mx-auto px-6 py-2.5 flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] shadow-sm">
            {TABS.map((t) => {
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTab(t.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium flex items-center gap-2 transition-all active:scale-95 ${
                    isActive
                      ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsQuickAddOpen(true)}
            className="h-[38px] px-4 rounded-full bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/30 text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 active:scale-95 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Anotar gasto</span>
          </button>
        </div>
      </div>

      {/* Aviso inicial de plantilla */}
      {showOnboardingBanner && (
        <div className="bg-[var(--surface-raised)] border-b border-[var(--border-primary)] px-4 sm:px-6 py-2.5">
          <div className="max-w-[1100px] mx-auto flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-[var(--text-secondary)] min-w-0">
              <FileJson className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
              <span className="truncate sm:whitespace-normal">
                Datos de ejemplo cargados. Configura los tuyos con <strong>AI</strong> o sube tu <strong>JSON</strong>.
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsGettingStartedOpen(true)}
                className="min-h-[34px] px-3 py-1 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] font-semibold hover:opacity-90 transition-all inline-flex items-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Guía de inicio</span>
              </button>
              <button
                type="button"
                onClick={() => setIsJsonGuideOpen(true)}
                className="min-h-[34px] px-3 py-1 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-semibold hover:opacity-90 transition-all"
              >
                Configurar
              </button>
              <button
                type="button"
                onClick={dismissOnboarding}
                aria-label="Cerrar aviso"
                className="min-w-[34px] min-h-[34px] rounded-full text-[var(--text-tertiary)] hover:text-[var(--text-primary)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          CONTENIDO SIMPLIFICADO POR VISTAS (Máximo 2 Bloques por Tab)
          ════════════════════════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col pb-28 md:pb-12">
        <AnimatePresence mode="wait">
          {activeTab === 'hoy' && (
            <motion.div
              key="view-hoy"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col"
            >
              <InicioV4
                onGoToCajitas={() => handleSelectTab('cajitas')}
                onGoToCards={() => handleSelectTab('tarjeta')}
                onGoToMovements={() => handleSelectTab('movimientos')}
                onGoToSimulator={() => {
                  setTarjetaSubView('DEBTS_SIM');
                  handleSelectTab('tarjeta');
                }}
                onGoToFuture12M={() => {
                  setTarjetaSubView('FUTURO_12M');
                  handleSelectTab('tarjeta');
                }}
              />
              <AccountsOnboardingModal />
            </motion.div>
          )}

          {activeTab === 'cajitas' && (
            <motion.div
              key="view-cajitas"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col"
            >
              <CajitasView />
            </motion.div>
          )}

          {activeTab === 'tarjeta' && (
            <motion.div
              key="view-tarjeta"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col"
            >
              <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pt-5">
                <div className="inline-flex items-center p-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] gap-1 max-w-full overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setTarjetaSubView('CARDS')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                      tarjetaSubView === 'CARDS'
                        ? 'bg-[var(--accent-blue)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Tarjetas
                  </button>
                  <button
                    type="button"
                    onClick={() => setTarjetaSubView('FUTURO_12M')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                      tarjetaSubView === 'FUTURO_12M'
                        ? 'bg-[var(--accent-blue)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Futuro 12m
                  </button>
                  <button
                    type="button"
                    onClick={() => setTarjetaSubView('DEBTS_SIM')}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                      tarjetaSubView === 'DEBTS_SIM'
                        ? 'bg-[var(--accent-blue)] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Deudas
                  </button>
                </div>
              </div>

              {tarjetaSubView === 'CARDS' ? (
                <>
                  <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pt-5 pb-2">
                    <BankWalletCarousel />
                  </div>
                  <NuCardSection />
                </>
              ) : tarjetaSubView === 'FUTURO_12M' ? (
                <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 py-5">
                  <Future12MView />
                </div>
              ) : (
                <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 py-5 space-y-6">
                  <DebtAcceleratorCard />
                  <DebtFutureSummary />
                  <SimuladorGastos />
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'movimientos' && (
            <motion.div
              key="view-movimientos"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col space-y-4"
            >
              <LedgerV4 />

              <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pb-6 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsGettingStartedOpen(true)}
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--accent-blue-soft)] border border-[var(--accent-blue)]/25 text-xs font-semibold text-[var(--accent-blue)] flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Guía de inicio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsJsonGuideOpen(true)}
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-medium flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <FileJson className="w-4 h-4 text-[var(--accent-blue)]" />
                  <span>Plantilla / AI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsShortcutsModalOpen(true)}
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-medium flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Smartphone className="w-4 h-4 text-[var(--accent-blue)]" />
                  <span>Atajos iPhone</span>
                </button>
                <button
                  type="button"
                  onClick={exportJson}
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-medium flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Download className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Copia JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsGeminiModalOpen(true)}
                  className="min-h-[46px] px-4 rounded-2xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-2 active:scale-95 transition-transform"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Exporte AI</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Toast de confirmación de atajo */}
      {shortcutNotice && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[var(--accent-teal)] text-white px-4 py-2.5 rounded-full shadow-2xl font-semibold text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-4 duration-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{shortcutNotice}</span>
        </div>
      )}

      {/* Bottom Tab Bar Nativa iOS (Solo Móvil) */}
      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onQuickAdd={() => setIsQuickAddOpen(true)}
      />

      {/* Quick Add Sheet (+) */}
      <QuickAddSheet
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
        onGoToSimulator={() => handleSelectTab('tarjeta')}
      />

      {/* Sheet de Extractos y Compras Diferidas */}
      <BottomSheet
        isOpen={isCardDetailsOpen}
        onClose={() => setIsCardDetailsOpen(false)}
        title="Extractos y compras diferidas"
        subtitle="Detalle de cuotas activas y fechas de corte"
        maxWidthClass="sm:max-w-4xl"
      >
        <NuCardSection />
      </BottomSheet>

      {/* Modales / Sheets */}
      <GeminiExportModal
        isOpen={isGeminiModalOpen}
        onClose={() => setIsGeminiModalOpen(false)}
      />

      <IPhoneShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      <JsonGuideModal
        isOpen={isJsonGuideOpen}
        onClose={() => setIsJsonGuideOpen(false)}
      />

      <GettingStartedGuideSheet
        isOpen={isGettingStartedOpen}
        onClose={() => setIsGettingStartedOpen(false)}
        onOpenIncomesEditor={() => setIsIncomesEditorOpen(true)}
        onGoToExpenses={() => handleSelectTab('cajitas')}
        onGoToCards={() => { setTarjetaSubView('CARDS'); handleSelectTab('tarjeta'); }}
        onGoToFuture={() => { setTarjetaSubView('DEBTS_SIM'); handleSelectTab('tarjeta'); }}
        onOpenJsonGuide={() => setIsJsonGuideOpen(true)}
      />

      <FinanceEditorSheet
        isOpen={isIncomesEditorOpen}
        onClose={() => setIsIncomesEditorOpen(false)}
        initialSection="INCOMES"
      />

      <HelpHubSheet
        isOpen={isHelpHubOpen}
        onClose={() => setIsHelpHubOpen(false)}
        onOpenGettingStarted={() => setIsGettingStartedOpen(true)}
        onOpenIPhoneShortcuts={() => setIsShortcutsModalOpen(true)}
        onOpenJsonGuide={() => setIsJsonGuideOpen(true)}
      />
    </div>
  );
}

export default function Page() {
  return (
    <FinanceProvider>
      <BiometricLockGate>
        <DashboardContent />
      </BiometricLockGate>
    </FinanceProvider>
  );
}
