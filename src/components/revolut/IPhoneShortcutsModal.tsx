'use client';

import React, { useState } from 'react';
import { Smartphone, Check, Copy, Zap, Mic, CreditCard, X } from 'lucide-react';

interface IPhoneShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function IPhoneShortcutsModal({ isOpen, onClose }: IPhoneShortcutsModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://tu-app.vercel.app';
  const exampleUrl = `${currentOrigin}/?gasto=25000&desc=Almuerzo`;

  const handleCopy = () => {
    navigator.clipboard.writeText(exampleUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto bg-[var(--surface-raised)] border-t sm:border border-[var(--border-primary)] rounded-t-[28px] sm:rounded-[26px] p-6 sm:p-8 space-y-6 shadow-2xl relative safe-bottom">
        <div className="flex justify-center sm:hidden -mt-2 mb-1">
          <div className="w-10 h-1.5 rounded-full bg-[var(--border-active)] opacity-60" />
        </div>
        
        {/* Botón Cerrar */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-full hover:bg-[var(--surface-sunken)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Encabezado */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] flex items-center justify-center">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Atajos de iPhone & Apple Pay
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Registra gastos en tu Bolsillo al instante desde la app Atajos o con Siri
            </p>
          </div>
        </div>

        {/* 3 Métodos de Atajos de iOS */}
        <div className="space-y-3">
          
          {/* Método 1: URL Scheme Automático */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Zap className="w-4 h-4 text-[#F59E0B]" />
              <span>1. Registro Instantáneo por URL (Atajo de 1 Acción)</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Crea un atajo en iOS con la acción <strong>&quot;Abrir URLs&quot;</strong> apuntando a tu app con los parámetros <code>gasto</code> y <code>desc</code>. La app lo agrega a tu bolsillo y limpia la pantalla automáticamente:
            </p>

            <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] font-mono text-xs text-[var(--text-primary)]">
              <span className="truncate mr-2">{exampleUrl}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="shrink-0 text-xs px-2.5 py-1 rounded-lg bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-sans font-semibold flex items-center gap-1 active:scale-95 transition-all"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-[var(--accent-teal)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedUrl ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
          </div>

          {/* Método 2: Con Siri */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Mic className="w-4 h-4 text-[#820ad1]" />
              <span>2. Dictado por Voz con Siri</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              En la app Atajos de iOS, añade la acción <em>&quot;Solicitar entrada (Número)&quot;</em> y conéctala a la URL de tu app. Al decir <em>&quot;Oye Siri, anotar gasto&quot;</em>, te preguntará el monto y lo sumará a tus gastos sin tener que teclear.
            </p>
          </div>

          {/* Método 3: Automatización de Apple Pay / Notificaciones */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <CreditCard className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>3. Automatización al pagar con Apple Pay o Nu</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              En iOS puedes crear una <strong>Automatización Personal</strong> con el disparador <em>&quot;Al recibir notificación de Nu / Wallet&quot;</em> para que abra tu atajo y concilie la transacción automáticamente.
            </p>
          </div>

        </div>

        {/* Botón de cierre */}
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-[40px] px-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all shadow-sm"
          >
            Entendido
          </button>
        </div>

      </div>
    </div>
  );
}