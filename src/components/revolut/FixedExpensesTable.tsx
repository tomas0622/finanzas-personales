'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { formatCop, generateIPhoneNotesFormat, getMonthLabelFromDate } from '@/domain/financialEngine';
import { PaymentMethod, ExpenseCategory } from '@/types/finance';
import { CheckSquare, Square, Copy, Check, Plus, Trash2, Edit2, RotateCcw } from 'lucide-react';

export function FixedExpensesTable() {
  const {
    state,
    toggleFixedExpenseActive,
    toggleFixedExpensePaid,
    setFixedExpenseMethod,
    updateFixedExpenseAmount,
    addFixedExpense,
    deleteFixedExpense,
    uncheckAllFixedExpenses,
    rolloverNewMonth,
  } = useFinance();

  const [copied, setCopied] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmountStr, setEditAmountStr] = useState('');

  const [newName, setNewName] = useState('');
  const [newAmt, setNewAmt] = useState('');
  const [newMethod, setNewMethod] = useState<PaymentMethod>('CASH');
  const [newCategory, setNewCategory] = useState<ExpenseCategory>('servicios');

  const activeExpenses = state.fixedExpenses.filter((f) => f.isActive);
  const totalActive = activeExpenses.reduce((acc, f) => acc + f.amount, 0);
  const totalPaid = activeExpenses.filter((f) => f.isPaid).reduce((acc, f) => acc + f.amount, 0);
  const percentPaid = totalActive > 0 ? (totalPaid / totalActive) * 100 : 0;

  const handleCopyNotes = () => {
    const text = generateIPhoneNotesFormat(state);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newAmt) return;
    addFixedExpense(newName.trim(), parseFloat(newAmt), newMethod, newCategory);
    setNewName('');
    setNewAmt('');
    setShowAdd(false);
  };

  const handleStartEdit = (id: string, currentAmount: number) => {
    setEditingId(id);
    setEditAmountStr(currentAmount.toString());
  };

  const handleSaveEdit = (id: string) => {
    const val = parseFloat(editAmountStr);
    if (!isNaN(val) && val >= 0) {
      updateFixedExpenseAmount(id, val);
    }
    setEditingId(null);
  };

  return (
    <section className="py-6 sm:py-10 border-b border-[var(--border-primary)] bg-[var(--surface-base)]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-5">
        
        {/* Cabecera */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Gastos del mes
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-[var(--text-secondary)] bg-[var(--surface-raised)] border border-[var(--border-primary)]">
                Total activo: {formatCop(totalActive)}
              </span>
            </div>
            <h3 className="text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
              Tus gastos fijos ({state.currentMonthLabel || getMonthLabelFromDate(0)})
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Los checks de <strong>Pagado</strong> son solo para llevar tu control de este mes; al cambiar de mes se desmarcan automáticamente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={uncheckAllFixedExpenses}
              title="Desmarcar todos los checks de Pagado sin borrar gastos diarios"
              className="h-[40px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Desmarcar todo</span>
            </button>
            <button
              type="button"
              onClick={rolloverNewMonth}
              title="Desmarcar checks y limpiar gastos diarios para iniciar nuevo mes"
              className="h-[40px] px-3.5 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all flex items-center gap-1.5 active:scale-95 shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Nuevo mes</span>
            </button>
            <button
              type="button"
              onClick={handleCopyNotes}
              className="h-[40px] px-4 rounded-full bg-[var(--surface-raised)] hover:bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all flex items-center gap-2 active:scale-95 shadow-sm"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#00A87E]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '¡Copiado a Notas!' : 'Copiar a Notas iPhone'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAdd(!showAdd)}
              className="h-[40px] px-4 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Rubro</span>
            </button>
          </div>
        </div>

        {/* Barra de Progreso de Pagos */}
        <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 shadow-sm">
          <div className="flex justify-between items-center text-xs font-mono text-[var(--text-secondary)] mb-2">
            <span>Pagado: {formatCop(totalPaid)} de {formatCop(totalActive)}</span>
            <span className="font-bold text-[var(--text-primary)]">{percentPaid.toFixed(0)}% Completado</span>
          </div>
          <div className="w-full h-2.5 bg-[var(--surface-sunken)] rounded-full overflow-hidden border border-[var(--border-primary)]">
            <div
              style={{ width: `${percentPaid}%` }}
              className="h-full bg-[#00A87E] transition-all duration-500 rounded-full"
            />
          </div>
        </div>

        {/* Formulario Inline para Añadir */}
        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="p-4 rounded-2xl bg-[var(--surface-raised)] border border-[var(--border-primary)] grid grid-cols-1 sm:grid-cols-4 gap-3 animate-in fade-in duration-200"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre del rubro"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs text-[var(--text-primary)] focus:border-[var(--accent-blue)]"
            />
            <input
              type="number"
              inputMode="numeric"
              value={newAmt}
              onChange={(e) => setNewAmt(e.target.value)}
              placeholder="Monto COP"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)] focus:border-[var(--accent-blue)]"
            />
            <select
              value={newMethod}
              onChange={(e) => setNewMethod(e.target.value as PaymentMethod)}
              className="px-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)] font-mono"
            >
              <option value="CASH">Débito</option>
              <option value="CREDIT">Crédito</option>
            </select>
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ExpenseCategory)}
              className="px-3 py-2 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs text-[var(--text-primary)] font-mono"
            >
              <option value="vivienda">Vivienda</option>
              <option value="transporte">Transporte</option>
              <option value="servicios">Servicios</option>
              <option value="personal">Personal</option>
              <option value="otros">Otros</option>
            </select>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 transition-all"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3 rounded-xl bg-[var(--surface-sunken)] text-xs text-[var(--text-secondary)] hover:text-white"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* MÓVIL: Lista Táctil estilo iOS (Cero scroll horizontal) */}
        <div className="md:hidden space-y-3">
          {state.fixedExpenses.map((f) => (
            <div
              key={f.id}
              className={`bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 space-y-3 transition-opacity ${
                !f.isActive ? 'opacity-50' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => toggleFixedExpensePaid(f.id)}
                  disabled={!f.isActive}
                  className="flex items-center gap-3 text-left min-h-[44px] flex-1"
                >
                  {f.isPaid ? (
                    <CheckSquare className="w-5 h-5 text-[#00A87E] shrink-0" />
                  ) : (
                    <Square className="w-5 h-5 text-[var(--text-tertiary)] shrink-0" />
                  )}
                  <div>
                    <span className={`text-sm font-semibold text-[var(--text-primary)] block ${!f.isActive ? 'line-through' : ''}`}>
                      {f.name}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                      {f.isPaid ? 'Pagado' : (f.spentAmount || 0) > 0 ? 'En curso' : 'Pendiente'} {f.category ? `· ${f.category}` : ''}
                    </span>
                    {(f.spentAmount || 0) > 0 && (
                      <div className="mt-1.5 space-y-1 max-w-[190px]">
                        <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-secondary)]">
                          <span>Acumulado: {formatCop(f.spentAmount || 0)}</span>
                          {(f.spentAmount || 0) > f.amount && (
                            <span className="text-[#E61E49] font-semibold">
                              +{formatCop((f.spentAmount || 0) - f.amount)} bolsillo
                            </span>
                          )}
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[var(--surface-sunken)] overflow-hidden">
                          <div
                            style={{ width: `${Math.min(100, ((f.spentAmount || 0) / Math.max(1, f.amount)) * 100)}%` }}
                            className={`h-full rounded-full ${
                              (f.spentAmount || 0) > f.amount ? 'bg-[#E61E49]' : 'bg-[var(--accent-blue)]'
                            }`}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </button>

                <div className="text-right">
                  {editingId === f.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={editAmountStr}
                        onChange={(e) => setEditAmountStr(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSaveEdit(f.id)}
                        autoFocus
                        className="w-28 px-2.5 py-1.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--accent-blue)] text-right font-mono text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(f.id)}
                        className="min-w-[36px] min-h-[36px] rounded-xl bg-[#00A87E] text-black flex items-center justify-center"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartEdit(f.id, f.amount)}
                      className="min-h-[40px] px-2 font-mono font-bold text-base text-[var(--text-primary)] tabular-nums inline-flex items-center gap-1.5"
                    >
                      <span>{formatCop(f.amount)}</span>
                      <Edit2 className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-primary)]">
                {/* Débito vs Crédito */}
                <div className="inline-flex rounded-full p-1 bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
                  <button
                    type="button"
                    onClick={() => setFixedExpenseMethod(f.id, 'CASH')}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-medium transition-all ${
                      f.paymentMethod === 'CASH'
                        ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Débito
                  </button>
                  <button
                    type="button"
                    onClick={() => setFixedExpenseMethod(f.id, 'CREDIT')}
                    className={`min-h-[32px] px-3 rounded-full text-xs font-medium transition-all ${
                      f.paymentMethod === 'CREDIT' || f.paymentMethod === 'NU'
                        ? 'bg-[var(--accent-blue)] text-white font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    Crédito
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleFixedExpenseActive(f.id)}
                    aria-label={f.isActive ? 'Desactivar gasto' : 'Activar gasto'}
                    className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                      f.isActive ? 'bg-[#00A87E]' : 'bg-[var(--surface-sunken)] border border-[var(--border-primary)]'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
                        f.isActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteFixedExpense(f.id)}
                    aria-label="Eliminar rubro"
                    className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[var(--text-tertiary)] hover:text-[#E61E49]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ESCRITORIO: Tabla Checklist de Fijos */}
        <div className="hidden md:block bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-sunken)] text-[var(--text-secondary)] font-mono text-[10px] uppercase tracking-wider">
                  <th className="py-3 px-4 text-center w-12">Estado</th>
                  <th className="py-3 px-4">Rubro</th>
                  <th className="py-3 px-4 text-right">Monto</th>
                  <th className="py-3 px-4 text-center">Medio de Pago</th>
                  <th className="py-3 px-4 text-center">Activo</th>
                  <th className="py-3 px-4 text-center w-12">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-primary)]">
                {state.fixedExpenses.map((f) => (
                  <tr
                    key={f.id}
                    className={`hover:bg-white/[0.02] transition-colors ${
                      !f.isActive ? 'opacity-40 line-through' : ''
                    }`}
                  >
                    {/* Checkbox Pagado */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleFixedExpensePaid(f.id)}
                        disabled={!f.isActive}
                        title={f.isPaid ? 'Marcar como pendiente' : 'Marcar como pagado'}
                        className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors disabled:opacity-50"
                      >
                        {f.isPaid ? (
                          <CheckSquare className="w-4 h-4 text-[#00A87E]" />
                        ) : (
                          <Square className="w-4 h-4 text-[var(--text-tertiary)]" />
                        )}
                      </button>
                    </td>

                    {/* Nombre y Categoría */}
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                        <span className="font-semibold text-[var(--text-primary)]">{f.name}</span>
                        {f.category && (
                          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-sunken)] text-[var(--text-secondary)] border border-[var(--border-primary)]">
                            {f.category}
                          </span>
                        )}
                      </div>
                      {(f.spentAmount || 0) > 0 && (
                        <div className="mt-1.5 flex items-center gap-2 max-w-[240px]">
                          <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-sunken)] overflow-hidden">
                            <div
                              style={{ width: `${Math.min(100, ((f.spentAmount || 0) / Math.max(1, f.amount)) * 100)}%` }}
                              className={`h-full rounded-full ${
                                (f.spentAmount || 0) > f.amount ? 'bg-[#E61E49]' : 'bg-[var(--accent-blue)]'
                              }`}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-[var(--text-secondary)] whitespace-nowrap">
                            {formatCop(f.spentAmount || 0)}
                            {(f.spentAmount || 0) > f.amount ? ` (+${formatCop((f.spentAmount || 0) - f.amount)} bolsillo)` : ''}
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Monto con edición inline */}
                    <td className="py-3 px-4 text-right font-mono font-medium text-[var(--text-primary)]">
                      {editingId === f.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <input
                            type="number"
                            value={editAmountStr}
                            onChange={(e) => setEditAmountStr(e.target.value)}
                            className="w-24 px-2 py-1 rounded bg-[var(--surface-sunken)] border border-[var(--accent-blue)] text-xs text-right font-mono text-[var(--text-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(f.id)}
                            className="p-1 text-[#00A87E]"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStartEdit(f.id, f.amount)}
                          className="hover:text-[var(--accent-blue)] inline-flex items-center gap-1.5 transition-colors"
                          title="Clic para editar monto"
                        >
                          <span>{formatCop(f.amount)}</span>
                          <Edit2 className="w-3 h-3 text-[var(--text-tertiary)] opacity-0 group-hover:opacity-100" />
                        </button>
                      )}
                    </td>

                    {/* Método: Nómina vs Nu */}
                    <td className="py-3 px-4 text-center">
                      <div className="inline-flex rounded-full p-0.5 bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
                        <button
                          type="button"
                          onClick={() => setFixedExpenseMethod(f.id, 'CASH')}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono transition-all ${
                            f.paymentMethod === 'CASH'
                              ? 'bg-[var(--text-primary)] text-[var(--text-inverted)] font-semibold shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          Débito
                        </button>
                        <button
                          type="button"
                          onClick={() => setFixedExpenseMethod(f.id, 'CREDIT')}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono transition-all ${
                            f.paymentMethod === 'CREDIT' || f.paymentMethod === 'NU'
                              ? 'bg-[var(--accent-blue)] text-white font-semibold shadow-xs'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          Crédito
                        </button>
                      </div>
                    </td>

                    {/* Switch Activo / Inactivo */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => toggleFixedExpenseActive(f.id)}
                        className={`w-9 h-5 rounded-full transition-colors relative p-0.5 ${
                          f.isActive ? 'bg-[#00A87E]' : 'bg-[var(--surface-sunken)] border border-[var(--border-primary)]'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full bg-white transition-transform ${
                            f.isActive ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </td>

                    {/* Eliminar */}
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => deleteFixedExpense(f.id)}
                        className="text-[var(--text-tertiary)] hover:text-[#E61E49] transition-colors"
                        title="Eliminar rubro"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </section>
  );
}
