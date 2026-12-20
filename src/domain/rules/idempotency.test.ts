import { describe, it, expect } from 'vitest';
import {
  generateDeduplicationHash,
  normalizeMerchant,
  findMatchingTransaction,
  CandidateTransaction,
} from './idempotency';

describe('Algoritmo de Idempotencia y Resolución Temporal', () => {
  it('Normaliza nombres de comercios eliminando ruido bancario', () => {
    expect(normalizeMerchant('ÉXITO MEDELLIN S.A.S.')).toBe('exito');
    expect(normalizeMerchant('Starbucks Colombia POS')).toBe('starbucks');
    expect(normalizeMerchant('D1 S.A.')).toBe('d1');
  });

  it('Distingue dos compras iguales (mismo monto y comercio) pero a diferentes horas del día', () => {
    const morningExpense = {
      accountId: 'acc-nu-debito',
      amount: 15000,
      merchant: 'Panaderia La 70',
      transactionTime: '2026-11-17T08:15:00.000Z',
    };

    const afternoonExpense = {
      accountId: 'acc-nu-debito',
      amount: 15000,
      merchant: 'Panaderia La 70',
      transactionTime: '2026-11-17T15:30:00.000Z',
    };

    const hashMorning = generateDeduplicationHash(morningExpense);
    const hashAfternoon = generateDeduplicationHash(afternoonExpense);

    // Deben ser estrictamente diferentes para permitir registrar ambos gastos legítimos
    expect(hashMorning).not.toBe(hashAfternoon);
  });

  it('Empareja un pago de Apple Pay con la línea correspondiente en el extracto dentro de una ventana temporal', () => {
    const applePayTransaction: CandidateTransaction = {
      id: 'tx-1',
      accountId: 'acc-nu-debito',
      amount: 45000,
      merchant: 'Restaurante Mondongos',
      transactionTime: '2026-11-17T13:05:00.000Z',
      isReconciled: false,
    };

    // El extracto bancario registra la transacción a las 13:08 (3 minutos de diferencia)
    const extractLine = {
      accountId: 'acc-nu-debito',
      amount: 45000,
      merchant: 'Restaurante Mondongos SAS',
      transactionTime: '2026-11-17T13:08:00.000Z',
    };

    const match = findMatchingTransaction(extractLine, [applePayTransaction]);
    expect(match).not.toBeNull();
    expect(match?.id).toBe('tx-1');
  });

  it('No empareja transacciones con más de 20 minutos de desfase temporal', () => {
    const morningCoffee: CandidateTransaction = {
      id: 'tx-coffee-1',
      accountId: 'acc-nu-debito',
      amount: 6000,
      merchant: 'Cafe Pergamino',
      transactionTime: '2026-11-17T09:00:00.000Z',
      isReconciled: false,
    };

    const eveningCoffee = {
      accountId: 'acc-nu-debito',
      amount: 6000,
      merchant: 'Cafe Pergamino',
      transactionTime: '2026-11-17T16:00:00.000Z',
    };

    const match = findMatchingTransaction(eveningCoffee, [morningCoffee]);
    expect(match).toBeNull();
  });

  it('Prioriza el código de autorización oficial para deduplicación exacta', () => {
    const tx1 = {
      accountId: 'acc-bancolombia',
      amount: 120000,
      merchant: 'Zara',
      transactionTime: '2026-11-17T18:00:00.000Z',
      referenceCode: 'AUT-98231',
    };

    const tx2 = {
      accountId: 'acc-bancolombia',
      amount: 120000,
      merchant: 'Zara Medellin',
      transactionTime: '2026-11-17T18:45:00.000Z',
      referenceCode: 'aut-98231', // Misma ref pero minúsculas y 45 mins después
    };

    const hash1 = generateDeduplicationHash(tx1);
    const hash2 = generateDeduplicationHash(tx2);
    expect(hash1).toBe(hash2);
  });
});
