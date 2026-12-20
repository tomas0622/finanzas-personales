'use client';

import React, { useRef } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { Download, Upload, Sparkles, RefreshCcw, Sun, Moon, FileJson } from 'lucide-react';

interface HeaderProps {
  onOpenGeminiModal: () => void;
  onOpenJsonGuide: () => void;
}

export function Header({ onOpenGeminiModal, onOpenJsonGuide }: HeaderProps) {
  const { state, exportJson, importJson, resetToDefaults, toggleTheme } = useFinance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDark = state.theme === 'dark';

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const ok = importJson(content);
        if (ok) {
          alert('Datos importados y conciliados exitosamente.');
        } else {
          alert('El archivo no tiene el formato JSON válido.');
        }
      }
    };
    reader.readAsText(file);
  };

  return (
    <header className="sticky top-0 z-40 bg-[var(--header-bg)] backdrop-blur-xl border-b border-[var(--header-border)] transition-colors">
      <div className="max-w-[1200px] mx-auto px-6 h-[72px] flex items-center justify-between">
        {/* Wordmark Revolut-Style */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-extrabold text-sm flex items-center justify-center tracking-tighter shadow-sm">
            TG
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)] font-sans">
              {state.appTitle}
            </h1>
            <p className="text-[11px] text-[var(--text-secondary)] font-mono tracking-tight">
              Flujo de Caja • Meta $800k Libres • Nu Colombia
            </p>
          </div>
        </div>

        {/* Acciones en Cápsula (9999px pill) */}
        <div className="flex items-center gap-2">
          {/* Toggle Modo Oscuro / Claro con Etiqueta */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Cambiar a Paleta Clara Luminosa' : 'Cambiar a Paleta Oscura Nu'}
            className="h-[42px] px-3 sm:px-4 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-primary)] flex items-center gap-2 transition-colors active:scale-95 text-xs font-mono"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-[#F59E0B]" />
                <span className="hidden sm:inline">Modo Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[var(--accent-blue)]" />
                <span className="hidden sm:inline">Modo Oscuro</span>
              </>
            )}
          </button>

          {/* Botón Exportar para Gemini */}
          <button
            type="button"
            onClick={onOpenGeminiModal}
            className="h-[42px] px-4 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span className="hidden sm:inline">Exporte Gemini</span>
            <span className="sm:hidden">Gemini</span>
          </button>

          {/* Guía y Plantilla JSON */}
          <button
            type="button"
            onClick={onOpenJsonGuide}
            title="Guía rápida y descarga de plantilla JSON"
            className="h-[42px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1.5"
          >
            <FileJson className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span className="hidden md:inline">Plantilla</span>
          </button>

          {/* Backup JSON */}
          <button
            type="button"
            onClick={exportJson}
            title="Descargar respaldo JSON"
            className="h-[42px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">JSON</span>
          </button>

          {/* Cargar JSON */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importar respaldo JSON"
            className="h-[42px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cargar</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileUpload}
            accept=".json"
            className="hidden"
          />

          {/* Restablecer Valores Semilla */}
          <button
            type="button"
            onClick={() => {
              if (confirm('¿Restablecer los datos a la plantilla de ejemplo inicial?')) {
                resetToDefaults();
              }
            }}
            title="Restablecer valores semilla iniciales"
            className="h-[42px] w-[42px] rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-primary)] flex items-center justify-center transition-colors active:scale-95"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
