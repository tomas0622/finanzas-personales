'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { generateGeminiExportMarkdown } from '@/domain/financialEngine';
import { Sparkles, Copy, Check, X, ShieldAlert } from 'lucide-react';

interface GeminiExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GeminiExportModal({ isOpen, onClose }: GeminiExportModalProps) {
  const { state } = useFinance();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const markdownContent = generateGeminiExportMarkdown(state);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(markdownContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.error('Error al copiar al portapapeles:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="bg-[var(--surface-raised)] border-t sm:border border-[var(--border-primary)] rounded-t-[28px] sm:rounded-[24px] max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pt-3 pb-1 flex justify-center sm:hidden shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[var(--border-active)] opacity-60" />
        </div>
        {/* Header */}
        <div className="p-6 border-b border-[var(--border-primary)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--accent-blue-soft)] border border-[var(--border-accent)] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[var(--accent-blue)]" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[var(--text-primary)] tracking-tight">
                Reporte de 1-Clic para Asesor AI
              </h3>
              <p className="text-xs text-[var(--text-secondary)] font-mono">
                Markdown estructurado compatible con ChatGPT, Claude, Gemini o cualquier AI
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-primary)] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Informative advice note */}
        <div className="px-6 py-3 bg-[var(--surface-sunken)] border-b border-[var(--border-primary)] flex items-center gap-3 text-xs text-[var(--text-secondary)]">
          <ShieldAlert className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
          <span>
            Pega este resumen en tu AI favorita (ChatGPT, Claude, Gemini, etc.) para auditar tu flujo de caja, optimizar abonos a deudas y validar tu margen libre mensual.
          </span>
        </div>

        {/* Markdown Content Area */}
        <div className="p-6 flex-1 overflow-y-auto font-mono text-xs text-[var(--text-primary)] bg-[var(--surface-base)] leading-relaxed whitespace-pre-wrap select-all border-b border-[var(--border-primary)]">
          {markdownContent}
        </div>

        {/* Actions Footer */}
        <div className="p-5 bg-[var(--surface-raised)] flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-secondary)] font-mono">
            {markdownContent.length} caracteres listos para análisis con AI
          </span>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-initial h-[42px] px-5 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-primary)] transition-colors"
            >
              Cerrar
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 sm:flex-initial h-[42px] px-6 rounded-full bg-[var(--btn-primary-bg)] hover:opacity-90 text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-[#00A87E]" />
                  <span>¡Copiado al Portapapeles!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Exporte para AI</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
