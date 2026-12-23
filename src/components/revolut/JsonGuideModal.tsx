'use client';

import React, { useRef, useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { validateFinancialJson } from '@/domain/jsonValidator';
import { formatCop } from '@/domain/financialEngine';
import {
  FileJson,
  Download,
  Upload,
  Copy,
  Check,
  X,
  ShieldCheck,
  Sparkles,
  Code2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

interface JsonGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ModalTab = 'AI_PROMPT' | 'PASTE_JSON' | 'FILE_TEMPLATE';

const V4_SCHEMA_EXAMPLE_OBJECT = {
  schemaVersion: 4,
  appTitle: 'MI FINANZA',
  theme: 'light',
  currentMonthLabel: 'Diciembre 2026',
  targetMonthlyBuffer: 800000,
  unassignedBalance: 200000,
  accounts: [
    {
      id: 'acc-nu',
      bankId: 'nu',
      name: 'Cuenta Nu (Cajitas)',
      type: 'SAVINGS',
      balance: 2000000,
      annualYieldEa: 9.85,
    },
  ],
  cajitas: [
    {
      id: 'caj-fx-1',
      name: 'Arriendo',
      cajitaType: 'FIXED_MONTHLY',
      balance: 800000,
      monthlyTarget: 800000,
      fundedThisMonth: 800000,
      spentThisMonth: 0,
      isPaid: false,
      isEssential: true,
      linkedFixedId: 'fx-1',
      overflowToPocket: false,
      isActive: true,
    },
    {
      id: 'caj-fx-2',
      name: 'Gasolina',
      cajitaType: 'FIXED_ACCUMULATIVE',
      balance: 150000,
      monthlyTarget: 150000,
      fundedThisMonth: 150000,
      spentThisMonth: 0,
      isPaid: false,
      isEssential: true,
      linkedFixedId: 'fx-2',
      overflowToPocket: true,
      isActive: true,
    },
    {
      id: 'caj-pocket',
      name: 'Bolsillo Libre',
      cajitaType: 'POCKET',
      balance: 800000,
      monthlyTarget: 800000,
      fundedThisMonth: 800000,
      spentThisMonth: 0,
      isPaid: false,
      isEssential: false,
      overflowToPocket: false,
      isActive: true,
    },
    {
      id: 'caj-res-card-1',
      name: 'Reserva Pago Tarjeta Principal',
      cajitaType: 'CREDIT_CARD_RESERVE',
      balance: 0,
      monthlyTarget: 550000,
      fundedThisMonth: 0,
      spentThisMonth: 0,
      isPaid: false,
      isEssential: false,
      linkedCardId: 'card-1',
      reservedCurrentStatement: 0,
      reservedNextStatement: 0,
      overflowToPocket: false,
      isActive: true,
    },
    {
      id: 'caj-goal-emergency',
      name: 'Fondo de Emergencia',
      cajitaType: 'GOAL',
      balance: 250000,
      monthlyTarget: 0,
      fundedThisMonth: 250000,
      spentThisMonth: 0,
      isPaid: false,
      isEssential: false,
      annualYieldEa: 9.85,
      goalRole: 'EMERGENCY_FUND',
      overflowToPocket: false,
      isActive: true,
    },
  ],
  transactions: [],
  monthlySnapshots: [],
  assets: [
    {
      id: 'ast-1',
      name: 'Vehículo / Bien ejemplo (si no hay, deja [])',
      estimatedValue: 10000000,
      ownershipPercent: 100,
    },
  ],
  incomes: {
    salary: 3500000,
    savingsNov: 0,
    primaDic: 1750000,
    extras: 0,
    savingsDic: 0,
    applePayIngresos: 0,
  },
  incomeEntries: [
    {
      id: 'inc-1',
      description: 'Horas extras / Bono ejemplo (si no hay, deja [])',
      amount: 150000,
      date: '2026-12-20',
      category: 'OVERTIME',
      status: 'RECEIVED',
    },
  ],
  merchantRules: [
    {
      id: 'rule-1',
      keyword: 'texaco',
      targetType: 'FIXED',
      fixedExpenseId: 'fx-1',
    },
  ],
  fixedExpenses: [
    {
      id: 'fx-1',
      name: 'Arriendo',
      amount: 800000,
      isActive: true,
      isPaid: false,
      paymentMethod: 'CASH',
      frequency: 'MONTHLY',
      category: 'vivienda',
    },
    {
      id: 'fx-2',
      name: 'Plan Móvil',
      amount: 60000,
      isActive: true,
      isPaid: false,
      paymentMethod: 'CREDIT',
      frequency: 'MONTHLY',
      category: 'servicios',
    },
  ],
  pocketExpenses: [
    {
      id: 'pk-1',
      description: 'Almuerzo ejemplo (si no tienes gastos hoy, deja esta lista [] vacía)',
      amount: 25000,
      date: '2026-12-22',
      source: 'MANUAL',
    },
  ],
  customSpecialExpenses: [
    {
      id: 'sp-1',
      name: 'Evento puntual (ej. Paseo o Regalo)',
      totalAmount: 500000,
      installments: 1,
      monthlyPayment: 500000,
      interestRateMv: 0,
      startMonth: 'NEXT',
      totalWithInterest: 500000,
      remainingInstallments: 1,
      createdAt: '2026-12-01',
    },
  ],
  customDebts: [
    {
      id: 'debt-1',
      name: 'Crédito / Cuota',
      monthlyQuota: 224000,
      frequency: 'MONTHLY',
      remainingBalance: 2000000,
      extraPaymentThisMonth: 0,
      isPriority: true,
      isActive: true,
    },
  ],
  activeCardId: 'card-1',
  cards: [
    {
      id: 'card-1',
      bankId: 'bancolombia',
      bankName: 'Bancolombia',
      alias: 'Tarjeta Principal',
      last4: '1234',
      cutDay: 15,
      payDay: 4,
      minimumPayment: 550000,
      totalDebt: 1500000,
      statements: [
        {
          monthName: 'Mes Actual',
          cutDate: 'Corte día 15',
          payDate: 'Pago día 4',
          minimumPayment: 550000,
          isEstimated: false,
        },
        {
          monthName: 'Próximo Mes',
          cutDate: 'Corte día 15',
          payDate: 'Pago día 4',
          minimumPayment: 420000,
          isEstimated: true,
        },
      ],
      purchases: [
        {
          id: 'cp-1',
          merchant: 'Compra diferida ejemplo',
          monthlyAmount: 100000,
          totalInstallments: 6,
          currentInstallment: 2,
          interestRateMv: 0,
          remainingBalance: 400000,
        },
      ],
    },
  ],
};

const AI_BUILDER_PROMPT = `Actúa como un arquitecto financiero amigable y preciso. Necesito que me ayudes a generar el archivo JSON completo (esquema v4 modelo Cajitas Multi-Banco) para mi app de finanzas personales.

Por favor hazme las preguntas necesarias de forma ordenada y sencilla (agrupadas en 4 bloques cortos):
1. Nombre para mi panel (ej. "MI FINANZA"), mes actual (ej. "Diciembre 2026"), meta libre mensual para mi bolsillo personal (ej. 800000) y mis **cuentas bancarias líquidas reales hoy** ("accounts": banco, nombre, saldo real sumando cuenta + cajitas de ese banco, y rendimiento E.A. % si aplica, ej. 9.85% E.A. en Nu).
2. Mis ingresos del mes actual ("salary", "savingsNov", "extras"), lo proyectado para el próximo mes ("primaDic", "savingsDic") y cuentas por cobrar ("incomeEntries").
3. Mis gastos fijos ("fixedExpenses"): nombre, monto, si está activo, si ya lo pagué ("isPaid"), si lo pago por Débito ("CASH") o Tarjeta de Crédito ("CREDIT"), categoría ("vivienda", "transporte", "servicios", "personal", "otros"), y mis **Cajitas iniciales ("cajitas[]")** con saldo actual, \`fundedThisMonth\`, \`spentThisMonth\`, \`isPaid\`, \`isEssential\`, \`annualYieldEa\`, \`reservedCurrentStatement\` / \`reservedNextStatement\` en reservas de tarjeta y cumplimiento exacto de \`Σ accounts.balance === unassignedBalance + Σ cajitas.balance\`.
4. Mis deudas/cuotas activas ("customDebts" con "interestRateMv" y "remainingInstallments"), TODAS mis tarjetas de crédito ("cards" con sus "statements" y "purchases" diferidas), bienes ("assets" con "ownershipPercent"), eventos futuros ("customSpecialExpenses"), reglas Apple Pay/Siri ("merchantRules"), historial ("transactions[]") y cierres previos ("monthlySnapshots[]").

Reglas estrictas para el JSON final que me entregarás cuando responda tus preguntas:
- Todos los montos deben ser números enteros en pesos sin puntos, comas ni signo $ (ejemplo: 3500000).
- Incluye explícitamente los arreglos \`cajitas[]\`, \`transactions[]\` y \`monthlySnapshots[]\` verificando que \`Σ accounts.balance === unassignedBalance + Σ cajitas.balance\`.
- Si un arreglo no tiene registros reales del usuario (como "pocketExpenses", "cards", "transactions", "monthlySnapshots", "assets" o "customDebts"), déjalo vacío [] sin inventar datos.
- Entrega ÚNICAMENTE un bloque de código JSON válido con esta estructura exacta (sin texto adicional después):

${JSON.stringify(V4_SCHEMA_EXAMPLE_OBJECT, null, 2)}

Empieza haciéndome el primer bloque de preguntas.`;

export function JsonGuideModal({ isOpen, onClose }: JsonGuideModalProps) {
  const { importJson } = useFinance();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<ModalTab>('AI_PROMPT');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedSchema, setCopiedSchema] = useState(false);
  const [pastedJson, setPastedJson] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  if (!isOpen) return null;

  const templateJson = JSON.stringify(V4_SCHEMA_EXAMPLE_OBJECT, null, 2);
  const validation = pastedJson.trim() ? validateFinancialJson(pastedJson) : null;

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(AI_BUILDER_PROMPT);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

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

  const handleApplyPastedJson = () => {
    if (!validation?.isValid) return;
    if (importJson(pastedJson)) {
      setImportFeedback({ ok: true, msg: 'Datos validados y guardados en tu dispositivo.' });
      setTimeout(() => {
        setImportFeedback(null);
        onClose();
      }, 1100);
    } else {
      setImportFeedback({ ok: false, msg: 'No se pudo importar el JSON.' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const check = validateFinancialJson(content || '');
      if (check.isValid && importJson(content)) {
        setImportFeedback({ ok: true, msg: 'Archivo válido e importado correctamente.' });
        setTimeout(() => {
          setImportFeedback(null);
          onClose();
        }, 1100);
      } else {
        setImportFeedback({
          ok: false,
          msg: check.error || 'El archivo no tiene un formato JSON válido.',
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full sm:max-w-3xl max-h-[90vh] overflow-y-auto bg-[var(--surface-raised)] border-t sm:border border-[var(--border-primary)] rounded-t-[28px] sm:rounded-[26px] p-6 sm:p-8 space-y-5 shadow-2xl relative safe-bottom">
        <div className="flex justify-center sm:hidden -mt-2 mb-1">
          <div className="w-10 h-1.5 rounded-full bg-[var(--border-active)] opacity-60" />
        </div>
        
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
              Configura tus finanzas reales en 1 minuto
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Genera tu JSON guiado con AI, pégalo aquí con validación automática o sube tu archivo.
            </p>
          </div>
        </div>

        {/* Selector de Pestañas */}
        <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
          <button
            type="button"
            onClick={() => setActiveTab('AI_PROMPT')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'AI_PROMPT'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>1. Crear con AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('PASTE_JSON')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'PASTE_JSON'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>2. Pegar JSON</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('FILE_TEMPLATE')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'FILE_TEMPLATE'
                ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>3. Archivo / Plantilla</span>
          </button>
        </div>

        {/* ══════════ PESTAÑA 1: PROMPT PARA AI ══════════ */}
        {activeTab === 'AI_PROMPT' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)] block mb-1">¿No quieres armar el JSON a mano?</strong>
              Copia este prompt y pégalo en ChatGPT, Claude, Gemini o cualquier AI. Te hará preguntas simples sobre tus ingresos, gastos y deudas, y te entregará el JSON exacto listo para pegar en la pestaña <strong>2. Pegar JSON</strong>.
            </div>

            <div className="relative">
              <pre className="p-4 rounded-2xl bg-[var(--surface-base)] border border-[var(--border-primary)] text-[11px] font-mono text-[var(--text-secondary)] max-h-60 overflow-y-auto whitespace-pre-wrap leading-relaxed select-all">
                {AI_BUILDER_PROMPT}
              </pre>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopyPrompt}
                className="h-[42px] px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-sm"
              >
                {copiedPrompt ? <Check className="w-4 h-4 text-[var(--accent-teal)]" /> : <Copy className="w-4 h-4" />}
                <span>{copiedPrompt ? '¡Prompt Copiado!' : 'Copiar Prompt para AI'}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('PASTE_JSON')}
                className="h-[42px] px-5 rounded-full bg-[var(--surface-sunken)] hover:bg-[var(--border-primary)] text-[var(--text-primary)] text-xs font-semibold border border-[var(--border-primary)] transition-all flex items-center gap-2"
              >
                <span>Ya tengo mi JSON</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ══════════ PESTAÑA 2: PEGAR JSON CON VALIDADOR EN VIVO ══════════ */}
        {activeTab === 'PASTE_JSON' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--text-secondary)]">
                Pega abajo el JSON generado por la AI (incluso si incluye <code className="font-mono">```json</code>):
              </span>
              <button
                type="button"
                onClick={() => setPastedJson(templateJson)}
                className="text-[11px] font-medium text-[var(--accent-blue)] hover:underline shrink-0"
              >
                Cargar ejemplo base
              </button>
            </div>

            <textarea
              value={pastedJson}
              onChange={(e) => setPastedJson(e.target.value)}
              placeholder='Pega aquí tu JSON... ej: { "appTitle": "MI FINANZA", "incomes": { "salary": 3500000 }, "fixedExpenses": [...] }'
              rows={9}
              spellCheck={false}
              className="w-full p-4 rounded-2xl bg-[var(--surface-base)] border border-[var(--border-primary)] focus:border-[var(--accent-blue)] text-xs font-mono text-[var(--text-primary)] leading-relaxed resize-y"
            />

            {/* Estado de validación en tiempo real */}
            {validation && (
              <div
                className={`p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
                  validation.isValid
                    ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)]/40 text-[var(--accent-teal)]'
                    : 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)]/40 text-[var(--accent-rose)]'
                }`}
              >
                {validation.isValid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  {validation.isValid && validation.summary ? (
                    <>
                      <p className="font-semibold">JSON válido y listo para importar</p>
                      <p className="text-[var(--text-primary)] opacity-90">
                        Panel: <strong>{validation.summary.appTitle}</strong> · Salario:{' '}
                        <strong>{formatCop(validation.summary.salary)}</strong> ·{' '}
                        {validation.summary.fixedCount} gastos fijos ·{' '}
                        {validation.summary.nuPurchasesCount} compras en cuotas
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">Error de validación</p>
                      <p className="text-[var(--text-primary)] opacity-90">{validation.error}</p>
                    </>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              {pastedJson && (
                <button
                  type="button"
                  onClick={() => setPastedJson('')}
                  className="h-[42px] px-4 rounded-full bg-[var(--surface-sunken)] text-[var(--text-secondary)] text-xs border border-[var(--border-primary)] hover:text-[var(--text-primary)]"
                >
                  Limpiar
                </button>
              )}

              <button
                type="button"
                disabled={!validation?.isValid}
                onClick={handleApplyPastedJson}
                className="h-[42px] px-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Aplicar y Guardar Datos</span>
              </button>
            </div>
          </div>
        )}

        {/* ══════════ PESTAÑA 3: ARCHIVO / PLANTILLA ══════════ */}
        {activeTab === 'FILE_TEMPLATE' && (
          <div className="space-y-4">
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
                <span>Subir archivo .json</span>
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
                {copiedSchema ? <Check className="w-3.5 h-3.5 text-[var(--accent-teal)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSchema ? 'Copiado' : 'Copiar ejemplo'}</span>
              </button>
            </div>

            <details className="rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] p-3.5 text-xs">
              <summary className="cursor-pointer font-medium text-[var(--text-primary)] select-none">
                Ver esquema completo de plantilla JSON
              </summary>
              <pre className="mt-3 max-h-56 overflow-auto text-[11px] font-mono text-[var(--text-secondary)] leading-relaxed">
                {templateJson}
              </pre>
            </details>
          </div>
        )}

        {importFeedback && (
          <div
            className={`p-3 rounded-xl text-xs font-medium border ${
              importFeedback.ok
                ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)]/40 text-[var(--accent-teal)]'
                : 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)]/40 text-[var(--accent-rose)]'
            }`}
          >
            {importFeedback.msg}
          </div>
        )}

        <div className="flex items-center gap-2 text-[11px] text-[var(--text-tertiary)] pt-1 border-t border-[var(--border-primary)]">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)] shrink-0" />
          <span>
            Tus datos se guardan localmente en tu dispositivo y, cuando activas la sincronización en la nube, se respaldan de forma privada en tu instancia de Vercel Blob protegida por token y bloqueo con PIN/Face ID.
          </span>
        </div>

      </div>
    </div>
  );
}
