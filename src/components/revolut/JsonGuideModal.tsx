'use client';

import React, { useRef, useState } from 'react';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { useFinance } from '@/context/FinanceContext';
import { FileJson, Download, Upload, Copy, Check, X, ShieldCheck } from 'lucide-react';

interface JsonGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function JsonGuideModal({ isOpen, onClose }: JsonGuideModalProps) {
  const { importJson } = useFinance();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!isOpen) return null;

  const templateJson = JSON.stringify(INITIAL_FINANCIAL_STATE, null, 2);

  const handleDownloadTemplate = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(templateJson);
    const anchor = document.createElement('a');
    anchor.setAttribute('href', dataStr);
    anchor.setAttribute('download', 'plantilla_mi_finanza.json');
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleCopySchema = () => {
    navigator.clipboard.writeText(templateJson);
    setCopiedSchema(true);
    setTimeout(() => setCopiedSchema(false), 2500);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content && importJson(content)) {
        setImportFeedback({ ok: true, msg: 'Datos cargados correctamente. Ya puedes cerrar esta ventana.' });
        setTimeout(() => {
          setImportFeedback(null);
          onClose();
        }, 1200);
      } else {
        setImportFeedback({ ok: false, msg: 'El archivo no tiene un formato JSON válido. Usa la plantilla descargable.' });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[26px] p-6 sm:p-8 space-y-6 shadow-2xl relative">
        
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar guía"
          className="absolute top-5 right-5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-full hover:bg-[var(--surface-sunken)] transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Encabezado */}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 rounded-2xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] flex items-center justify-center shrink-0">
            <FileJson className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              Cómo cargar tus datos reales (Guía rápida)
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Tus cifras nunca salen de tu navegador. Usa la plantilla JSON para configurar tu perfil en 1 minuto.
            </p>
          </div>
        </div>

        {/* 3 Pasos intuitivos */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-bold text-[11px]">
              1
            </span>
            <p className="font-semibold text-[var(--text-primary)]">Descarga la plantilla</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Obtén el archivo base con la estructura exacta y sin errores de formato.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-bold text-[11px]">
              2
            </span>
            <p className="font-semibold text-[var(--text-primary)]">Edita tus montos</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Cambia tu nombre, salario, gastos fijos y deudas (en pesos COP sin puntos ni comas).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-1.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-bold text-[11px]">
              3
            </span>
            <p className="font-semibold text-[var(--text-primary)]">Importa el archivo</p>
            <p className="text-[var(--text-secondary)] leading-relaxed">
              Cárgalo aquí. Se guardará únicamente en el almacenamiento local de este dispositivo.
            </p>
          </div>
        </div>

        {/* Acciones principales */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="h-[42px] px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-sm"
          >
            <Download className="w-4 h-4" />
            <span>Descargar Plantilla JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-[42px] px-5 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-primary)] text-xs font-semibold border border-[var(--border-primary)] transition-all active:scale-95 flex items-center gap-2"
          >
            <Upload className="w-4 h-4 text-[var(--accent-blue)]" />
            <span>Cargar mi archivo JSON</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json,application/json"
            className="hidden"
          />

          <button
            type="button"
            onClick={handleCopySchema}
            className="h-[42px] px-4 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs border border-[var(--border-primary)] transition-all flex items-center gap-1.5 ml-auto"
          >
            {copiedSchema ? <Check className="w-3.5 h-3.5 text-[#00F5A0]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedSchema ? 'Copiado' : 'Copiar ejemplo'}</span>
          </button>
        </div>

        {importFeedback && (
          <div
            className={`p-3 rounded-xl text-xs font-medium border ${
              importFeedback.ok
                ? 'bg-[var(--accent-teal-soft)] border-[#00F5A0]/40 text-[#00F5A0]'
                : 'bg-[var(--accent-rose-soft)] border-[#FF3366]/40 text-[#FF3366]'
            }`}
          >
            {importFeedback.msg}
          </div>
        )}

        {/* Referencia rápida de campos */}
        <div className="space-y-2">
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]">
            Campos principales del esquema JSON
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
              <code className="text-[var(--accent-blue)] font-mono">appTitle</code>
              <span className="text-[var(--text-secondary)] block mt-0.5">Nombre que aparece en tu cabecera y tarjeta.</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
              <code className="text-[var(--accent-blue)] font-mono">targetMonthlyBuffer</code>
              <span className="text-[var(--text-secondary)] block mt-0.5">Meta mínima libre mensual (ej. 800000).</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
              <code className="text-[var(--accent-blue)] font-mono">incomes</code>
              <span className="text-[var(--text-secondary)] block mt-0.5">Salario, ahorros del mes, prima y extras.</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
              <code className="text-[var(--accent-blue)] font-mono">fixedExpenses / debts</code>
              <span className="text-[var(--text-secondary)] block mt-0.5">Lista de gastos fijos, cuotas y saldos de deuda.</span>
            </div>
          </div>
        </div>

        {/* Vista previa colapsable */}
        <details className="rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] p-3.5 text-xs">
          <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
            Ver ejemplo completo de plantilla JSON
          </summary>
          <pre className="mt-3 max-h-56 overflow-auto text-[11px] font-mono text-[var(--text-secondary)] leading-relaxed">
            {templateJson}
          </pre>
        </details>

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-tertiary)] pt-1">
          <ShieldCheck className="w-4 h-4 text-[#00F5A0] shrink-0" />
          <span>Consejo: guarda tu JSON editado en iCloud Drive o Archivos para restaurarlo fácilmente en cualquier momento.</span>
        </div>

      </div>
    </div>
  );
}
