'use client';

import React, { useState, useRef, useId } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { StatementTransaction, LoadedStatement } from '@/types/finance';
import { formatCop, getConsolidatedCards } from '@/domain/financialEngine';
import {
  ColumnMapping,
  parseDelimitedStatement,
  parsePdfLinesToTransactions,
} from '@/domain/statementParser';
import {
  UploadCloud,
  FileText,
  Lock,
  CheckCircle2,
  AlertCircle,
  X,
  Shield,
  ArrowUpRight,
  ArrowDownRight,
  SlidersHorizontal,
} from 'lucide-react';

type ImportDestination = 'HISTORY_ONLY' | 'CARD_PURCHASES' | 'POCKET_EXPENSES';

export function StatementUploader() {
  const { state, addLoadedStatement, deleteLoadedStatement, addCardPurchase, addPocketExpense } = useFinance();
  const cards = getConsolidatedCards(state);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pdfPassword, setPdfPassword] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Estado del parser CSV / mapeo manual de columnas
  const [rawCsvText, setRawCsvText] = useState<string | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [rawPdfLines, setRawPdfLines] = useState<string[]>([]);

  // Previsualización editable antes de confirmar
  const [previewTransactions, setPreviewTransactions] = useState<StatementTransaction[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [destination, setDestination] = useState<ImportDestination>('HISTORY_ONLY');
  const [targetCardId, setTargetCardId] = useState<string>(cards[0]?.id || '');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const applyParsedPreview = (txs: StatementTransaction[]) => {
    setPreviewTransactions(txs);
    const initialSel: Record<string, boolean> = {};
    txs.forEach((t) => {
      initialSel[t.id] = true;
    });
    setSelectedIds(initialSel);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setStatusMessage(null);
    setRawCsvText(null);
    setCsvHeaders([]);
    setMapping(null);
    setRawPdfLines([]);
    setPreviewTransactions([]);
    setIsProcessing(true);

    try {
      const lowerName = file.name.toLowerCase();
      if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt') || file.type.includes('csv') || file.type.includes('text')) {
        const text = await file.text();
        setRawCsvText(text);
        const parsed = parseDelimitedStatement(text);
        setCsvHeaders(parsed.headers);
        setMapping(parsed.mapping);
        applyParsedPreview(parsed.transactions);
        if (parsed.transactions.length > 0) {
          setStatusMessage({
            type: 'success',
            text: `Se detectaron ${parsed.transactions.length} movimientos. Revisa las columnas y confirma antes de guardar.`,
          });
        } else {
          setStatusMessage({
            type: 'error',
            text: parsed.warnings[0] || 'No se reconocieron montos. Ajusta el mapeo de columnas manualmente.',
          });
        }
      } else if (lowerName.endsWith('.pdf') || file.type.includes('pdf')) {
        await parsePdfFile(file, pdfPassword);
      } else {
        setStatusMessage({ type: 'error', text: 'Formato no compatible. Carga un archivo PDF o CSV.' });
      }
    } catch (err: unknown) {
      console.error('Error parseando archivo:', err);
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error al leer el archivo. Verifica la contraseña si es PDF.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRemapCsv = (patch: Partial<ColumnMapping>) => {
    if (!rawCsvText || !mapping) return;
    const nextMap = { ...mapping, ...patch };
    const parsed = parseDelimitedStatement(rawCsvText, nextMap);
    setCsvHeaders(parsed.headers);
    setMapping(parsed.mapping);
    applyParsedPreview(parsed.transactions);
    if (parsed.transactions.length > 0) {
      setStatusMessage({
        type: 'success',
        text: `Columnas actualizadas: ${parsed.transactions.length} movimientos listos para revisar.`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text: 'Con estas columnas no se detectaron montos válidos. Prueba cambiando la columna de Monto.',
      });
    }
  };

  const parsePdfFile = async (file: File, password: string) => {
    const arrayBuffer = await file.arrayBuffer();
    const pdfjsLib = await import('pdfjs-dist');

    if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
      pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
    }

    const loadingTask = pdfjsLib.getDocument({
      data: arrayBuffer,
      password: password || undefined,
    });

    const pdf = await loadingTask.promise;
    const groupedLines: string[] = [];

    for (let pageNum = 1; pageNum <= Math.min(pdf.numPages, 15); pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Agrupar fragmentos por coordenada Y para reconstruir cada fila real de tabla
      const rowsByY = new Map<number, { x: number; str: string }[]>();
      for (const item of textContent.items) {
        if (!('str' in item) || !item.str.trim()) continue;
        const typed = item as { str: string; transform?: number[] };
        const y = Math.round((typed.transform?.[5] ?? 0) / 3) * 3;
        const x = typed.transform?.[4] ?? 0;
        if (!rowsByY.has(y)) rowsByY.set(y, []);
        rowsByY.get(y)!.push({ x, str: typed.str });
      }

      const sortedY = Array.from(rowsByY.keys()).sort((a, b) => b - a);
      for (const y of sortedY) {
        const line = rowsByY
          .get(y)!
          .sort((a, b) => a.x - b.x)
          .map((it) => it.str)
          .join(' ')
          .trim();
        if (line) groupedLines.push(line);
      }
    }

    setRawPdfLines(groupedLines.slice(0, 60));
    const parsed = parsePdfLinesToTransactions(groupedLines);
    applyParsedPreview(parsed.transactions);

    if (parsed.transactions.length > 0) {
      setStatusMessage({
        type: 'success',
        text: `PDF desbloqueado (${pdf.numPages} págs.). Se extrajeron ${parsed.transactions.length} movimientos para tu confirmación.`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text: 'El PDF se abrió, pero su tabla tiene un formato no estándar. Revisa las líneas detectadas abajo o expórtalo como CSV / pásalo a tu IA.',
      });
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleRowType = (id: string) => {
    setPreviewTransactions((prev) =>
      prev.map((tx) => (tx.id === id ? { ...tx, type: tx.type === 'DEBIT' ? 'CREDIT' : 'DEBIT' } : tx))
    );
  };

  const selectedList = previewTransactions.filter((t) => selectedIds[t.id]);
  const selectedDebits = selectedList.filter((t) => t.type === 'DEBIT').reduce((s, t) => s + t.amount, 0);
  const selectedCredits = selectedList.filter((t) => t.type === 'CREDIT').reduce((s, t) => s + t.amount, 0);

  const handleConfirmImport = () => {
    if (selectedList.length === 0) return;

    const newStatement: LoadedStatement = {
      id: `stmt-${Date.now()}`,
      source: selectedFile?.name.toLowerCase().includes('nu') ? 'NU' : 'OTHER',
      period: state.currentMonthLabel || 'Mes Actual',
      fileName: selectedFile?.name || 'extracto',
      transactions: selectedList,
      totalDebits: selectedDebits,
      totalCredits: selectedCredits,
      loadedAt: new Date().toISOString(),
    };

    addLoadedStatement(newStatement);

    const debitRows = selectedList.filter((t) => t.type === 'DEBIT');
    if (destination === 'CARD_PURCHASES') {
      const destCardId = targetCardId || cards[0]?.id;
      if (destCardId) {
        debitRows.forEach((tx) => {
          addCardPurchase(destCardId, {
            merchant: tx.description,
            monthlyAmount: tx.amount,
            totalInstallments: 1,
            currentInstallment: 1,
            interestRateMv: 0,
            remainingBalance: tx.amount,
          });
        });
      }
    } else if (destination === 'POCKET_EXPENSES') {
      debitRows.forEach((tx) => {
        addPocketExpense(tx.description, tx.amount, 'EXTRACTO');
      });
    }

    setStatusMessage({
      type: 'success',
      text: `✓ ${selectedList.length} movimientos confirmados y guardados.`,
    });
    setPreviewTransactions([]);
    setRawCsvText(null);
    setRawPdfLines([]);
    setSelectedFile(null);
  };

  const passwordInputId = useId();

  return (
    <section className="py-6 sm:py-8 bg-[var(--surface-base)]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-6">
        {/* Cabecera */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
              Extractos y movimientos
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border border-[var(--accent-teal)]/40 font-medium">
              100% privado en tu dispositivo
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
            Importar extracto bancario (PDF o CSV)
          </h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-2xl mt-1 leading-relaxed">
            Revisa la vista previa, ajusta las columnas si tu banco usa un orden distinto y elige dónde guardar los movimientos antes de confirmar.
          </p>
        </div>

        {/* Zona de Carga y Contraseña */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="lg:col-span-7 bg-[var(--surface-raised)] border-2 border-dashed border-[var(--border-primary)] hover:border-[var(--accent-blue)] rounded-[22px] p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all group shadow-sm"
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.csv,.txt,text/csv,application/pdf"
              className="hidden"
            />
            <div className="w-12 h-12 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-center mb-3">
              <UploadCloud className="w-5 h-5 text-[var(--accent-blue)]" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {selectedFile ? selectedFile.name : 'Toca para elegir tu extracto PDF o CSV'}
            </h3>
            <p className="text-[11px] text-[var(--text-secondary)] mt-1 max-w-sm">
              Soporta CSV (coma, punto y coma `;` o tabulador) y PDF protegido con contraseña de cualquier banco.
            </p>
            {isProcessing && (
              <div className="mt-3 flex items-center gap-2 text-xs font-mono text-[var(--accent-blue)]">
                <span className="w-3 h-3 border-2 border-[var(--accent-blue)] border-t-transparent rounded-full animate-spin" />
                <span>Analizando movimientos localmente...</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[22px] p-5 flex flex-col justify-between space-y-3 shadow-sm">
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-[var(--border-primary)]">
                <Shield className="w-4 h-4 text-[var(--accent-teal)]" />
                <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--text-primary)] font-semibold">
                  Clave de PDF (si aplica)
                </h4>
              </div>
              <div>
                <label htmlFor={passwordInputId} className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  Cédula o contraseña del extracto
                </label>
                <div className="relative">
                  <input
                    id={passwordInputId}
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    placeholder="Opcional si tu PDF tiene clave"
                    className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono text-base sm:text-xs"
                  />
                  <Lock className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-3.5" />
                </div>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-tertiary)]">
              Ingrésala antes de seleccionar el PDF. Nada sale de tu dispositivo.
            </p>
          </div>
        </div>

        {/* Mapeo Manual de Columnas para CSV */}
        {rawCsvText && mapping && csvHeaders.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <SlidersHorizontal className="w-4 h-4 text-[var(--accent-blue)]" />
                <span>Verificar o corregir columnas detectadas</span>
              </div>
              <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={mapping.hasHeader}
                  onChange={(e) => handleRemapCsv({ hasHeader: e.target.checked })}
                />
                <span>Primera fila es encabezado</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div>
                <span className="text-[10px] text-[var(--text-secondary)] block mb-1">Columna Fecha</span>
                <select
                  value={mapping.dateCol}
                  onChange={(e) => handleRemapCsv({ dateCol: parseInt(e.target.value, 10) })}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  {csvHeaders.map((h, i) => (
                    <option key={i} value={i}>{h}</option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-[var(--text-secondary)] block mb-1">Columna Comercio / Detalle</span>
                <select
                  value={mapping.descCol}
                  onChange={(e) => handleRemapCsv({ descCol: parseInt(e.target.value, 10) })}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  {csvHeaders.map((h, i) => (
                    <option key={i} value={i}>{h}</option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-[var(--text-secondary)] block mb-1">Columna Monto / Débito</span>
                <select
                  value={mapping.amountCol}
                  onChange={(e) => handleRemapCsv({ amountCol: parseInt(e.target.value, 10) })}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  {csvHeaders.map((h, i) => (
                    <option key={i} value={i}>{h}</option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-[var(--text-secondary)] block mb-1">Columna Abono (Opcional)</span>
                <select
                  value={mapping.creditCol}
                  onChange={(e) => handleRemapCsv({ creditCol: parseInt(e.target.value, 10) })}
                  className="w-full min-h-[38px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  <option value={-1}>Ninguna</option>
                  {csvHeaders.map((h, i) => (
                    <option key={i} value={i}>{h}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Mensajes */}
        {statusMessage && (
          <div
            className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
              statusMessage.type === 'success'
                ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)]/30 text-[var(--accent-teal)]'
                : 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)]/30 text-[var(--accent-rose)]'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Líneas crudas si PDF no coincidió */}
        {previewTransactions.length === 0 && rawPdfLines.length > 0 && (
          <details className="rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] p-4 text-xs">
            <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
              Ver texto extraído del PDF ({rawPdfLines.length} líneas)
            </summary>
            <pre className="mt-2 max-h-48 overflow-auto text-[11px] font-mono text-[var(--text-secondary)] whitespace-pre-wrap">
              {rawPdfLines.join('\n')}
            </pre>
          </details>
        )}

        {/* Vista Previa Confirmable */}
        {previewTransactions.length > 0 && (
          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[22px] p-5 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border-primary)]">
              <div>
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Vista previa ({selectedList.length} de {previewTransactions.length} seleccionados)
                </h4>
                <p className="text-xs text-[var(--text-secondary)] font-mono">
                  Débitos: {formatCop(selectedDebits)} · Abonos/Créditos: {formatCop(selectedCredits)}
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {previewTransactions.map((tx) => {
                const checked = Boolean(selectedIds[tx.id]);
                return (
                  <div
                    key={tx.id}
                    className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                      checked
                        ? 'bg-[var(--surface-sunken)] border-[var(--border-primary)]'
                        : 'bg-[var(--surface-base)] border-transparent opacity-50'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRow(tx.id)}
                      />
                      {tx.type === 'CREDIT' ? (
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-teal)] shrink-0" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5 text-[var(--accent-rose)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--text-primary)] truncate block">{tx.description}</span>
                        <span className="text-[10px] font-mono text-[var(--text-tertiary)]">{tx.date}</span>
                      </div>
                    </label>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleRowType(tx.id)}
                        className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-[var(--border-primary)] bg-[var(--surface-raised)]"
                      >
                        {tx.type === 'CREDIT' ? 'Abono' : 'Gasto'}
                      </button>
                      <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                        {formatCop(tx.amount)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Destino de la importación */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-primary)]">
              <div>
                <span className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                  ¿Dónde registrar los gastos seleccionados?
                </span>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value as ImportDestination)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                >
                  <option value="HISTORY_ONLY">Solo guardar historial del extracto</option>
                  {cards.length > 0 && (
                    <option value="CARD_PURCHASES">Agregar como compras en Tarjeta de Crédito</option>
                  )}
                  <option value="POCKET_EXPENSES">Agregar como Gastos de este mes (Bolsillo)</option>
                </select>
              </div>

              {destination === 'CARD_PURCHASES' && cards.length > 0 && (
                <div>
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] block mb-1">
                    Tarjeta destino
                  </span>
                  <select
                    value={targetCardId || cards[0]?.id}
                    onChange={(e) => setTargetCardId(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                  >
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.alias} ({c.bankName} •••• {c.last4})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={selectedList.length === 0}
                className="min-h-[44px] px-6 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all disabled:opacity-40"
              >
                Confirmar e Importar ({selectedList.length})
              </button>
            </div>
          </div>
        )}

        {/* Historial de Extractos */}
        {(state.loadedStatements || []).length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
              Extractos cargados ({state.loadedStatements.length})
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {state.loadedStatements.map((stmt) => (
                <div
                  key={stmt.id}
                  className="p-3.5 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] flex items-center justify-between gap-2 text-xs shadow-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-[var(--accent-blue)] shrink-0" />
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text-primary)] block truncate">{stmt.fileName}</span>
                      <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                        {stmt.transactions.length} mov. · Gastos: {formatCop(stmt.totalDebits)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Eliminar extracto"
                    onClick={() => deleteLoadedStatement(stmt.id)}
                    className="p-1.5 rounded-full text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
