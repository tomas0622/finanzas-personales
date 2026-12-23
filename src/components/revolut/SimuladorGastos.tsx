'use client';

import React, { useState, useId } from 'react';
import { useFinance } from '@/context/FinanceContext';
import {
  formatCop,
  calculateInstallmentPayment,
  getConsolidatedCards,
  getMonthKeyFromDate,
  getMonthLabelFromDate,
  getSpecialExpenseStartOffset,
} from '@/domain/financialEngine';
import { simulatePurchaseViabilityV4 } from '@/domain/healthAndSimulators';
import { CopAmountInput } from '@/components/ui/CopAmountInput';
import {
  Plus,
  Trash2,
  ShieldCheck,
  CreditCard,
  Smartphone,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ShoppingBag,
  Plane,
  Bike,
  Home,
  HelpCircle,
  Clock,
  Layers,
} from 'lucide-react';

interface CategoryOption {
  id: string;
  label: string;
  icon: React.ReactNode;
  suggestedName: string;
  defaultAmount: number;
}

const CATEGORIES: CategoryOption[] = [
  { id: 'ROPA', label: 'Ropa / Moda', icon: <ShoppingBag className="w-3.5 h-3.5" />, suggestedName: 'Ropa / Calzado', defaultAmount: 300000 },
  { id: 'TECH', label: 'Tecnología', icon: <Smartphone className="w-3.5 h-3.5" />, suggestedName: 'Gadget / Celular', defaultAmount: 350000 },
  { id: 'VIAJES', label: 'Paseo / Viaje', icon: <Plane className="w-3.5 h-3.5" />, suggestedName: 'Paseo Fin de Año', defaultAmount: 1000000 },
  { id: 'MOTO', label: 'Vehículo / Moto', icon: <Bike className="w-3.5 h-3.5" />, suggestedName: 'Mantenimiento Vehículo', defaultAmount: 180000 },
  { id: 'HOGAR', label: 'Hogar / Gastos', icon: <Home className="w-3.5 h-3.5" />, suggestedName: 'Hogar / Compras Casa', defaultAmount: 250000 },
  { id: 'OTRO', label: 'Imprevisto', icon: <HelpCircle className="w-3.5 h-3.5" />, suggestedName: 'Gasto Ocasional', defaultAmount: 150000 },
];

export function SimuladorGastos() {
  const { state, addCustomSpecialExpense, deleteCustomSpecialExpense, setActiveCard, createCajita } = useFinance();

  const cards = getConsolidatedCards(state);
  const [selectedCategory, setSelectedCategory] = useState<string>('TECH');
  const [name, setName] = useState('Compra / Gasto simulado');
  const [amountStr, setAmountStr] = useState('350000');
  const [installments, setInstallments] = useState<number>(cards.length > 0 ? 3 : 1);
  const [rateMv, setRateMv] = useState<number>(cards.length > 0 ? 2.1 : 0);
  const [zeroInterest, setZeroInterest] = useState<boolean>(false);
  const [paymentVehicle, setPaymentVehicle] = useState<'NU' | 'CREDITO' | 'DEBITO'>(
    cards.length > 0 ? 'NU' : 'DEBITO'
  );
  const [purchaseDay, setPurchaseDay] = useState<number>(10);
  const [startMonth, setStartMonth] = useState<string>(() => getMonthKeyFromDate(0));
  const [showAmortization, setShowAmortization] = useState(false);
  const [isSavedNotice, setIsSavedNotice] = useState(false);

  const amount = Math.max(0, parseFloat(amountStr) || 0);
  const activeCard = cards.find((c) => c.id === state.activeCardId) || cards[0];
  const cutDay = activeCard?.cutDay || 15;
  const payDay = activeCard?.payDay || 4;
  const effectiveRate = paymentVehicle === 'DEBITO' || installments === 1 || zeroInterest ? 0 : rateMv;
  const startOffsetMonths = getSpecialExpenseStartOffset(startMonth, state.activeMonthKey);

  // Regla de corte de la tarjeta seleccionada
  const nuStatementTarget = purchaseDay <= cutDay
    ? { statement: `Próximo extracto (${activeCard?.alias || 'Tarjeta'})`, payDate: `Día ${payDay} del mes siguiente`, note: `Entra en el corte del día ${cutDay}` }
    : { statement: `Extracto subsiguiente (${activeCard?.alias || 'Tarjeta'})`, payDate: `Día ${payDay} del mes subsiguiente`, note: `Después del corte ${cutDay}: hasta ~45 días antes del primer pago` };

  const simulation = simulatePurchaseViabilityV4(state, {
    name,
    amount,
    installments,
    rateMv: effectiveRate,
    startOffsetMonths,
    paymentType: paymentVehicle === 'DEBITO' ? 'CASH' : 'CARD',
  });

  // Comparador de Cuotas Lado a Lado (1 vs 3 vs 6 vs 12)
  const comparisons = [1, 3, 6, 12].map((cuotas) => {
    const rate = paymentVehicle === 'DEBITO' || cuotas === 1 || zeroInterest ? 0 : (rateMv || 2.1);
    const calc = calculateInstallmentPayment(amount, cuotas, rate);
    return {
      cuotas,
      monthly: calc.monthlyPayment,
      total: calc.totalWithInterest,
      interest: calc.totalInterest,
    };
  });

  const handleSelectCategory = (cat: CategoryOption) => {
    setSelectedCategory(cat.id);
    setName(cat.suggestedName);
    setAmountStr(cat.defaultAmount.toString());
  };

  const handleSelectVehicle = (vehicle: 'NU' | 'CREDITO' | 'DEBITO') => {
    setPaymentVehicle(vehicle);
    if (vehicle === 'NU') {
      setRateMv(zeroInterest ? 0 : 2.1);
    } else if (vehicle === 'CREDITO') {
      setRateMv(1.75);
      setZeroInterest(false);
    } else {
      setRateMv(0);
      setInstallments(1);
    }
  };

  const handleRegisterExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 || !name.trim()) return;

    const { monthlyPayment, totalWithInterest } = calculateInstallmentPayment(amount, installments, effectiveRate);

    addCustomSpecialExpense({
      name: name.trim(),
      totalAmount: amount,
      installments,
      monthlyPayment,
      interestRateMv: effectiveRate,
      startMonth,
      totalWithInterest,
      remainingInstallments: installments,
    });

    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2800);
  };

  const handleConvertToGoalCajita = () => {
    if (amount <= 0 || !name.trim()) return;
    createCajita({
      name: name.trim(),
      cajitaType: 'GOAL',
      balance: 0,
      goalTarget: amount,
      annualYieldEa: 9.25,
      isActive: true,
    });
  };

  const nameInputId = useId();
  const amountInputId = useId();
  const rateInputId = useId();
  const dayInputId = useId();

  return (
    <section className="py-14 sm:py-16 border-b border-[var(--border-primary)] bg-[var(--stage-primary)] transition-colors duration-300">
      <div className="max-w-[1200px] mx-auto px-6 space-y-8">
        
        {/* Cabecera del Simulador */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Calculadora de compras y cuotas
              </span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] font-medium">
                Nu & Flujo de caja
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              Simula una compra antes de hacerla
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl mt-1 leading-relaxed">
              Calcula cómo impacta una compra en cuotas tu presupuesto mensual, revisa la fecha de corte en Nu y asegúrate de no comprometer tus <strong>$800.000 libres</strong>.
            </p>
          </div>

          {/* Selector de Presets Rápidos */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-mono text-[var(--text-tertiary)] mr-1">Montos frecuentes:</span>
            {[
              { label: '$350k (Mes)', val: 350000 },
              { label: '$500k (Evento)', val: 500000 },
              { label: '$1.000k (Viaje)', val: 1000000 },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                onClick={() => setAmountStr(p.val.toString())}
                className="text-xs font-mono px-3 py-1 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] hover:border-[var(--accent-blue)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── 1. Selector Visual de Categorías Personalizadas ── */}
        <div className="space-y-2">
          <label className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] block font-medium">
            Selecciona la categoría del gasto:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat)}
                  className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'bg-[var(--surface-card-bright)] border-[var(--accent-blue)] shadow-md scale-[1.02]'
                      : 'bg-[var(--surface-raised)] border-[var(--border-primary)] hover:border-[var(--border-active)] text-[var(--text-secondary)]'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center mb-2 ${
                    isSelected ? 'bg-[var(--accent-blue)] text-white' : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)]'
                  }`}>
                    {cat.icon}
                  </div>
                  <div>
                    <span className="text-xs font-semibold block text-[var(--text-primary)]">{cat.label}</span>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)]">ej. {formatCop(cat.defaultAmount)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── 2. Panel Principal Dividido: Parámetros (Izq) + Auditoría & Comparador (Der) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Formulario de Entrada */}
          <div className="lg:col-span-7 bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[26px] p-6 sm:p-8 space-y-6 shadow-sm">
            
            {/* Descripción y Monto */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor={nameInputId} className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2 font-medium">
                  Nombre / Comercio
                </label>
                <input
                  id={nameInputId}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="ej. Tienda, Vuelos, Tecnología"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] text-sm focus:border-[var(--accent-blue)] transition-colors"
                />
              </div>

              <div>
                <label htmlFor={amountInputId} className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2 font-medium">
                  Monto Total (COP)
                </label>
                <CopAmountInput
                  id={amountInputId}
                  value={amountStr}
                  onValueChange={setAmountStr}
                  placeholder="350.000"
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] text-sm focus:border-[var(--accent-blue)] transition-colors"
                />
              </div>
            </div>

            {/* Medio de Pago / Vehículo de Financiación */}
            <div className="space-y-2.5">
              <label className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                Medio de Pago
              </label>

              {/* Selector de tarjetas configuradas cuando hay >0 */}
              {cards.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {cards.map((c) => {
                    const isSelected = activeCard?.id === c.id && paymentVehicle === 'NU';
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveCard(c.id);
                          handleSelectVehicle('NU');
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] border-transparent'
                            : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:border-[var(--border-active)]'
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>{c.alias}</span>
                        <span className="text-[10px] opacity-75 font-mono">Corte {c.cutDay}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className={`grid gap-2 ${cards.length > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {cards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectVehicle('NU')}
                    className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                      paymentVehicle === 'NU'
                        ? 'bg-[var(--accent-blue-soft)] border-[var(--accent-blue)] text-[var(--accent-blue)] shadow-sm'
                        : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-[var(--accent-blue)]" />
                    <span className="text-xs font-semibold truncate max-w-full">{activeCard?.alias || 'Tarjeta'}</span>
                    <span className="text-[10px] font-mono opacity-80">Corte {cutDay} / Pago {payDay}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSelectVehicle('CREDITO')}
                  className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                    paymentVehicle === 'CREDITO'
                      ? 'bg-[var(--accent-blue-soft)] border-[var(--border-accent)] text-[var(--accent-blue)] shadow-sm'
                      : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Smartphone className="w-4 h-4 text-[var(--accent-blue)]" />
                  <span className="text-xs font-semibold">Otro Crédito</span>
                  <span className="text-[10px] font-mono">Cuotas con interés</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectVehicle('DEBITO')}
                  className={`p-3 rounded-xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                    paymentVehicle === 'DEBITO'
                      ? 'bg-[var(--accent-teal)]/20 border-[var(--accent-teal)] text-[var(--accent-teal)] shadow-sm'
                      : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Calendar className="w-4 h-4 text-[var(--accent-teal)]" />
                  <span className="text-xs font-semibold">Efectivo / Contado</span>
                  <span className="text-[10px] font-mono">Sin interés (0%)</span>
                </button>
              </div>
            </div>

            {/* Selector de Día de Compra según Corte de la Tarjeta */}
            {paymentVehicle === 'NU' && cards.length > 0 && (
              <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor={dayInputId} className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                    Día del mes de la compra:
                  </label>
                  <span className="text-xs font-mono font-bold text-[var(--accent-blue)] bg-[var(--accent-blue-soft)] px-2 py-0.5 rounded-md">
                    Día {purchaseDay}
                  </span>
                </div>
                
                <input
                  id={dayInputId}
                  type="range"
                  min="1"
                  max="31"
                  value={purchaseDay}
                  onChange={(e) => setPurchaseDay(parseInt(e.target.value) || 1)}
                  className="w-full accent-[var(--accent-blue)] cursor-pointer"
                />

                <div className="flex items-center justify-between text-[11px] font-mono pt-1 text-[var(--text-secondary)]">
                  <span>Día 1</span>
                  <span className="text-xs text-[var(--accent-blue)] font-bold">Corte día {cutDay}</span>
                  <span>Día 31</span>
                </div>

                <div className="mt-2 text-xs p-2.5 rounded-xl bg-[var(--surface-raised)] border border-[var(--border-primary)] flex items-start gap-2">
                  <Clock className="w-4 h-4 text-[var(--accent-blue)] shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-[var(--text-primary)]">{nuStatementTarget.statement}</span>
                    <span className="text-[var(--text-secondary)] block text-[11px]">
                      {nuStatementTarget.note}. Fecha límite de pago: <strong>{nuStatementTarget.payDate}</strong>.
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Selector de Cuotas (1, 3, 6, 12, 24) */}
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2 font-medium">
                Número de Cuotas
              </label>
              <div className="grid grid-cols-5 gap-2">
                {[1, 3, 6, 12, 24].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setInstallments(n)}
                    className={`py-2 rounded-xl text-xs font-semibold border transition-all ${
                      installments === n
                        ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] border-transparent shadow-sm'
                        : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)] hover:border-[var(--border-active)]'
                    }`}
                  >
                    {n === 1 ? '1 Cuota' : `${n} Cuotas`}
                  </button>
                ))}
              </div>
            </div>

            {/* Tasa y Mes de Inicio */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor={rateInputId} className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2 font-medium">
                  Tasa Mensual (M.V.)
                </label>
                <div className="flex gap-2">
                  {[0, 1.75, 2.1].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRateMv(r)}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-mono border transition-all ${
                        rateMv === r
                          ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-[var(--border-accent)]'
                          : 'bg-[var(--surface-sunken)] text-[var(--text-secondary)] border-[var(--border-primary)]'
                      }`}
                    >
                      {r}%
                    </button>
                  ))}
                  <input
                    id={rateInputId}
                    type="number"
                    step="0.1"
                    value={rateMv}
                    onChange={(e) => setRateMv(parseFloat(e.target.value) || 0)}
                    aria-label="Tasa personalizada Mes Vencido"
                    className="w-16 px-2 py-1.5 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-mono text-xs text-center"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] mb-2 font-medium">
                  Mes Primer Pago
                </label>
                <select
                  value={startMonth}
                  onChange={(e) => setStartMonth(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] text-xs font-mono"
                >
                  {[0, 1, 2, 3, 4, 5].map((offset) => {
                    const key = getMonthKeyFromDate(offset);
                    const label = getMonthLabelFromDate(offset);
                    const tag = offset === 0 ? ' (Mes actual)' : offset === 1 ? ' (Próximo mes)' : ` (En ${offset} meses)`;
                    return (
                      <option key={key} value={key}>
                        {label}{tag}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {paymentVehicle !== 'DEBITO' && installments > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextZero = !zeroInterest;
                      setZeroInterest(nextZero);
                      setRateMv(nextZero ? 0 : 2.1);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                      zeroInterest
                        ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)] text-[var(--accent-teal)]'
                        : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] text-[var(--text-secondary)]'
                    }`}
                  >
                    Sin interés (0%)
                  </button>
                )}
                {isSavedNotice && (
                  <span className="text-[var(--accent-teal)] text-xs flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    ¡Registrado en tu plan!
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleConvertToGoalCajita}
                  className="h-[42px] px-4 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-active)] active:scale-95 transition-all"
                >
                  Convertir en Cajita de Meta
                </button>
                <button
                  type="button"
                  onClick={handleRegisterExpense}
                  className="h-[42px] px-5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold hover:opacity-90 active:scale-95 transition-all flex items-center gap-2 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar al presupuesto</span>
                </button>
              </div>
            </div>

          </div>

          {/* ── 3. Panel de Resultados, Auditoría & Comparador Multi-Cuota (5 Columnas) ── */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Card Principal de Cuota Calculada */}
            <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[26px] p-6 space-y-5 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-primary)]">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[var(--text-secondary)] block font-medium">
                    Cuota Mensual Resultante
                  </span>
                  <div className="text-3xl font-bold tabular-nums text-[var(--text-primary)] mt-1 flex flex-wrap items-baseline gap-x-1.5">
                    <span>{formatCop(simulation.monthlyPayment)}</span>
                    <span className="text-xs text-[var(--text-secondary)] font-normal whitespace-nowrap">
                      {installments === 1 ? 'pago único' : `/mes · ${installments} cuotas`}
                    </span>
                  </div>
                </div>

                <div className="text-right tabular-nums">
                  <span className="text-[11px] text-[var(--text-secondary)] block">Total a pagar</span>
                  <span className="text-sm font-bold text-[var(--text-primary)]">
                    {formatCop(simulation.totalWithInterest)}
                  </span>
                  {simulation.totalInterestCost > 0 && (
                    <span className="text-[10px] text-[#F59E0B] block">
                      (+{formatCop(simulation.totalInterestCost)} interés)
                    </span>
                  )}
                </div>
              </div>

              {/* Veredicto de Viabilidad sobre 6-12 meses */}
              <div className={`p-4 rounded-2xl border ${
                simulation.verdict === 'VIABLE'
                  ? 'bg-[var(--accent-teal-soft)] border-[var(--accent-teal)]/30 text-[var(--accent-teal)]'
                  : simulation.verdict === 'VIABLE_WITH_ADJUSTMENT'
                  ? 'bg-[var(--accent-amber-soft)] border-[var(--accent-amber)]/35 text-[var(--accent-amber)]'
                  : 'bg-[var(--accent-rose-soft)] border-[var(--accent-rose)]/30 text-[var(--accent-rose)]'
              }`}>
                <div className="flex items-center gap-2 mb-1">
                  {simulation.verdict === 'VIABLE' ? (
                    <ShieldCheck className="w-4 h-4 text-[var(--accent-teal)]" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  <span className="text-xs font-bold uppercase tracking-wider">
                    {simulation.verdict === 'VIABLE'
                      ? 'Viable (12 meses sin déficit)'
                      : simulation.verdict === 'VIABLE_WITH_ADJUSTMENT'
                      ? 'Viable con ajuste'
                      : 'No viable (genera déficit)'}
                  </span>
                </div>

                <p className="text-xs text-[var(--text-primary)] leading-relaxed mt-1 tabular-nums">
                  {simulation.verdict === 'VIABLE'
                    ? `Incluso en tu mes más ajustado (${simulation.tightestMonthLabel}) te quedan +${formatCop(simulation.tightestMonthDelta)} sobre tu bolsillo meta. O ahorrándolo de contado lo compras en ${simulation.monthsToSaveCash} ${simulation.monthsToSaveCash === 1 ? 'mes' : 'meses'} sin intereses.`
                    : `En ${simulation.tightestMonthLabel} quedarías en ${formatCop(simulation.tightestMonthDelta)} tras cubrir fijos y bolsillo. Puedes diferir a más cuotas o convertirlo en Cajita de Meta (${simulation.monthsToSaveCash} ${simulation.monthsToSaveCash === 1 ? 'mes' : 'meses'} sin intereses).`}
                </p>

                <button
                  type="button"
                  onClick={handleConvertToGoalCajita}
                  className="mt-2.5 w-full sm:w-auto px-3.5 py-1.5 rounded-full bg-[var(--surface-raised)] border border-[var(--border-primary)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--border-active)] transition-all"
                >
                  Crear Cajita de Meta
                </button>
              </div>

              {/* Comparador de Opciones Lado a Lado (1, 3, 6, 12 Cuotas) */}
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)] block mb-2 font-medium">
                  Comparador Instantáneo: 1 vs 3 vs 6 vs 12 Cuotas
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {comparisons.map((c) => (
                    <button
                      key={c.cuotas}
                      type="button"
                      onClick={() => setInstallments(c.cuotas)}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        installments === c.cuotas
                          ? 'bg-[var(--surface-card-bright)] border-[var(--accent-blue)] ring-1 ring-[var(--accent-blue)]'
                          : 'bg-[var(--surface-sunken)] border-[var(--border-primary)] hover:border-[var(--border-active)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-bold text-[var(--text-primary)]">{c.cuotas === 1 ? '1 Cuota' : `${c.cuotas} Cuotas`}</span>
                        {c.interest === 0 && <span className="text-[9px] font-mono text-[var(--accent-teal)]">0% int</span>}
                      </div>
                      <span className="text-xs font-mono font-semibold text-[var(--text-primary)] block">
                        {formatCop(c.monthly)}/m
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-tertiary)] block">
                        Total: {formatCop(c.total)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Botón para alternar tabla de amortización detallada */}
              <button
                type="button"
                onClick={() => setShowAmortization(!showAmortization)}
                className="w-full py-2.5 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] hover:border-[var(--border-active)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-2 transition-all"
              >
                <Layers className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                <span>{showAmortization ? 'Ocultar Amortización' : 'Ver Tabla de Amortización Mes a Mes'}</span>
              </button>

            </div>

            {/* Tabla de Amortización Expandible */}
            {showAmortization && (
              <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-5 space-y-3 shadow-sm animate-in fade-in duration-300">
                <div className="flex items-center justify-between text-xs font-mono text-[var(--text-secondary)] pb-2 border-b border-[var(--border-primary)]">
                  <span>Mes / Cuota</span>
                  <span>Abono / Interés</span>
                  <span>Cuota Total</span>
                </div>

                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {Array.from({ length: installments }).map((_, idx) => {
                    const cuotaNum = idx + 1;
                    const monthlyInterest = effectiveRate > 0 ? (amount / installments) * (effectiveRate / 100) : 0;
                    const principal = amount / installments;
                    return (
                      <div key={cuotaNum} className="flex items-center justify-between text-xs tabular-nums p-2 rounded-lg bg-[var(--surface-sunken)]">
                        <div>
                          <span className="font-semibold text-[var(--text-primary)] block">Cuota {cuotaNum} de {installments}</span>
                          <span className="text-[10px] text-[var(--text-tertiary)]">Cap: {formatCop(principal)}</span>
                        </div>
                        <div className="text-center">
                          <span className="text-[11px] text-[var(--text-secondary)] block">
                            {effectiveRate > 0 ? `+${formatCop(monthlyInterest)} int` : '0% int'}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-[var(--text-primary)] block">
                            {formatCop(simulation.monthlyPayment)}
                          </span>
                          <span className={`text-[9px] font-semibold ${simulation.verdict === 'VIABLE' ? 'text-[var(--accent-teal)]' : 'text-[var(--accent-amber)]'}`}>
                            {simulation.verdict === 'VIABLE' ? 'Viable' : 'Ajustar'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Gastos Personalizados ya Registrados */}
            {state.customSpecialExpenses.length > 0 && (
              <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-5 space-y-3">
                <h4 className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                  Gastos Adicionales Registrados ({state.customSpecialExpenses.length})
                </h4>
                <div className="space-y-2">
                  {state.customSpecialExpenses.map((exp) => (
                    <div key={exp.id} className="flex items-center justify-between p-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)]">
                      <div>
                        <span className="text-xs font-semibold text-[var(--text-primary)] block">{exp.name}</span>
                        <span className="text-[10px] font-mono text-[var(--text-secondary)]">
                          {formatCop(exp.monthlyPayment)}/m • {exp.installments} {exp.installments === 1 ? 'cuota' : 'cuotas'} ·{' '}
                          {exp.startMonth === 'CURRENT' ? 'Este mes' : exp.startMonth}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteCustomSpecialExpense(exp.id)}
                        className="text-[var(--text-tertiary)] hover:text-[var(--accent-rose)] transition-colors p-1"
                        title="Eliminar gasto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

        </div>

      </div>
    </section>
  );
}