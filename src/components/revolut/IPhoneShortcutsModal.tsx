'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { Smartphone, Check, Copy, Zap, Mic, CreditCard, X } from 'lucide-react';

interface IPhoneShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function IPhoneShortcutsModal({ isOpen, onClose }: IPhoneShortcutsModalProps) {
  const { syncToken } = useFinance();
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://finanzas-personales-gray-nine.vercel.app';
  const apiUrl = `${currentOrigin}/api/gasto`;
  const authHeaderValue = `Bearer ${syncToken || 'TU_TOKEN_SECRETO'}`;
  const jsonExample = '{"amount": 25000, "description": "Almuerzo"}';

  const copyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full sm:max-w-xl max-h-[90vh] overflow-y-auto bg-[var(--surface-raised)] border-t sm:border border-[var(--border-primary)] rounded-t-[28px] sm:rounded-[26px] p-6 sm:p-8 space-y-5 shadow-2xl relative safe-bottom">
        <div className="flex justify-center sm:hidden -mt-2 mb-1">
          <div className="w-10 h-1.5 rounded-full bg-[var(--border-active)] opacity-60" />
        </div>

        {/* Botón Cerrar */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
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
              Atajos Silenciosos (iPhone & Apple Pay)
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Registra gastos por debajo en 2do plano sin abrir Safari ni la PWA
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Método 1: API Silenciosa en 2do plano */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Zap className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>1. Registro Silencioso (&quot;Obtener contenido de URL&quot;)</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              En la app <strong>Atajos</strong> usa la acción <strong>&quot;Obtener contenido de URL&quot;</strong> (<em>Get Contents of URL</em>). Corre en segundo plano sin abrir Safari y se sincroniza directo con tu PWA y tu PC:
            </p>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] font-mono">
                <span className="truncate mr-2 text-[var(--text-primary)]">POST {apiUrl}</span>
                <button
                  type="button"
                  onClick={() => copyText('url', apiUrl)}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-sans font-semibold flex items-center gap-1"
                >
                  {copiedField === 'url' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'url' ? 'Copiado' : 'URL'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] font-mono">
                <span className="truncate mr-2 text-[var(--text-secondary)]">Authorization: {authHeaderValue}</span>
                <button
                  type="button"
                  onClick={() => copyText('auth', authHeaderValue)}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-sans font-semibold flex items-center gap-1"
                >
                  {copiedField === 'auth' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'auth' ? 'Copiado' : 'Header'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] font-mono">
                <span className="truncate mr-2 text-[var(--text-secondary)]">{jsonExample}</span>
                <button
                  type="button"
                  onClick={() => copyText('body', jsonExample)}
                  className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-sans font-semibold flex items-center gap-1"
                >
                  {copiedField === 'body' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'body' ? 'Copiado' : 'JSON'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Método 2: Siri */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Mic className="w-4 h-4 text-[var(--accent-nu)]" />
              <span>2. Con Siri (&quot;Oye Siri, anotar gasto&quot;)</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Pide el monto y concepto con <em>&quot;Solicitar entrada&quot;</em> y envíalos como JSON en <strong>Obtener contenido de URL</strong>. Siri confirmará al instante sin abrir el navegador.
            </p>
          </div>

          {/* Método 3: Automatización Apple Pay */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <CreditCard className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>3. Automatización Apple Pay (100% Automático)</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              En <strong>Atajos → Automatización → Transacción</strong>, activa <em>&quot;Ejecutar de inmediato&quot;</em> y conecta el <strong>Monto</strong> y <strong>Comercio</strong> de la tarjeta al JSON de <code>/api/gasto</code>. Al abrir tu PWA ya estará descontado.
            </p>
          </div>
        </div>

        <div className="pt-1 flex justify-end">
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
