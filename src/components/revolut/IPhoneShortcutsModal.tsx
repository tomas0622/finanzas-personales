'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { Smartphone, Check, Copy, Zap, Mic, CreditCard, X, Share } from 'lucide-react';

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
      <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-[var(--surface-raised)] border-t sm:border border-[var(--border-primary)] rounded-t-[28px] sm:rounded-[26px] p-5 sm:p-8 space-y-5 shadow-2xl relative safe-bottom">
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
        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Guía completa para iPhone, Siri y Apple Pay
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Registra gastos en 2do plano sin abrir Safari y sincroniza tu PWA al instante
            </p>
          </div>
        </div>

        {/* Valores rápidos para copiar */}
        <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Zap className="w-4 h-4 text-[var(--accent-teal)]" />
            <span>Datos para copiar en la acción &quot;Obtener contenido de URL&quot;</span>
          </div>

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

        <div className="space-y-3">
          {/* Paso a paso Atajo 1: Siri / Manual */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Mic className="w-4 h-4 text-[var(--accent-nu)]" />
              <span>1. Atajo &quot;Anotar gasto&quot; (Voz con Siri o 1 toque)</span>
            </div>
            <ol className="text-xs text-[var(--text-secondary)] space-y-1.5 list-decimal pl-4 leading-relaxed">
              <li>Abre <strong>Atajos</strong> → toca <strong>+</strong> → nómbralo <strong>&quot;Anotar gasto&quot;</strong>.</li>
              <li>Agrega <strong>Solicitar entrada</strong> (Tipo: <strong>Número</strong>, Pregunta: <em>¿Cuánto gastaste?</em>).</li>
              <li>Agrega <strong>Solicitar entrada</strong> (Tipo: <strong>Texto</strong>, Pregunta: <em>¿En qué gastaste?</em>).</li>
              <li>Agrega <strong>Obtener contenido de URL</strong> → pega la URL de arriba → despliega <strong>&gt;</strong>: Método <strong>POST</strong>, Encabezados <code>Authorization</code> y <code>Content-Type: application/json</code>, y Cuerpo <strong>JSON</strong> con <code>amount</code> (Entrada 1) y <code>description</code> (Entrada 2).</li>
              <li><em>Opcional:</em> agrega <strong>Mostrar notificación</strong> con <em>&quot;Gasto guardado ✓&quot;</em>.</li>
            </ol>
          </div>

          {/* Paso a paso Atajo 2: Apple Pay */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <CreditCard className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>2. Automatización Apple Pay (Al pagar con el iPhone)</span>
            </div>
            <ol className="text-xs text-[var(--text-secondary)] space-y-1.5 list-decimal pl-4 leading-relaxed">
              <li>En <strong>Atajos → Automatización → + → Transacción</strong>, selecciona tus tarjetas y activa <strong>Ejecutar de inmediato</strong>.</li>
              <li>Elige <strong>Nueva automatización en blanco</strong> y agrega <strong>Obtener contenido de URL</strong>.</li>
              <li>Configura Método <strong>POST</strong>, los mismos Encabezados (<code>Authorization</code> y <code>Content-Type</code>) y Cuerpo <strong>JSON</strong>:</li>
              <li>En <code>amount</code> selecciona <strong>Entrada de atajo → Monto</strong>; en <code>description</code> elige <strong>Entrada de atajo → Comercio</strong>; y opcionalmente en <code>cardName</code> escribe el nombre de tu tarjeta (ej. <code>Nu</code>) para sumar automáticamente al próximo corte.</li>
            </ol>
          </div>

          {/* Paso a paso Atajo 3: Registrar Ingresos con Siri */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Mic className="w-4 h-4 text-[var(--accent-teal)]" />
              <span>3. Atajo &quot;Registrar ingreso&quot; (Horas extras / Reembolsos)</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Duplica el atajo anterior apuntando a <code>{currentOrigin}/api/ingreso</code> con <code>amount</code> y <code>description</code> (y opcional <code>category</code>: <code>OVERTIME</code> o <code>REIMBURSEMENT</code>). Al decir <em>&quot;Oye Siri, registrar ingreso&quot;</em> se suma directo a tu bitácora del mes.
            </p>
          </div>

          {/* Paso 4: Instalar PWA */}
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Share className="w-4 h-4 text-[var(--accent-blue)]" />
              <span>3. Instalar como App en Pantalla de Inicio</span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Abre esta web en <strong>Safari</strong> → toca <strong>Compartir</strong> → <strong>&quot;Agregar a inicio&quot;</strong>. Luego abre esa app, entra a <strong>Ayuda → Sincronización Nube</strong> y pega tu token una sola vez.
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
