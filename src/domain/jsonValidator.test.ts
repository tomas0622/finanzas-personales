import { describe, it, expect } from 'vitest';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { validateFinancialJson } from './jsonValidator';

describe('Validador de JSON financiero', () => {
  it('Valida correctamente la plantilla inicial', () => {
    const result = validateFinancialJson(JSON.stringify(INITIAL_FINANCIAL_STATE));
    expect(result.isValid).toBe(true);
    expect(result.summary?.appTitle).toBe('MI FINANZA');
    expect(result.summary?.salary).toBe(3500000);
    expect(result.summary?.fixedCount).toBe(INITIAL_FINANCIAL_STATE.fixedExpenses.length);
  });

  it('Acepta JSON envuelto en bloques de código Markdown generados por una AI', () => {
    const wrapped = '```json\n' + JSON.stringify(INITIAL_FINANCIAL_STATE) + '\n```';
    const result = validateFinancialJson(wrapped);
    expect(result.isValid).toBe(true);
  });

  it('Detecta errores de sintaxis JSON con mensaje claro', () => {
    const broken = '{ "incomes": { "salary": 3000000, }';
    const result = validateFinancialJson(broken);
    expect(result.isValid).toBe(false);
    expect(result.error).toContain('Error de sintaxis JSON');
  });

  it('Detecta campos obligatorios faltantes o inválidos', () => {
    const missingSalary = JSON.stringify({ incomes: {}, fixedExpenses: [] });
    const res1 = validateFinancialJson(missingSalary);
    expect(res1.isValid).toBe(false);
    expect(res1.error).toContain('incomes.salary');

    const badExpense = JSON.stringify({
      incomes: { salary: 2000000 },
      fixedExpenses: [{ name: 'Arriendo', amount: '800000' }],
    });
    const res2 = validateFinancialJson(badExpense);
    expect(res2.isValid).toBe(false);
    expect(res2.error).toContain('Arriendo');
  });
});
