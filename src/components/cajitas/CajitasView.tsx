'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import { CajitaType } from '@/types/finance';
import { assertLiquidityInvariant, computeMonthFundingPlan } from '@/domain/cajitasEngine';
import { formatCop, getConsolidatedCards } from '@/domain/financialEngine';
import {
  Box,
  Plus,
  ArrowLeftRight,
  Sparkles,
  AlertTriangle,
  ShieldCheck,
  X,
  Trash2,
} from 'lucide-react';

const CAJITA_LABELS: Record<CajitaType, string> = {
  FIXED_MONTHLY: 'Fijo mensual',
  FIXED_ACCUMULATIVE: 'Fijo acumulable',
  POCKET: 'Bolsillo libre',
  EVENT: 'Evento',
  SINKING_FUND: 'Provisión',
  GOAL: 'Meta',
  CREDIT_CARD_RESERVE: 'Reserva tarjeta',
};

type FilterGroup = 'ALL' | 'FIXED' | 'POCKET_EVENT' | 'GOALS' | 'RESERVES';

export function CajitasView() {
  const {
    state,
    transferBetweenCajitas,
    createCajita,
    deleteCajita,
    toggleCajitaPaid,
    applyMonthFundingPlan,
    coverUncoveredTx,
    deferUncoveredTx,
    convertCredit1xToInstallments,
  } = useFinance();

  const cajitas = state.cajitas || [];
  const cards = getConsolidatedCards(state);
  const accounts = state.accounts || [];
  const invariant = assertLiquidityInvariant(state);
  const fundingPlan = computeMonthFundingPlan(state);

  const unresolvedCreditAlerts = (state.transactions || []).filter(
    (t) =>
      t.kind === 'EXPENSE_CREDIT_1X' &&
      (t.uncoveredAmount || 0) > 0 &&
      t.uncoveredResolution === 'UNRESOLVED'
  );

  const [filter, setFilter] = useState<FilterGroup>('ALL');
  const [showFundPreview, setShowFundPreview] = useState(false);
  const [fundEdits, setFundEdits] = useState<Record<string, number>>({});
  const [showCreate, setShowCreate] = useState(false);

  // Move / Save / Withdraw modal state
  const [movingCajitaId, setMovingCajitaId] = useState<string | null>(null);
  const [moveMode, setMoveMode] = useState<'IN' | 'OUT'>('IN');
  const [moveCounterpartId, setMoveCounterpartId] = useState<string>('UNASSIGNED');
  const [moveAmountStr, setMoveAmountStr] = useState('');

  // Create Cajita state
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<CajitaType>('GOAL');
  const [newTarget, setNewTarget] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newYield, setNewYield] = useState('9.85');

  // Convert 1x alert to installments
  const [convertingTxId, setConvertingTxId] = useState<string | null>(null);
  const [convertInst, setConvertInst] = useState('3');
  const [convertRate, setConvertRate] = useState('2.1');
  const [confirmDeleteCajitaId, setConfirmDeleteCajitaId] = useState<string | null>(null);
  const [showCoveredAllocations, setShowCoveredAllocations] = useState(false);

  const pendingAllocations = fundingPlan.allocations.filter((a) => a.suggestedAmount > 0);
  const coveredAllocations = fundingPlan.allocations.filter((a) => a.suggestedAmount <= 0);

  const filteredCajitas = cajitas.filter((c) => {
    if (!c.isActive) return false;
    if (filter === 'ALL') return true;
    if (filter === 'FIXED') return c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE';
    if (filter === 'POCKET_EVENT') return c.cajitaType === 'POCKET' || c.cajitaType === 'EVENT';
    if (filter === 'GOALS') return c.cajitaType === 'GOAL' || c.cajitaType === 'SINKING_FUND';
    if (filter === 'RESERVES') return c.cajitaType === 'CREDIT_CARD_RESERVE';
    return true;
  });

  const handleOpenFundPreview = () => {
    const map: Record<string, number> = {};
    fundingPlan.allocations.forEach((a) => {
      map[a.cajitaId] = a.suggestedAmount;
    });
    setFundEdits(map);
    setShowFundPreview(true);
  };

  const handleApplyFunding = () => {
    const items = Object.entries(fundEdits).map(([cajitaId, amount]) => ({
      cajitaId,
      amount: Math.max(0, Math.round(amount || 0)),
    }));
    applyMonthFundingPlan(items);
    setShowFundPreview(false);
  };

  const handleApplyMove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!movingCajitaId) return;
    const amt = Math.round(parseFloat(moveAmountStr) || 0);
    if (amt <= 0) return;
    const fromId = moveMode === 'IN' ? moveCounterpartId : movingCajitaId;
    const toId = moveMode === 'IN' ? movingCajitaId : moveCounterpartId;
    transferBetweenCajitas(
      fromId,
      toId,
      amt,
      moveMode === 'IN' ? 'Guardar en Cajita' : 'Retirar de Cajita'
    );
    setMoveAmountStr('');
    setMovingCajitaId(null);
  };

  const handleCreateCajita = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Math.max(0, Math.round(parseFloat(newTarget) || 0));
    if (!newName.trim()) return;
    createCajita({
      name: newName.trim(),
      cajitaType: newType,
      balance: 0,
      monthlyTarget: newType === 'FIXED_MONTHLY' || newType === 'FIXED_ACCUMULATIVE' ? targetNum : undefined,
      goalTarget: newType === 'GOAL' || newType === 'SINKING_FUND' || newType === 'EVENT' ? targetNum : undefined,
      targetDate: newDate || undefined,
      annualYieldEa: newType === 'GOAL' ? parseFloat(newYield) || 0 : undefined,
      overflowToPocket: newType === 'FIXED_ACCUMULATIVE',
      isEssential: newType === 'FIXED_MONTHLY' || newType === 'FIXED_ACCUMULATIVE',
      isActive: true,
    });
    setNewName('');
    setNewTarget('');
    setNewDate('');
    setShowCreate(false);
  };

  return (
    <div className="max-w-[1100px] w-full mx-auto px-4 sm:px-6 pt-4 pb-8 space-y-5">
      {/* Cabecera de Liquidez e Invariante */}
      <div
        style={{ boxShadow: 'var(--card-shadow)' }}
        className="bg-[var(--surface-raised)] rounded-[24px] p-5 sm:p-6 border border-[var(--border-primary)] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)] font-medium block">
              Presupuesto Base Cero · {accounts.length} {accounts.length === 1 ? 'cuenta' : 'cuentas'}
            </span>
            <h2 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] tracking-tight">
              Mis Cajitas
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenFundPreview}
              disabled={(state.unassignedBalance || 0) <= 0}
              className="min-h-[40px] px-4 rounded-full bg-[var(--accent-blue)] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 active:scale-95 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Fondear mes</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((p) => !p)}
              className="min-h-[40px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
            >
              {showCreate ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showCreate ? 'Cerrar' : 'Nueva Cajita'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">Saldo líquido en cuentas</span>
            <span className="text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {formatCop(invariant.sumAccounts)}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">Disponible sin asignar</span>
            <span className="text-lg font-bold text-[var(--accent-teal)] tabular-nums">
              {formatCop(invariant.unassignedBalance)}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
            <span className="text-[11px] text-[var(--text-secondary)] block">Total guardado en Cajitas</span>
            <span className="text-lg font-bold text-[var(--accent-blue)] tabular-nums">
              {formatCop(invariant.sumCajitas)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-tertiary)]">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-teal)]" />
          <span>
            {invariant.ok ? 'Cuentas y Cajitas cuadradas al peso' : `Desfase pendiente: ${formatCop(invariant.delta)}`}
          </span>
        </div>
      </div>

      {/* Alertas de compras a 1 cuota sin cobertura en Reserva */}
      {unresolvedCreditAlerts.length > 0 && (
        <div className="space-y-2.5">
          {unresolvedCreditAlerts.map((tx) => (
            <div
              key={tx.id}
              className="p-4 rounded-2xl bg-[var(--accent-amber-soft)] border border-[var(--accent-amber)]/40 space-y-2.5"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[var(--accent-amber)] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-semibold text-[var(--text-primary)]">
                    Compra a 1 cuota sin cobertura completa: {tx.description}
                  </p>
                  <p className="text-[var(--text-secondary)] mt-0.5">
                    Faltan <strong className="font-mono">{formatCop(tx.uncoveredAmount || 0)}</strong> en tu Reserva de Tarjeta. ¿Cómo quieres resolverlo?
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => coverUncoveredTx(tx.id, 'UNASSIGNED')}
                  disabled={(state.unassignedBalance || 0) < (tx.uncoveredAmount || 0)}
                  className="px-3 py-1.5 rounded-full bg-[var(--accent-teal)] text-white text-[11px] font-semibold disabled:opacity-40"
                >
                  1. Cubrir desde Sin asignar
                </button>
                <button
                  type="button"
                  onClick={() => deferUncoveredTx(tx.id)}
                  className="px-3 py-1.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-semibold text-[var(--text-primary)]"
                >
                  2. Dejar para el próximo corte
                </button>
                <button
                  type="button"
                  onClick={() => setConvertingTxId(convertingTxId === tx.id ? null : tx.id)}
                  className="px-3 py-1.5 rounded-full bg-[var(--accent-blue)] text-white text-[11px] font-semibold"
                >
                  3. Convertir a N cuotas
                </button>
              </div>

              {convertingTxId === tx.id && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="number"
                    min={2}
                    max={36}
                    value={convertInst}
                    onChange={(e) => setConvertInst(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono"
                    placeholder="Cuotas"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={convertRate}
                    onChange={(e) => setConvertRate(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-xs font-mono"
                    placeholder="% M.V."
                  />
                  <button
                    type="button"
                    onClick={() => {
                      convertCredit1xToInstallments(
                        tx.id,
                        Math.max(2, parseInt(convertInst, 10) || 3),
                        Math.max(0, parseFloat(convertRate) || 0)
                      );
                      setConvertingTxId(null);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold"
                  >
                    Aplicar cuotas
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Vista previa editable de Fondear Mes */}
      {showFundPreview && (
        <div className="p-5 rounded-[22px] bg-[var(--surface-raised)] border border-[var(--accent-teal)]/50 space-y-3 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Vista previa de Fondeo ({formatCop(state.unassignedBalance || 0)} sin asignar)
            </h3>
            <button type="button" onClick={() => setShowFundPreview(false)} className="text-xs text-[var(--text-tertiary)]">
              Cerrar
            </button>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {pendingAllocations.length === 0 ? (
              <div className="p-3 rounded-xl bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] text-xs font-medium">
                Todas tus cajitas obligatorias ya están cubiertas este mes.
              </div>
            ) : (
              pendingAllocations.map((a) => (
                <div key={a.cajitaId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-sunken)] text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--text-primary)] block truncate">{a.name}</span>
                    <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
                      {a.cajitaType === 'CREDIT_CARD_RESERVE' ? 'Reservado corte actual' : 'Fondeado'}: {formatCop(a.currentBalance)} · Meta: {formatCop(a.targetAmount)}
                    </span>
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={fundEdits[a.cajitaId] ?? 0}
                    onChange={(e) =>
                      setFundEdits((prev) => ({
                        ...prev,
                        [a.cajitaId]: Math.max(0, parseFloat(e.target.value) || 0),
                      }))
                    }
                    className="w-28 px-2.5 py-1.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-right tabular-nums text-xs"
                  />
                </div>
              ))
            )}

            {coveredAllocations.length > 0 && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowCoveredAllocations((prev) => !prev)}
                  className="text-[11px] font-semibold text-[var(--accent-blue)] hover:underline"
                >
                  {showCoveredAllocations
                    ? 'Ocultar cajitas ya cubiertas'
                    : `Ver ${coveredAllocations.length} ${coveredAllocations.length === 1 ? 'cajita ya cubierta' : 'cajitas ya cubiertas'} este mes`}
                </button>
                {showCoveredAllocations && (
                  <div className="mt-2 space-y-1.5">
                    {coveredAllocations.map((a) => (
                      <div key={a.cajitaId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface-sunken)]/70 border border-[var(--border-primary)]/60 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--text-primary)] block truncate">{a.name}</span>
                          <span className="text-[11px] tabular-nums text-[var(--text-tertiary)]">
                            {a.cajitaType === 'CREDIT_CARD_RESERVE' ? 'Reservado corte actual' : 'Fondeado'}: {formatCop(a.currentBalance)} · Meta: {formatCop(a.targetAmount)}
                          </span>
                        </div>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={fundEdits[a.cajitaId] ?? 0}
                          onChange={(e) =>
                            setFundEdits((prev) => ({
                              ...prev,
                              [a.cajitaId]: Math.max(0, parseFloat(e.target.value) || 0),
                            }))
                          }
                          className="w-28 px-2.5 py-1.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] text-right tabular-nums text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleApplyFunding}
            className="w-full min-h-[44px] rounded-full bg-[var(--accent-teal)] text-white text-xs font-semibold"
          >
            Confirmar reparto en Cajitas
          </button>
        </div>
      )}

      {/* Formulario Nueva Cajita */}
      {showCreate && (
        <form
          onSubmit={handleCreateCajita}
          className="p-5 rounded-[22px] bg-[var(--surface-raised)] border border-[var(--border-accent)] space-y-3"
        >
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Crear nueva Cajita</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nombre (ej. SOAT Moto, Viaje)"
              className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as CajitaType)}
              className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs"
            >
              <option value="GOAL">Meta (Instantánea o con fecha)</option>
              <option value="SINKING_FUND">Provisión anual (SOAT, Impuesto)</option>
              <option value="FIXED_MONTHLY">Gasto fijo mensual</option>
              <option value="FIXED_ACCUMULATIVE">Gasto fijo acumulativo (Gasolina)</option>
              <option value="EVENT">Evento puntual</option>
            </select>
            <input
              type="number"
              inputMode="numeric"
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              placeholder="Meta / Tope COP"
              className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-mono"
            />
            <input
              type="month"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              title="Fecha límite opcional"
              className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-mono"
            />
          </div>
          {newType === 'GOAL' && (
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">Rendimiento E.A. (%):</span>
              <input
                type="number"
                step="0.05"
                value={newYield}
                onChange={(e) => setNewYield(e.target.value)}
                className="w-24 px-2.5 py-1 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] font-mono text-xs"
              />
            </div>
          )}
          <button
            type="submit"
            disabled={!newName.trim()}
            className="min-h-[42px] px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold disabled:opacity-40"
          >
            Guardar Cajita
          </button>
        </form>
      )}

      {/* Filtros de Cajitas */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'ALL', label: 'Todas' },
            { id: 'FIXED', label: 'Fijos' },
            { id: 'POCKET_EVENT', label: 'Bolsillo y Eventos' },
            { id: 'GOALS', label: 'Metas y Provisiones' },
            { id: 'RESERVES', label: 'Reserva Tarjetas' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all ${
              filter === tab.id
                ? 'bg-[var(--accent-blue)] text-white border-transparent'
                : 'bg-[var(--surface-raised)] text-[var(--text-secondary)] border-[var(--border-primary)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Grid de Cajitas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filteredCajitas.map((c) => {
          const target = c.goalTarget || c.monthlyTarget || 0;
          const pct = target > 0 ? Math.min(100, Math.max(0, (c.balance / target) * 100)) : 0;
          const isNegative = c.balance < 0;
          const isMovingThis = movingCajitaId === c.id;
          const isFixedType = c.cajitaType === 'FIXED_MONTHLY' || c.cajitaType === 'FIXED_ACCUMULATIVE';
          const isTrackableMonthly = isFixedType || c.cajitaType === 'POCKET';
          const fundedVal =
            typeof c.fundedThisMonth === 'number'
              ? c.fundedThisMonth
              : c.cajitaType === 'POCKET' || c.cajitaType === 'FIXED_ACCUMULATIVE'
              ? Math.max(0, c.balance) + (c.spentThisMonth || 0)
              : Math.max(0, c.balance);
          const isMonthlyFunded100 = Boolean(isTrackableMonthly && target > 0 && fundedVal >= target && !c.isPaid);
          const isGoalOrEventType =
            c.cajitaType === 'EVENT' || c.cajitaType === 'GOAL' || c.cajitaType === 'SINKING_FUND';
          const isEventPaid = Boolean(c.cajitaType === 'EVENT' && c.isPaid === true);
          const isGoalFunded100 = Boolean(isGoalOrEventType && target > 0 && c.balance >= target && !isEventPaid);

          const linkedCard = c.cajitaType === 'CREDIT_CARD_RESERVE' ? cards.find((cd) => cd.id === c.linkedCardId) : undefined;
          const resNext = Math.max(0, c.reservedNextStatement || 0);
          const resCurrent =
            typeof c.reservedCurrentStatement === 'number'
              ? c.reservedCurrentStatement
              : Math.max(0, c.balance - resNext);
          const reserveTarget =
            c.monthlyTarget && c.monthlyTarget > 0
              ? c.monthlyTarget
              : linkedCard?.statements?.[0]?.minimumPayment ?? linkedCard?.minimumPayment ?? 0;
          const isCardReserveCovered = Boolean(
            c.cajitaType === 'CREDIT_CARD_RESERVE' && reserveTarget > 0 && resCurrent >= reserveTarget
          );

          const alreadyCoveredGoal = Boolean(c.isPaid || isMonthlyFunded100 || isGoalFunded100 || isCardReserveCovered);
          const spentShown =
            typeof c.spentThisMonth === 'number' && c.spentThisMonth > 0
              ? c.spentThisMonth
              : Math.max(0, fundedVal - Math.max(0, c.balance));

          return (
            <div
              key={c.id}
              className={`p-4 rounded-[22px] border space-y-3 shadow-sm transition-colors ${
                isNegative
                  ? 'bg-[var(--surface-raised)] border-[var(--accent-rose)]'
                  : c.isPaid
                  ? 'bg-[var(--surface-raised)]/80 border-[var(--accent-teal)]/35 opacity-90'
                  : 'bg-[var(--surface-raised)] border-[var(--border-primary)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-[var(--text-tertiary)] block">
                    {CAJITA_LABELS[c.cajitaType] || c.cajitaType}
                  </span>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">{c.name}</h4>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Box className={`w-4 h-4 ${isNegative ? 'text-[var(--accent-rose)]' : c.isPaid ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-blue)]'}`} />
                  {c.cajitaType !== 'POCKET' && !(c.cajitaType === 'CREDIT_CARD_RESERVE' && c.linkedCardId) && (
                    confirmDeleteCajitaId === c.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            deleteCajita(c.id);
                            setConfirmDeleteCajitaId(null);
                          }}
                          className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-rose)] text-white"
                        >
                          ¿Borrar?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCajitaId(null)}
                          className="px-2 py-0.5 rounded-full text-[10px] bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-secondary)]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Eliminar cajita ${c.name}`}
                        onClick={() => setConfirmDeleteCajitaId(c.id)}
                        className="p-1 rounded-full text-[var(--text-tertiary)] hover:text-[var(--accent-rose)]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>

              {(isFixedType || isMonthlyFunded100 || isEventPaid || isGoalFunded100 || isCardReserveCovered) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {isFixedType && (
                    <button
                      type="button"
                      onClick={() => toggleCajitaPaid(c.id)}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-all ${
                        c.isPaid
                          ? 'bg-[var(--accent-teal-soft)] text-[var(--accent-teal)] border-[var(--accent-teal)]/35'
                          : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:border-[var(--border-active)]'
                      }`}
                    >
                      {c.isPaid ? '✓ Separado este mes' : '○ Pendiente'}
                    </button>
                  )}
                  {isMonthlyFunded100 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                      ✓ Mes fondeado (100%)
                    </span>
                  )}
                  {isEventPaid && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                      ✓ Evento cubierto
                    </span>
                  )}
                  {isGoalFunded100 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                      ✓ Meta fondeada (100%)
                    </span>
                  )}
                  {isCardReserveCovered && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-teal-soft)] text-[var(--accent-teal)]">
                      ✓ Corte cubierto (100%)
                    </span>
                  )}
                </div>
              )}

              <div>
                <span
                  className={`text-xl font-bold tabular-nums block ${
                    isNegative ? 'text-[var(--accent-rose)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  {formatCop(c.balance)}
                </span>
                {c.cajitaType === 'CREDIT_CARD_RESERVE' ? (() => {
                  const currentDue = reserveTarget;
                  const curPct = currentDue > 0 ? Math.min(100, Math.max(0, (resCurrent / currentDue) * 100)) : 100;
                  return (
                    <div className="mt-2 space-y-1.5">
                      <div className="w-full h-1.5 rounded-full bg-[var(--surface-sunken)] overflow-hidden">
                        <div
                          style={{ width: `${curPct}%` }}
                          className="h-full rounded-full bg-[var(--accent-teal)]"
                        />
                      </div>
                      <span className="text-[11px] tabular-nums text-[var(--text-secondary)] block">
                        Corte actual (pago día {linkedCard?.payDay ?? '—'}): {formatCop(resCurrent)} / {formatCop(currentDue)}
                      </span>
                      {resNext > 0 && (
                        <span className="text-[11px] tabular-nums text-[var(--text-tertiary)] block">
                          Próximo corte (post-día {linkedCard?.cutDay ?? '—'}): {formatCop(resNext)}
                        </span>
                      )}
                    </div>
                  );
                })() : (
                  target > 0 && (
                    <div className="mt-1.5 space-y-1">
                      <div className="w-full h-1.5 rounded-full bg-[var(--surface-sunken)] overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className={`h-full rounded-full ${isNegative ? 'bg-[var(--accent-rose)]' : 'bg-[var(--accent-teal)]'}`}
                        />
                      </div>
                      <span className="text-[11px] tabular-nums text-[var(--text-tertiary)] block">
                        {(c.cajitaType === 'POCKET' || c.cajitaType === 'FIXED_ACCUMULATIVE')
                          ? isMonthlyFunded100
                            ? `Quedan ${formatCop(c.balance)} · Gastado ${formatCop(spentShown)} de ${formatCop(target)}`
                            : !c.isPaid && fundedVal < target
                            ? `Fondeado ${formatCop(fundedVal)} de ${formatCop(target)} · Faltan ${formatCop(Math.max(0, target - fundedVal))}`
                            : `Meta: ${formatCop(target)}`
                          : c.isPaid
                          ? `Separado este mes · Meta: ${formatCop(target)}`
                          : `Meta: ${formatCop(target)}`}
                      </span>
                    </div>
                  )
                )}
              </div>

              {isNegative && (
                <button
                  type="button"
                  onClick={() => {
                    setMovingCajitaId(c.id);
                    setMoveMode('IN');
                    setMoveAmountStr(String(Math.abs(c.balance)));
                  }}
                  className="w-full py-1.5 px-3 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-[11px] font-semibold"
                >
                  Cubrir desde otra cajita / Sin asignar
                </button>
              )}

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMovingCajitaId(isMovingThis && moveMode === 'IN' ? null : c.id);
                    setMoveMode('IN');
                  }}
                  className="flex-1 min-h-[34px] rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[11px] font-semibold text-[var(--text-primary)]"
                >
                  + Guardar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMovingCajitaId(isMovingThis && moveMode === 'OUT' ? null : c.id);
                    setMoveMode('OUT');
                  }}
                  className="flex-1 min-h-[34px] rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[11px] font-semibold text-[var(--text-secondary)]"
                >
                  - Retirar
                </button>
              </div>

              {isMovingThis && (
                <form onSubmit={handleApplyMove} className="pt-2 border-t border-[var(--border-primary)] space-y-2">
                  {moveMode === 'IN' && alreadyCoveredGoal && (
                    <p className="text-[11px] text-[var(--accent-amber)] bg-[var(--accent-amber-soft)] px-2.5 py-1.5 rounded-xl font-medium">
                      Esta cajita ya cubrió su meta de este mes
                    </p>
                  )}
                  <select
                    value={moveCounterpartId}
                    onChange={(e) => setMoveCounterpartId(e.target.value)}
                    className="w-full min-h-[36px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[11px]"
                  >
                    <option value="UNASSIGNED">
                      Disponible sin asignar ({formatCop(state.unassignedBalance || 0)})
                    </option>
                    {cajitas
                      .filter((other) => other.id !== c.id && other.isActive)
                      .map((other) => (
                        <option key={other.id} value={other.id}>
                          {other.name} ({formatCop(other.balance)})
                        </option>
                      ))}
                  </select>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      inputMode="numeric"
                      value={moveAmountStr}
                      onChange={(e) => setMoveAmountStr(e.target.value)}
                      placeholder="Monto COP"
                      className="flex-1 min-h-[36px] px-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-mono"
                    />
                    <button
                      type="submit"
                      className="px-3 rounded-xl bg-[var(--accent-blue)] text-white text-xs font-semibold flex items-center gap-1"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>Ok</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
