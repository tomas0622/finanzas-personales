import { StatementTransaction } from '@/types/finance';

export interface ColumnMapping {
  hasHeader: boolean;
  dateCol: number;
  descCol: number;
  amountCol: number;
  creditCol: number; // -1 si no hay columna separada de crédito/abono
  typeCol: number; // -1 si no hay columna explícita de tipo
}

export interface ParsedStatementResult {
  headers: string[];
  rawRows: string[][];
  mapping: ColumnMapping;
  transactions: StatementTransaction[];
  totalDebits: number;
  totalCredits: number;
  warnings: string[];
}

export function parseMonetaryAmount(raw: string): { amount: number; isNegativeOrDebitSign: boolean; isCreditHint: boolean } {
  const trimmed = (raw || '').trim();
  if (!trimmed) return { amount: 0, isNegativeOrDebitSign: false, isCreditHint: false };

  const isParens = /^\(.*\)$/.test(trimmed);
  const hasTrailingMinus = /-\s*$/.test(trimmed);
  const hasLeadingMinus = /^\s*-/.test(trimmed) || trimmed.includes('-$');
  const isCreditHint = /\bCR\b/i.test(trimmed);
  const isNegativeOrDebitSign = isParens || hasTrailingMinus || hasLeadingMinus;

  // Dejar solo dígitos, puntos y comas
  let numeric = trimmed.replace(/[^0-9.,]/g, '');
  if (!numeric) return { amount: 0, isNegativeOrDebitSign, isCreditHint };

  const lastDot = numeric.lastIndexOf('.');
  const lastComma = numeric.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    // Ambos presentes: el último suele ser separador decimal
    if (lastComma > lastDot) {
      numeric = numeric.replace(/\./g, '').replace(',', '.');
    } else {
      numeric = numeric.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const afterComma = numeric.slice(lastComma + 1);
    // Si tiene 1 o 2 dígitos después de la coma, es decimal; si tiene 3, es miles
    if (afterComma.length <= 2) {
      numeric = numeric.replace(',', '.');
    } else {
      numeric = numeric.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const afterDot = numeric.slice(lastDot + 1);
    // En COP 1.250.000 tiene 3 dígitos después del punto (miles)
    if (afterDot.length === 3) {
      numeric = numeric.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(numeric);
  return {
    amount: Number.isFinite(parsed) ? Math.abs(Math.round(parsed)) : 0,
    isNegativeOrDebitSign,
    isCreditHint,
  };
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 5).join('\n');
  const counts = [
    { delim: ';', count: (sample.match(/;/g) || []).length },
    { delim: ',', count: (sample.match(/,/g) || []).length },
    { delim: '\t', count: (sample.match(/\t/g) || []).length },
  ].sort((a, b) => b.count - a.count);
  return counts[0].count > 0 ? counts[0].delim : ',';
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function looksLikeDate(val: string): boolean {
  return /(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+[A-Za-zÁÉÍÓÚáéíóú]{3,})/.test(
    val.trim()
  );
}

function inferColumnMapping(rows: string[][]): ColumnMapping {
  if (rows.length === 0) {
    return { hasHeader: false, dateCol: 0, descCol: 1, amountCol: 2, creditCol: -1, typeCol: -1 };
  }

  const firstRow = rows[0].map((c) => c.toLowerCase());
  const headerKeywords = [
    'fecha',
    'date',
    'descrip',
    'comercio',
    'detalle',
    'concepto',
    'establecimiento',
    'valor',
    'monto',
    'amount',
    'debito',
    'débito',
    'credito',
    'crédito',
    'importe',
    'cargo',
    'abono',
    'tipo',
  ];

  const hasHeader = firstRow.some((cell) => headerKeywords.some((kw) => cell.includes(kw)));

  let dateCol = -1;
  let descCol = -1;
  let amountCol = -1;
  let creditCol = -1;
  let typeCol = -1;

  if (hasHeader) {
    firstRow.forEach((col, idx) => {
      if (dateCol === -1 && /(fecha|date|f\.?\s*trans)/i.test(col)) dateCol = idx;
      if (descCol === -1 && /(descrip|comercio|detalle|concepto|establec|referencia|merchant)/i.test(col))
        descCol = idx;
      if (/(cr[eé]dito|abono|ingreso)/i.test(col)) {
        if (creditCol === -1) creditCol = idx;
      } else if (/(valor|monto|amount|d[eé]bito|cargo|importe|total)/i.test(col)) {
        if (amountCol === -1) amountCol = idx;
      }
      if (typeCol === -1 && /(tipo|naturaleza|movimiento)/i.test(col)) typeCol = idx;
    });
  }

  // Fallback por forma de datos si alguna columna no se detectó por encabezado
  const dataSample = rows.slice(hasHeader ? 1 : 0, hasHeader ? 6 : 5);
  const numCols = Math.max(...rows.map((r) => r.length), 1);

  if (dateCol === -1) {
    for (let c = 0; c < numCols; c++) {
      if (dataSample.some((r) => looksLikeDate(r[c] || ''))) {
        dateCol = c;
        break;
      }
    }
  }

  if (amountCol === -1) {
    for (let c = numCols - 1; c >= 0; c--) {
      if (c === dateCol || c === creditCol) continue;
      if (dataSample.some((r) => parseMonetaryAmount(r[c] || '').amount > 0)) {
        amountCol = c;
        break;
      }
    }
  }

  if (descCol === -1) {
    let bestScore = -1;
    for (let c = 0; c < numCols; c++) {
      if (c === dateCol || c === amountCol || c === creditCol || c === typeCol) continue;
      const avgLen =
        dataSample.reduce((sum, r) => sum + (r[c] || '').replace(/[0-9.,$-]/g, '').trim().length, 0) /
        Math.max(1, dataSample.length);
      if (avgLen > bestScore) {
        bestScore = avgLen;
        descCol = c;
      }
    }
  }

  return {
    hasHeader,
    dateCol: dateCol >= 0 ? dateCol : 0,
    descCol: descCol >= 0 ? descCol : Math.min(1, numCols - 1),
    amountCol: amountCol >= 0 ? amountCol : Math.min(2, numCols - 1),
    creditCol,
    typeCol,
  };
}

function classifyTransactionType(
  desc: string,
  typeCell: string,
  isNegativeSign: boolean,
  isCreditHint: boolean,
  isFromCreditColumn: boolean
): 'DEBIT' | 'CREDIT' {
  const lowerDesc = desc.toLowerCase();
  const lowerType = typeCell.toLowerCase();

  if (isFromCreditColumn || isCreditHint) return 'CREDIT';
  if (/(cr[eé]dito|abono|ingreso|pago recibido|devoluci[oó]n|reembolso)/i.test(lowerType)) return 'CREDIT';
  if (/(d[eé]bito|cargo|compra|consumo|egreso)/i.test(lowerType)) return 'DEBIT';
  if (isNegativeSign) return 'DEBIT';
  if (/(abono|pago\s+(?:[a-z]+\s+)?recibido|pago\s+tarjeta|n[oó]mina|transferencia\s+recibida|reembolso|devoluci[oó]n|consignaci[oó]n)/i.test(lowerDesc)) {
    return 'CREDIT';
  }
  return 'DEBIT';
}

export function parseDelimitedStatement(
  rawText: string,
  overrideMapping?: Partial<ColumnMapping>
): ParsedStatementResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      headers: [],
      rawRows: [],
      mapping: { hasHeader: false, dateCol: 0, descCol: 1, amountCol: 2, creditCol: -1, typeCol: -1 },
      transactions: [],
      totalDebits: 0,
      totalCredits: 0,
      warnings: ['El archivo está vacío.'],
    };
  }

  const delimiter = detectDelimiter(lines);
  const rawRows = lines.map((l) => splitCsvLine(l, delimiter));
  const inferred = inferColumnMapping(rawRows);
  const mapping: ColumnMapping = { ...inferred, ...(overrideMapping || {}) };

  const numCols = Math.max(...rawRows.map((r) => r.length), 1);
  const headers = mapping.hasHeader
    ? rawRows[0].map((h, idx) => h || `Columna ${idx + 1}`)
    : Array.from({ length: numCols }, (_, idx) => `Columna ${idx + 1}`);

  const dataRows = mapping.hasHeader ? rawRows.slice(1) : rawRows;
  const transactions: StatementTransaction[] = [];
  let totalDebits = 0;
  let totalCredits = 0;

  dataRows.forEach((row, idx) => {
    const date = (row[mapping.dateCol] || '').trim() || new Date().toISOString().split('T')[0];
    const desc = (row[mapping.descCol] || '').trim() || 'Movimiento sin descripción';
    const typeCell = mapping.typeCol >= 0 ? row[mapping.typeCol] || '' : '';

    const primaryParsed = parseMonetaryAmount(row[mapping.amountCol] || '');
    const creditParsed = mapping.creditCol >= 0 ? parseMonetaryAmount(row[mapping.creditCol] || '') : null;

    let amount = primaryParsed.amount;
    let isFromCreditCol = false;

    if (amount <= 0 && creditParsed && creditParsed.amount > 0) {
      amount = creditParsed.amount;
      isFromCreditCol = true;
    }

    if (amount <= 0) return;

    const txType = classifyTransactionType(
      desc,
      typeCell,
      primaryParsed.isNegativeOrDebitSign,
      primaryParsed.isCreditHint,
      isFromCreditCol
    );

    if (txType === 'DEBIT') totalDebits += amount;
    else totalCredits += amount;

    transactions.push({
      id: `tx-csv-${idx}-${Date.now()}`,
      date,
      description: desc,
      amount,
      type: txType,
    });
  });

  const warnings: string[] = [];
  if (transactions.length === 0) {
    warnings.push(
      'No se pudieron extraer montos con las columnas seleccionadas. Ajusta el mapeo de columnas arriba.'
    );
  }

  return {
    headers,
    rawRows,
    mapping,
    transactions,
    totalDebits,
    totalCredits,
    warnings,
  };
}

export function parsePdfLinesToTransactions(lines: string[]): {
  transactions: StatementTransaction[];
  totalDebits: number;
  totalCredits: number;
} {
  const transactions: StatementTransaction[] = [];
  let totalDebits = 0;
  let totalCredits = 0;

  // Múltiples patrones en orden de prioridad para bancos colombianos (Nu, Bancolombia, Davivienda, Bogotá, Rappi)
  const datePattern =
    '^(\\d{4}[-/]\\d{2}[-/]\\d{2}|\\d{1,2}[-/]\\d{1,2}[-/]\\d{2,4}|\\d{1,2}\\s+(?:Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic|Jan|Apr|Aug|Dec)[a-z]*\\.?\\s*(?:\\d{2,4})?)';
  const amountEndPattern = '([-+]?\\(?\\$?\\s*[\\d.,]+\\)?(?:\\s*(?:CR|DB|-))?)$';

  const regexPrimary = new RegExp(`${datePattern}\\s+(.+?)\\s+${amountEndPattern}`, 'i');
  const regexFallback = /(\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+[A-Za-z]{3,})\s+([A-Za-z0-9*#./\s-]{3,}?)\s+(\$?\s*-?[\d.,]{4,})/;

  lines.forEach((rawLine, idx) => {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (line.length < 8) return;

    const match = line.match(regexPrimary) || line.match(regexFallback);
    if (!match) return;

    const dateStr = match[1].trim();
    const desc = match[2].trim();
    const parsedAmt = parseMonetaryAmount(match[3]);

    // Ignorar años sueltos o números pequeños que no son montos COP reales
    if (parsedAmt.amount < 100) return;
    if (/^(saldo anterior|total|pago mínimo|cupo|fecha|página)/i.test(desc)) return;

    const type = classifyTransactionType(
      desc,
      '',
      parsedAmt.isNegativeOrDebitSign,
      parsedAmt.isCreditHint,
      false
    );

    if (type === 'DEBIT') totalDebits += parsedAmt.amount;
    else totalCredits += parsedAmt.amount;

    transactions.push({
      id: `tx-pdf-${idx}-${Date.now()}`,
      date: dateStr,
      description: desc,
      amount: parsedAmt.amount,
      type,
    });
  });

  return { transactions, totalDebits, totalCredits };
}
