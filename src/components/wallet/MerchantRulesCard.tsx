'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { Zap, Plus, Trash2 } from 'lucide-react';

export function MerchantRulesCard() {
  const { state, addMerchantRule, deleteMerchantRule } = useFinance();
  const rules = state.merchantRules || [];
  const fixedList = state.fixedExpenses || [];

  const [keyword, setKeyword] = useState('');
  const [selectedFixedId, setSelectedFixedId] = useState<string>(fixedList[0]?.id || '');

  const activeFixedId = fixedList.some((f) => f.id === selectedFixedId)
    ? selectedFixedId
    : (fixedList[0]?.id || '');
  const activeFixed = fixedList.find((f) => f.id === activeFixedId);
  const filteredRules = rules.filter((r) => r.fixedExpenseId === activeFixedId);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim() || !activeFixedId) return;
    addMerchantRule({
      keyword: keyword.trim().toLowerCase(),
      targetType: 'FIXED',
      fixedExpenseId: activeFixedId,
    });
    setKeyword('');
  };

  return (
    <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pb-8">
      <div
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-7 border border-[var(--border-primary)] space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] flex items-center justify-center shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-semibold text-[var(--text-primary)] tracking-tight">
              Reglas automáticas de Apple Pay y Siri
            </h4>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
              Si pagas en un comercio que ya hace parte de tus Gastos Fijos (ej. <code>texaco</code>, <code>zeuss</code>, <code>eds</code>), márcalo aquí para que no se descuente de tu bolsillo libre y marque el gasto fijo como pagado automáticamente.
            </p>
          </div>
        </div>

        {fixedList.length === 0 ? (
          <p className="text-xs text-[var(--text-tertiary)] p-3 rounded-xl bg-[var(--surface-sunken)]">
            Agrega primero al menos un Gasto Fijo arriba para poder asociarle palabras clave de comercio.
          </p>
        ) : (
          <form onSubmit={handleAddRule} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Palabra clave (ej. texaco)"
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs text-[var(--text-primary)]"
            />
            <select
              value={activeFixedId}
              onChange={(e) => setSelectedFixedId(e.target.value)}
              className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
            >
              {fixedList.map((f) => {
                const count = rules.filter((r) => r.fixedExpenseId === f.id).length;
                return (
                  <option key={f.id} value={f.id}>
                    {f.name}{count > 0 ? ` (${count})` : ''}
                  </option>
                );
              })}
            </select>
            <button
              type="submit"
              disabled={!keyword.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear regla</span>
            </button>
          </form>
        )}

        {fixedList.length > 0 && (
          filteredRules.length > 0 ? (
            <div className="space-y-2 pt-1">
              <p className="text-[11px] font-medium text-[var(--text-tertiary)]">
                Reglas activas para <span className="text-[var(--text-primary)]">{activeFixed?.name}</span>:
              </p>
              <div className="flex flex-wrap gap-2">
                {filteredRules.map((r) => (
                  <div
                    key={r.id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
                  >
                    <span className="font-mono font-semibold text-[var(--accent-blue)]">&quot;{r.keyword}&quot;</span>
                    <button
                      type="button"
                      aria-label={`Eliminar regla ${r.keyword}`}
                      onClick={() => deleteMerchantRule(r.id)}
                      className="text-[var(--text-tertiary)] hover:text-[var(--accent-rose)] ml-0.5"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-[var(--text-tertiary)] pt-1">
              Sin reglas configuradas para <span className="font-medium text-[var(--text-secondary)]">{activeFixed?.name}</span>.
            </p>
          )
        )}
      </div>
    </div>
  );
}
