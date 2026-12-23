'use client';

import React, { useRef } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { Download, Upload, Sparkles, RefreshCcw, Sun, Moon, FileJson, Settings2 } from 'lucide-react';

interface HeaderProps {
  onOpenGeminiModal: () => void;
  onOpenJsonGuide: () => void;
  onOpenHelpHub: () => void;
}

export function Header({ onOpenGeminiModal, onOpenJsonGuide, onOpenHelpHub }: HeaderProps) {
  const { state, exportJson, importJson, resetToDefaults, toggleTheme } = useFinance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isDark = state.theme === 'dark';

  const initials = state.appTitle
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'MF';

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
    <header className="sticky top-0 z-40 bg-[var(--header-bg)] backdrop-blur-xl border-b border-[var(--header-border)] transition-colors safe-top">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-[64px] sm:h-[72px] flex items-center justify-between gap-3">
        {/* Identidad limpia */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-bold text-xs flex items-center justify-center tracking-tight shadow-sm shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-semibold tracking-tight text-[var(--text-primary)] truncate">
              {state.appTitle}
            </h1>
            <p className="text-[10px] sm:text-[11px] text-[var(--text-secondary)] truncate font-mono">
              {state.currentMonthLabel || 'Mes actual'} · Cajitas
            </p>
          </div>
        </div>

        {/* Acciones limpias (sin truncar el título en iPhone) */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Toggle Modo Claro / Oscuro (solo desktop; en móvil vive dentro de Ajustes) */}
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="hidden sm:flex min-w-[40px] h-[40px] px-3 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-primary)] items-center justify-center gap-1.5 transition-colors active:scale-95 text-xs font-medium"
          >
            {isDark ? (
              <>
                <Sun className="w-4 h-4 text-[#F59E0B]" />
                <span>Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[var(--accent-blue)]" />
                <span>Oscuro</span>
              </>
            )}
          </button>

          {/* Ajustes, Guías y Datos (siempre visible, agrupa Tema, JSON, Nube, Face ID y Guías) */}
          <button
            type="button"
            onClick={onOpenHelpHub}
            title="Ajustes, guías, datos y sincronización"
            aria-label="Ajustes y Guías"
            className="min-w-[40px] h-[40px] px-3 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-primary)] text-xs font-semibold border border-[var(--border-primary)] transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Settings2 className="w-4 h-4 text-[var(--accent-blue)]" />
            <span className="hidden sm:inline">Ajustes y Guías</span>
          </button>

          {/* Mis Datos solo desktop (en móvil está en Ajustes) */}
          <button
            type="button"
            onClick={onOpenJsonGuide}
            title="Configurar datos con AI o JSON"
            className="hidden md:flex h-[40px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-primary)] text-xs font-medium border border-[var(--border-primary)] transition-colors items-center gap-1.5 active:scale-95"
          >
            <FileJson className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
            <span>Mis Datos</span>
          </button>

          {/* Exporte AI */}
          <button
            type="button"
            onClick={onOpenGeminiModal}
            className="h-[40px] px-4 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Exporte AI</span>
            <span className="sm:hidden">AI</span>
          </button>

          {/* Controles secundarios solo escritorio */}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={exportJson}
              title="Descargar respaldo JSON"
              className="h-[40px] px-3 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Importar archivo JSON"
              className="h-[40px] px-3 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-colors flex items-center gap-1"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".json"
              className="hidden"
            />

            <button
              type="button"
              onClick={() => {
                if (confirm('¿Restablecer los datos a la plantilla de ejemplo inicial?')) {
                  resetToDefaults();
                }
              }}
              title="Restablecer ejemplo"
              className="h-[40px] w-[40px] rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] text-[var(--text-tertiary)] hover:text-[var(--accent-rose)] border border-[var(--border-primary)] flex items-center justify-center transition-colors"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
