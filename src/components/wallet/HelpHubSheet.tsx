'use client';

import React, { useState, useEffect } from 'react';
import { BottomSheet } from '@/components/mobile/BottomSheet';
import { useFinance } from '@/context/FinanceContext';
import {
  isBiometricAvailable,
  isBiometricLockEnabled,
  enableBiometricLock,
  disableBiometricLock,
} from '@/lib/biometricAuth';
import {
  BookOpen,
  Smartphone,
  FileJson,
  Download,
  Cloud,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  Share,
  Fingerprint,
  Sun,
  Moon,
} from 'lucide-react';
import { MerchantRulesCard } from './MerchantRulesCard';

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
  const { state, toggleTheme, syncToken, syncStatus, lastSyncedAt, setSyncToken, pullFromCloud, exportJson } = useFinance();
  const [tokenInput, setTokenInput] = useState(syncToken);
  const [bioSupported, setBioSupported] = useState(false);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioFeedback, setBioFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTokenInput(syncToken);
      setBioEnabled(isBiometricLockEnabled());
      setBioFeedback(null);
      void isBiometricAvailable().then(setBioSupported);
    }
  }, [isOpen, syncToken]);

  const handleToggleBiometric = async () => {
    setBioFeedback(null);
    if (bioEnabled) {
      disableBiometricLock();
      setBioEnabled(false);
      setBioFeedback('Bloqueo biométrico desactivado.');
      return;
    }
    const res = await enableBiometricLock();
    if (res.ok) {
      setBioEnabled(true);
      setBioFeedback('Face ID / Huella activado en este dispositivo ✓');
    } else {
      setBioFeedback(res.error || 'No se pudo activar.');
    }
  };

  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    setSyncToken(tokenInput.trim());
  };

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
      title: 'Atajos Silenciosos iPhone & Apple Pay',
      desc: 'Registra gastos por debajo sin abrir Safari y sincronízalos automático con tu PWA.',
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
      title="Ajustes, Guías y Sincronización"
      subtitle="Tema visual, nube privada, biometría, Apple Pay y guías"
    >
      <div className="space-y-4">
        {/* Tema Visual Claro / Oscuro */}
        <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)]">
            {state.theme === 'dark' ? (
              <Moon className="w-4 h-4 text-[var(--accent-blue)]" />
            ) : (
              <Sun className="w-4 h-4 text-[#F59E0B]" />
            )}
            <span>Apariencia ({state.theme === 'dark' ? 'Modo Oscuro' : 'Modo Claro'})</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[34px] px-3.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)]"
          >
            Cambiar a {state.theme === 'dark' ? 'Claro' : 'Oscuro'}
          </button>
        </div>
        {/* Bloque de Sincronización en la Nube */}
        <form
          onSubmit={handleSaveToken}
          className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Cloud className="w-4 h-4 text-[var(--accent-blue)]" />
              <span>Sincronización Nube (iPhone ↔ PC)</span>
            </div>

            {syncToken && (
              <span
                className={`text-[11px] font-medium flex items-center gap-1 ${
                  syncStatus === 'synced'
                    ? 'text-[var(--accent-teal)]'
                    : syncStatus === 'error'
                    ? 'text-[var(--accent-rose)]'
                    : 'text-[var(--accent-blue)]'
                }`}
              >
                {syncStatus === 'synced' && <CheckCircle2 className="w-3.5 h-3.5" />}
                {syncStatus === 'error' && <AlertCircle className="w-3.5 h-3.5" />}
                {syncStatus === 'syncing' && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {syncStatus === 'synced'
                    ? 'Sincronizado'
                    : syncStatus === 'error'
                    ? 'Token inválido'
                    : syncStatus === 'syncing'
                    ? 'Sincronizando...'
                    : 'Listo'}
                </span>
              </span>
            )}
          </div>

          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            Pega tu <code>FINANZAS_SYNC_TOKEN</code> una sola vez aquí y en tu iPhone para sincronizar cambios y recibir gastos silenciosos de Apple Pay.
          </p>

          <div className="flex gap-2">
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="mf_..."
              className="flex-1 min-w-0 min-h-[42px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold shrink-0"
            >
              Conectar
            </button>
            {syncToken && (
              <button
                type="button"
                aria-label="Sincronizar ahora"
                onClick={() => void pullFromCloud()}
                className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[var(--text-primary)] shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>

          {lastSyncedAt && (
            <p className="text-[10px] text-[var(--text-tertiary)] font-mono">
              Última sincronización: {new Date(lastSyncedAt).toLocaleTimeString('es-CO')}
            </p>
          )}
        </form>

        {/* Seguridad Biométrica */}
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <Fingerprint className="w-5 h-5 text-[var(--accent-blue)] shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-semibold text-[var(--text-primary)]">
                  Bloqueo con Face ID / Huella
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  {bioSupported
                    ? 'Pide tu verificación biométrica al abrir la app en este dispositivo.'
                    : 'Disponible en iPhone (Face ID/Touch ID), Android (Huella) o Windows Hello por HTTPS.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleToggleBiometric()}
              disabled={!bioSupported && !bioEnabled}
              className={`min-h-[36px] px-3.5 rounded-full text-xs font-semibold shrink-0 transition-all active:scale-95 disabled:opacity-40 ${
                bioEnabled
                  ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/30'
                  : 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)]'
              }`}
            >
              {bioEnabled ? 'Activo (Desactivar)' : 'Activar'}
            </button>
          </div>
          {bioFeedback && (
            <p className="text-[11px] font-medium text-[var(--text-primary)] pl-7">
              {bioFeedback}
            </p>
          )}
        </div>

        {/* Guías */}
        <div className="space-y-2.5">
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
        </div>

        {/* Reglas automáticas de Apple Pay y Siri */}
        <MerchantRulesCard />

        {/* Instalar como App en iPhone */}
        <div className="p-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Share className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>Instalar como App en tu iPhone (PWA)</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Abre esta página en <strong>Safari</strong>, toca <strong>Compartir</strong> y elige <strong>&quot;Agregar a inicio&quot;</strong>.
          </p>
        </div>

        {/* Respaldo manual */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={exportJson}
            className="min-h-[38px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar copia JSON</span>
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
