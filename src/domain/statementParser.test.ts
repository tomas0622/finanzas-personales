import { describe, it, expect } from 'vitest';
import {
  parseMonetaryAmount,
  parseDelimitedStatement,
  parsePdfLinesToTransactions,
} from './statementParser';

describe('Parser robusto de extractos (CSV / PDF)', () => {
  it('Interpreta formatos monetarios colombianos e internacionales correctamente', () => {
    expect(parseMonetaryAmount('$ 1.250.000').amount).toBe(1250000);
    expect(parseMonetaryAmount('1.250.000,00').amount).toBe(1250000);
    expect(parseMonetaryAmount('-$45.500').isNegativeOrDebitSign).toBe(true);
    expect(parseMonetaryAmount('(89.000)').isNegativeOrDebitSign).toBe(true);
  });

  it('Detecta delimitador punto y coma (;) y columnas de extracto bancario', () => {
    const csv = [
      'Fecha;Descripción;Valor',
      '2026-12-10;RAPPI*RESTAURANTE;$ 48.500',
      '2026-12-11;ABONO PAGO NOMINA;2500000',
    ].join('\n');

    const res = parseDelimitedStatement(csv);
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].description).toBe('RAPPI*RESTAURANTE');
    expect(res.transactions[0].amount).toBe(48500);
    expect(res.transactions[0].type).toBe('DEBIT');
    expect(res.transactions[1].type).toBe('CREDIT');
    expect(res.totalDebits).toBe(48500);
    expect(res.totalCredits).toBe(2500000);
  });

  it('Permite sobrescribir manualmente el mapeo de columnas cuando difiere del estándar', () => {
    const weirdCsv = [
      'Ref;Comercio;FechaMov;Importe',
      '001;PARMESSANO;15/12/2026;120000',
    ].join('\n');

    const res = parseDelimitedStatement(weirdCsv, {
      hasHeader: true,
      dateCol: 2,
      descCol: 1,
      amountCol: 3,
      creditCol: -1,
      typeCol: -1,
    });
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0].date).toBe('15/12/2026');
    expect(res.transactions[0].description).toBe('PARMESSANO');
    expect(res.transactions[0].amount).toBe(120000);
  });

  it('Extrae líneas reales de PDF sin inventar transacciones falsas si no hay coincidencias', () => {
    const lines = [
      'Extracto Tarjeta Crédito',
      '14 Dic 2026 NOVAVENTA $ 18.500',
      '15/12/2026 PAGO PSE RECIBIDO 500.000',
    ];
    const parsed = parsePdfLinesToTransactions(lines);
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.totalDebits).toBe(18500);
    expect(parsed.totalCredits).toBe(500000);

    const empty = parsePdfLinesToTransactions(['Texto sin movimientos']);
    expect(empty.transactions).toHaveLength(0);
  });
});
