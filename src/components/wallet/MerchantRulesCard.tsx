'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { DEFAULT_IGNORED_KEYWORDS } from '@/domain/merchantRules';
import { formatCop } from '@/domain/financialEngine';
import { Zap, Plus, Trash2, ShieldAlert } from 'lucide-react';

export function MerchantRulesCard() {
  const { state, addMerchantRule, deleteMerchantRule, updateIgnoredKeywords } = useFinance();
  const rules = state.merchantRules || [];
  const fixedList = state.fixedExpenses || [];
  const ignoredList =
    state.ignoredKeywords && state.ignoredKeywords.length > 0
      ? state.ignoredKeywords
      : DEFAULT_IGNORED_KEYWORDS;

  const [keyword, setKeyword] = useState('');
  const [minAmount, setMinAmount] = useState('');
  const [maxAmount, setMaxAmount] = useState('');
  const [selectedFixedId, setSelectedFixedId] = useState<string>(fixedList[0]?.id || '');
  const [newIgnoreKw, setNewIgnoreKw] = useState('');

  const activeFixedId = fixedList.some((f) => f.id === selectedFixedId)
    ? selectedFixedId
    : (fixedList[0]?.id || '');
  const activeFixed = fixedList.find((f) => f.id === activeFixedId);
  const filteredRules = rules.filter((r) => r.fixedExpenseId === activeFixedId);

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword.trim() || !activeFixedId) return;
    const minVal = Math.round(parseFloat(minAmount) || 0);
    const maxVal = Math.round(parseFloat(maxAmount) || 0);
    addMerchantRule({
      keyword: keyword.trim().toLowerCase(),
      targetType: 'FIXED',
      fixedExpenseId: activeFixedId,
      minAmount: minVal > 0 ? minVal : undefined,
      maxAmount: maxVal > 0 ? maxVal : undefined,
    });
    setKeyword('');
    setMinAmount('');
    setMaxAmount('');
  };

  const handleAddIgnored = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newIgnoreKw.trim().toLowerCase();
    if (!cleaned || ignoredList.includes(cleaned)) return;
    updateIgnoredKeywords([...ignoredList, cleaned]);
    setNewIgnoreKw('');
  };

  return (
    <div className="bg-[var(--surface-sunken)] rounded-[22px] p-4 sm:p-5 border border-[var(--border-primary)] space-y-4">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] flex items-center justify-center shrink-0">
          <Zap className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
            Reglas automáticas de Apple Pay y Siri
          </h4>
          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
            Asocia comercios (y opcionalmente monto mínimo/máximo) a tus gastos fijos para no duplicar descuentos del bolsillo.
          </p>
        </div>
      </div>

      {fixedList.length === 0 ? (
        <p className="text-xs text-[var(--text-tertiary)] p-3 rounded-xl bg-[var(--surface-raised)]">
          Agrega primero un gasto fijo para asociarle palabras clave.
        </p>
      ) : (
        <form onSubmit={handleAddRule} className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Palabra clave (ej. texaco)"
              className="min-h-[40px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
            />
            <select
              value={activeFixedId}
              onChange={(e) => setSelectedFixedId(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)]"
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
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <input
              type="number"
              inputMode="numeric"
              value={minAmount}
              onChange={(e) => setMinAmount(e.target.value)}
              placeholder="Mínimo opc."
              className="min-h-[38px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs tabular-nums"
            />
            <input
              type="number"
              inputMode="numeric"
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value)}
              placeholder="Máximo opc."
              className="min-h-[38px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs tabular-nums"
            />
            <button
              type="submit"
              disabled={!keyword.trim()}
              className="col-span-2 sm:col-span-1 min-h-[38px] px-4 rounded-xl bg-[var(--accent-blue)] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Crear regla</span>
            </button>
          </div>
        </form>
      )}

      {fixedList.length > 0 && (
        filteredRules.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-[var(--text-tertiary)]">
              Reglas para <span className="text-[var(--text-primary)]">{activeFixed?.name}</span>:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {filteredRules.map((r) => (
                <div
                  key={r.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs"
                >
                  <span className="font-semibold text-[var(--accent-blue)]">&quot;{r.keyword}&quot;</span>
                  {(r.minAmount || r.maxAmount) && (
                    <span className="text-[10px] text-[var(--text-tertiary)] tabular-nums">
                      ({r.minAmount ? formatCop(r.minAmount) : '$0'}–{r.maxAmount ? formatCop(r.maxAmount) : '∞'})
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Eliminar regla ${r.keyword}`}
                    onClick={() => deleteMerchantRule(r.id)}
                    className="text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-[var(--text-tertiary)]">
            Sin reglas para <span className="font-medium text-[var(--text-secondary)]">{activeFixed?.name}</span>.
          </p>
        )
      )}

      {/* Palabras ignoradas */}
      <div className="pt-3 border-t border-[var(--border-primary)] space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-primary)]">
          <ShieldAlert className="w-3.5 h-3.5 text-[var(--accent-amber)]" />
          <span>Palabras ignoradas automáticamente (pagos / reversiones)</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ignoredList.map((kw) => (
            <span
              key={kw}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] text-[var(--text-secondary)]"
            >
              <span>{kw}</span>
              <button
                type="button"
                onClick={() => updateIgnoredKeywords(ignoredList.filter((item) => item !== kw))}
                aria-label={`Quitar ${kw}`}
                className="text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
              >
                ×
              </button>
            </span>
          ))}
        </div>
        <form onSubmit={handleAddIgnored} className="flex gap-1.5">
          <input
            type="text"
            value={newIgnoreKw}
            onChange={(e) => setNewIgnoreKw(e.target.value)}
            placeholder="Agregar palabra a ignorar..."
            className="flex-1 min-h-[36px] px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs"
          />
          <button
            type="submit"
            disabled={!newIgnoreKw.trim()}
            className="px-3 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-semibold disabled:opacity-40"
          >
            Agregar
          </button>
        </form>
      </div>
    </div>
  );
}
