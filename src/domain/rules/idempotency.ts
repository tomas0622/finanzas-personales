import { createHash } from 'crypto';

export interface DeduplicationParams {
  accountId: string;
  amount: number;
  merchant: string;
  transactionTime: string; // ISO string
  referenceCode?: string | null;
  ordinalIndex?: number; // Para distinguir transacciones idénticas en la misma fecha sin hora exacta
}

export interface CandidateTransaction {
  id: string;
  accountId: string;
  amount: number;
  merchant: string;
  transactionTime: string;
  referenceCode?: string | null;
  isReconciled: boolean;
}

/**
 * Normaliza el nombre del comercio eliminando ruido bancario común,
 * tildes, signos de puntuación y sufijos empresariales.
 */
export function normalizeMerchant(merchant: string): string {
  if (!merchant) return '';
  return merchant
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Eliminar acentos
    .replace(/\b(s\.a\.s\.?|sas|s\.a\.?|sa|ltda|ltd|colombia|medellin|bogota|pos|compra|pago)\b/gi, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Agrupa una marca de tiempo en una ventana de tolerancia de 15 minutos.
 * Esto absorbe pequeñas discrepancias de reloj entre el teléfono (Apple Pay) y el servidor del banco.
 */
export function get15MinuteSlot(isoString: string): number {
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return 0;
  return Math.floor(date.getTime() / (15 * 60 * 1000));
}

/**
 * Genera un hash determinista SHA-256 para evitar duplicación.
 * Permite que compras idénticas a diferentes horas del día se mantengan independientes.
 */
export function generateDeduplicationHash(params: DeduplicationParams): string {
  const { accountId, amount, merchant, transactionTime, referenceCode, ordinalIndex = 0 } = params;
  const normalizedMerchant = normalizeMerchant(merchant);
  const normalizedAmount = Math.abs(amount).toFixed(2);

  // 1. Si existe un código de autorización bancaria oficial, es la clave definitiva
  if (referenceCode && referenceCode.trim().length > 3) {
    const raw = `${accountId}:REF:${referenceCode.trim().toUpperCase()}`;
    return createHash('sha256').update(raw).digest('hex');
  }

  // 2. Si cuenta con hora y minuto específicos, utiliza la ventana temporal de 15 min
  const date = new Date(transactionTime);
  const hasSpecificTime = !isNaN(date.getTime()) && (date.getUTCHours() !== 0 || date.getUTCMinutes() !== 0);

  if (hasSpecificTime) {
    const slot = get15MinuteSlot(transactionTime);
    const raw = `${accountId}:AMOUNT:${normalizedAmount}:MERCHANT:${normalizedMerchant}:SLOT:${slot}`;
    return createHash('sha256').update(raw).digest('hex');
  }

  // 3. Si solo tiene fecha calendario (típico de extractos antiguos), usa la fecha y el índice ordinal
  const dateOnly = transactionTime.split('T')[0] || transactionTime.slice(0, 10);
  const raw = `${accountId}:AMOUNT:${normalizedAmount}:MERCHANT:${normalizedMerchant}:DATE:${dateOnly}:ORD:${ordinalIndex}`;
  return createHash('sha256').update(raw).digest('hex');
}

/**
 * Evalúa si una transacción candidata de extracto coincide con una transacción
 * existente registrada previamente (por ejemplo, desde Apple Pay).
 */
export function findMatchingTransaction(
  candidate: DeduplicationParams,
  existingList: CandidateTransaction[],
  timeToleranceMs: number = 20 * 60 * 1000 // 20 minutos de tolerancia
): CandidateTransaction | null {
  const candidateMerchantNorm = normalizeMerchant(candidate.merchant);
  const candidateDate = new Date(candidate.transactionTime).getTime();
  const candidateAmount = Math.abs(candidate.amount);

  for (const existing of existingList) {
    // Si ambas tienen código de referencia y coinciden
    if (
      candidate.referenceCode &&
      existing.referenceCode &&
      candidate.referenceCode.trim().toUpperCase() === existing.referenceCode.trim().toUpperCase()
    ) {
      return existing;
    }

    // Coincidencia de cuenta y monto (margen de 1 centavo)
    const isSameAccount = candidate.accountId === existing.accountId;
    const isSameAmount = Math.abs(candidateAmount - Math.abs(existing.amount)) < 0.05;

    if (!isSameAccount || !isSameAmount) continue;

    // Comparación de comercio (similitud directa o contención)
    const existingMerchantNorm = normalizeMerchant(existing.merchant);
    const merchantsMatch =
      candidateMerchantNorm === existingMerchantNorm ||
      (candidateMerchantNorm.length > 3 && existingMerchantNorm.includes(candidateMerchantNorm)) ||
      (existingMerchantNorm.length > 3 && candidateMerchantNorm.includes(existingMerchantNorm));

    if (!merchantsMatch) continue;

    // Validación de ventana temporal
    const existingDate = new Date(existing.transactionTime).getTime();
    if (!isNaN(candidateDate) && !isNaN(existingDate)) {
      const diffMs = Math.abs(candidateDate - existingDate);
      if (diffMs <= timeToleranceMs) {
        return existing;
      }
    }
  }

  return null;
}
