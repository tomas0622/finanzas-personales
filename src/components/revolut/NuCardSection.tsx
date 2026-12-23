'use client';

import React, { useState } from 'react';
import { useFinance } from '@/context/FinanceContext';
import {
  calculateInstallmentPayment,
  formatCop,
  getConsolidatedCards,
  getRemainingInstallmentsCount,
} from '@/domain/financialEngine';
import { Calendar, Clock, Layers, CreditCard, Plus, X } from 'lucide-react';

export function NuCardSection() {
  const { state, setActiveCard, addCardPurchase } = useFinance();
  const cards = getConsolidatedCards(state);
  const activeCard = cards.find((c) => c.id === state.activeCardId) || cards[0];

  const [showAddPurchase, setShowAddPurchase] = useState(false);
  const [merchant, setMerchant] = useState('');
  const [purchaseAmount, setPurchaseAmount] = useState('');
  const [installments, setInstallments] = useState('3');
  const [rateMv, setRateMv] = useState('2.1');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);

  if (cards.length === 0 || !activeCard) {
    return (
      <section className="py-8 bg-[var(--surface-base)]">
        <div className="max-w-[900px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-secondary)]">
            <CreditCard className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">
            No tienes tarjetas de crédito registradas
          </h3>
          <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
            Si manejas tus finanzas solo con débito o efectivo, no necesitas agregar tarjetas. Si tienes una, toca <strong>&quot;Agregar banco&quot;</strong> en el carrusel para controlar su corte y cuotas.
          </p>
        </div>
      </section>
    );
  }

  const statements = activeCard.statements || [];
  const purchases = activeCard.purchases || [];
  const totalCardDebt = activeCard.totalDebt ?? purchases.reduce((acc, p) => acc + p.remainingBalance, 0);
  const totalMonthlyCuotas = purchases.reduce((acc, p) => acc + p.monthlyAmount, 0);

  return (
    <section className="py-6 sm:py-8 bg-[var(--surface-base)]">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 space-y-7">
        {/* Selector de tarjetas si hay más de 1 */}
        {cards.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {cards.map((c) => {
              const isSelected = c.id === activeCard.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCard(c.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] border-transparent'
                      : 'bg-[var(--surface-raised)] text-[var(--text-secondary)] border-[var(--border-primary)]'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>{c.alias}</span>
                  <span className="text-[10px] opacity-75 font-mono">•••• {c.last4}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Cabecera de la tarjeta seleccionada */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Tarjeta de Crédito
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border border-[var(--border-accent)] font-medium">
                {activeCard.bankName}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Extractos y compras diferidas — {activeCard.alias}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Corte día {activeCard.cutDay} · Límite de pago día {activeCard.payDay} · Terminación •••• {activeCard.last4}
            </p>
          </div>

          <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] px-4 py-2.5 text-left sm:text-right shadow-sm">
            <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] block font-mono">
              Deuda Total {activeCard.alias}
            </span>
            <span className="text-lg font-mono font-bold text-[var(--text-primary)] tabular-nums">
              {formatCop(totalCardDebt)}
            </span>
          </div>
        </div>

        {/* Regla de Corte dinámica */}
        <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[22px] p-5 space-y-4 shadow-sm">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
            <h3 className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-semibold">
              Regla de corte y pago de {activeCard.alias}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-[var(--surface-sunken)] border border-[var(--border-primary)] rounded-2xl p-4">
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-amber)]" />
                <span>Día {activeCard.cutDay}: Día de Corte</span>
              </div>
              <p className="text-[var(--text-secondary)] text-[11px] leading-relaxed">
                Compras realizadas hasta el día {activeCard.cutDay} entran al extracto que pagas el día {activeCard.payDay} del próximo ciclo.
              </p>
            </div>

            <div className="bg-[var(--surface-sunken)] border border-[var(--border-primary)] rounded-2xl p-4">
              <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-teal)]" />
                <span>Día {activeCard.payDay}: Límite de Pago</span>
              </div>
              <p className="text-[var(--text-secondary)] text-[11px] leading-relaxed">
                Compras a partir del día {activeCard.cutDay + 1} pasan al corte siguiente (hasta ~45 días libres si van a 1 cuota).
              </p>
            </div>
          </div>
        </div>

        {/* Próximos Extractos */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--text-secondary)]" />
              Calendario de Pagos ({statements.length})
            </h3>
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              Pago mínimo mes actual: {formatCop(activeCard.minimumPayment)}
            </span>
          </div>

          {statements.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-dashed border-[var(--border-primary)] text-xs text-[var(--text-tertiary)] text-center">
              Esta tarjeta no tiene extractos históricos cargados. Puedes editar su pago mínimo desde la tarjeta en el carrusel.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {statements.map((st, idx) => (
                <div
                  key={idx}
                  className={`bg-[var(--surface-raised)] border rounded-2xl p-3.5 flex flex-col justify-between shadow-sm ${
                    idx === 0 ? 'border-[var(--accent-teal)]/40' : 'border-[var(--border-primary)]'
                  }`}
                >
                  <div>
                    <span className="text-[11px] font-semibold text-[var(--text-primary)] block">
                      {st.monthName}
                    </span>
                    <span className="text-[10px] text-[var(--text-tertiary)] block mt-0.5">
                      {st.cutDate}
                    </span>
                  </div>
                  <div className="mt-3 pt-2 border-t border-[var(--border-primary)]">
                    <span className="text-xs font-mono font-bold text-[var(--text-primary)] block tabular-nums">
                      {formatCop(st.minimumPayment)}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)] block">
                      {st.isEstimated ? 'Proyectado' : 'Facturado'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Compras en Cuotas Activas */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--text-secondary)]" />
                Compras en Cuotas Activas ({purchases.length})
              </h3>
              <span className="text-xs font-mono text-[var(--text-secondary)]">
                Suma cuotas: {formatCop(totalMonthlyCuotas)}/mes
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddPurchase((prev) => !prev)}
              className="min-h-[38px] px-3.5 rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
            >
              {showAddPurchase ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{showAddPurchase ? 'Cerrar' : 'Agregar compra a cuotas'}</span>
            </button>
          </div>

          {showAddPurchase && (() => {
            const amtNum = Math.max(0, Number(purchaseAmount) || 0);
            const instNum = Math.max(1, Math.min(48, Number(installments) || 1));
            const rateNum = Math.max(0, Number(rateMv) || 0);
            const preview = calculateInstallmentPayment(amtNum, instNum, rateNum);
            const dayOfMonth = Number(purchaseDate.split('-')[2] || 1);
            const entersCurrentCut = dayOfMonth <= activeCard.cutDay;

            const handleCreatePurchase = (e: React.FormEvent) => {
              e.preventDefault();
              if (!merchant.trim() || amtNum <= 0) return;
              addCardPurchase(activeCard.id, {
                merchant: merchant.trim(),
                currentInstallment: 1,
                totalInstallments: instNum,
                interestRateMv: rateNum,
                monthlyAmount: preview.monthlyPayment,
                remainingBalance: amtNum,
              });
              setMerchant('');
              setPurchaseAmount('');
              setShowAddPurchase(false);
            };

            return (
              <form
                onSubmit={handleCreatePurchase}
                className="bg-[var(--surface-raised)] border border-[var(--border-accent)] rounded-[22px] p-4 sm:p-5 space-y-3 shadow-sm"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  <input
                    type="text"
                    value={merchant}
                    onChange={(e) => setMerchant(e.target.value)}
                    placeholder="Comercio (ej. MercadoLibre)"
                    className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs text-[var(--text-primary)] lg:col-span-2"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    value={purchaseAmount}
                    onChange={(e) => setPurchaseAmount(e.target.value)}
                    placeholder="Monto total COP"
                    className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={48}
                    value={installments}
                    onChange={(e) => setInstallments(e.target.value)}
                    placeholder="Cuotas"
                    title="Número de cuotas"
                    className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={rateMv}
                    onChange={(e) => setRateMv(e.target.value)}
                    placeholder="Tasa % M.V."
                    title="Tasa mensual vencida (%)"
                    className="min-h-[42px] px-3 rounded-xl bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-base sm:text-xs font-mono text-[var(--text-primary)]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-[var(--text-secondary)]">
                    <label className="flex items-center gap-1.5">
                      <span>Fecha:</span>
                      <input
                        type="date"
                        value={purchaseDate}
                        onChange={(e) => setPurchaseDate(e.target.value)}
                        className="px-2 py-1 rounded-lg bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)]"
                      />
                    </label>
                    <span>
                      Cuota aprox: <strong className="text-[var(--text-primary)]">{formatCop(preview.monthlyPayment)}/mes</strong>
                    </span>
                    <span className={entersCurrentCut ? 'text-[var(--accent-amber)]' : 'text-[var(--accent-teal)]'}>
                      {entersCurrentCut
                        ? `Entra al corte día ${activeCard.cutDay}`
                        : `Pasa al siguiente corte (día > ${activeCard.cutDay})`}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={!merchant.trim() || amtNum <= 0}
                    className="min-h-[40px] px-4 rounded-xl bg-[var(--accent-blue)] text-white text-xs font-semibold disabled:opacity-40"
                  >
                    Guardar en {activeCard.alias}
                  </button>
                </div>
              </form>
            );
          })()}

          {purchases.length === 0 ? (
            <div className="p-4 rounded-2xl bg-[var(--surface-sunken)] border border-dashed border-[var(--border-primary)] text-xs text-[var(--text-tertiary)] text-center">
              No tienes compras diferidas registradas en {activeCard.alias}.
            </div>
          ) : (
            <div className="space-y-2.5">
              {purchases.map((p) => {
                const remainingMonths = getRemainingInstallmentsCount(p);
                const isOneShot = p.totalInstallments === 1 && p.remainingBalance > 0;
                return (
                  <div
                    key={p.id}
                    className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] p-4 flex items-center justify-between gap-3 shadow-sm"
                  >
                    <div>
                      <span className="text-sm font-semibold text-[var(--text-primary)] block">{p.merchant}</span>
                      <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                        {isOneShot
                          ? 'Consumo 1 cuota · Próximo corte'
                          : `Cuota ${p.currentInstallment} de ${p.totalInstallments} · ${remainingMonths === 1 ? 'Resta 1 mes' : `Restan ${remainingMonths} meses`} · ${
                              p.interestRateMv === 0 ? '0% M.V.' : `~${p.interestRateMv}% M.V.`
                            }`}
                      </span>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <span className="text-sm font-bold text-[var(--text-primary)] block">
                        {isOneShot ? 'Pago único · Próximo corte' : `${formatCop(p.monthlyAmount)}/mes`}
                      </span>
                      <span className="text-[11px] text-[var(--text-tertiary)] block">
                        Saldo: {formatCop(p.remainingBalance)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
