'use client';

import React from 'react';
import { useFinance } from '@/context/FinanceContext';
import { formatCop } from '@/domain/financialEngine';
import { Calendar, Clock, Layers, Sparkles, CheckCircle2 } from 'lucide-react';

export function NuCardSection() {
  const { state, setSpecialExpenseNovMode } = useFinance();
  const { nuStatements, nuCreditPurchases, specialExpenseNovMode } = state;

  const totalNuDebt = nuCreditPurchases.reduce((acc, p) => acc + p.remainingBalance, 0);
  const totalMonthlyNuCuotas = nuCreditPurchases.reduce((acc, p) => acc + p.monthlyAmount, 0);

  return (
    <section className="py-12 border-b border-[var(--border-primary)] bg-[var(--surface-base)]">
      <div className="max-w-[1200px] mx-auto px-6 space-y-10">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-medium">
                Tarjeta de Crédito
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#820ad1]/20 text-[#a855f7] border border-[#820ad1]/40 font-medium">
                Nu Colombia
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              Extractos y compras diferidas en Nu
            </h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl mt-1">
              Controla las fechas de corte (día 15), límites de pago (día 4) y la proyección de cuotas de tus compras diferidas.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[18px] px-4 py-2.5 text-right shadow-sm">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] block font-mono">
                Deuda Total Diferida Nu
              </span>
              <span className="text-lg font-mono font-bold text-[var(--text-primary)]">
                {formatCop(totalNuDebt)}
              </span>
            </div>
          </div>
        </div>

        {/* Regla de Corte & Simulador Rápido */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          
          {/* Explicación de Corte & Pago */}
          <div className="lg:col-span-6 bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-6 sm:p-7 space-y-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Calendar className="w-4 h-4 text-[var(--text-secondary)]" />
                <h3 className="text-xs uppercase font-mono tracking-wider text-[var(--text-secondary)] font-semibold">
                  Fechas clave: Corte y pago de tu tarjeta
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-[var(--surface-sunken)] border border-[var(--border-primary)] rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                    <span>Día 15: Día de Corte</span>
                  </div>
                  <p className="text-[var(--text-secondary)] text-[11px] leading-relaxed">
                    Compras realizadas hasta el día 15 entran al extracto que se cancela ese mismo fin de mes / primeros días del mes siguiente.
                  </p>
                </div>

                <div className="bg-[var(--surface-sunken)] border border-[var(--border-primary)] rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-[var(--text-primary)] font-semibold mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#00A87E]" />
                    <span>Día 4: Límite de Pago</span>
                  </div>
                  <p className="text-[var(--text-secondary)] text-[11px] leading-relaxed">
                    Compras a partir del día 16 tienen <strong>hasta 45 días libres</strong> de interés si van a 1 cuota, facturándose al mes posterior.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[var(--surface-sunken)] text-[11px] text-[var(--text-secondary)] font-mono flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#820ad1]" />
              <span>Corte vigente: 15 de Noviembre | Pago límite: 4 de Diciembre</span>
            </div>
          </div>

          {/* Selector de Comparación Gasto $350k Inicial */}
          <div className="lg:col-span-6 bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] p-6 sm:p-7 space-y-4 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#820ad1]" />
                  <span className="text-xs uppercase font-mono tracking-wider text-[var(--text-primary)] font-semibold">
                    Simulación: Gasto de $350.000 en Noviembre
                  </span>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)] mb-4">
                Elige cómo amortizar este rubro para ver su impacto directo en tus $800.000 libres:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Opción 1: Contado */}
                <button
                  type="button"
                  onClick={() => setSpecialExpenseNovMode(1)}
                  className={`p-3.5 rounded-2xl text-left border transition-all ${
                    specialExpenseNovMode === 1
                      ? 'bg-[var(--surface-sunken)] border-[var(--text-primary)] shadow-md'
                      : 'bg-[var(--surface-sunken)]/60 border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--border-active)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      1 Cuota Contado (Nov)
                    </span>
                    {specialExpenseNovMode === 1 ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-[var(--border-primary)]" />
                    )}
                  </div>
                  <div className="text-sm font-mono font-bold text-[var(--text-primary)] mb-1">
                    $350.000 de contado
                  </div>
                  <p className="text-[11px] text-[#F59E0B] leading-tight">
                    Noviembre queda en $740.730 libres (-$59k de la meta). Nu Enero queda en base $682k.
                  </p>
                </button>

                {/* Opción 2: 3 Cuotas Nu */}
                <button
                  type="button"
                  onClick={() => setSpecialExpenseNovMode(3)}
                  className={`p-3.5 rounded-2xl text-left border transition-all ${
                    specialExpenseNovMode === 3
                      ? 'bg-[var(--surface-sunken)] border-[#820ad1] shadow-md'
                      : 'bg-[var(--surface-sunken)]/60 border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--border-active)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-[#820ad1]">
                      Diferido a 3 Cuotas en Nu
                    </span>
                    {specialExpenseNovMode === 3 ? (
                      <CheckCircle2 className="w-4 h-4 text-[#820ad1]" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border border-[var(--border-primary)]" />
                    )}
                  </div>
                  <div className="text-sm font-mono font-bold text-[var(--text-primary)] mb-1">
                    3 x ~$121.500/mes
                  </div>
                  <p className="text-[11px] text-[#00A87E] leading-tight">
                    Noviembre queda en $1.090.730 libres (+$290k holgura). Entra a Enero cubierta por la Prima.
                  </p>
                </button>
              </div>
            </div>

            <p className="text-[11px] text-[var(--text-tertiary)] font-mono">
              Para simular otros montos, tasas y plazos, usa el <strong>Simulador Personalizable</strong> abajo.
            </p>
          </div>

        </div>

        {/* Próximos Extractos Nu Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--text-secondary)]" />
              Calendario de Pagos Mínimos Exigidos
            </h3>
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              Extractos Facturados vs Estimados
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {nuStatements.map((st, idx) => {
              const isEnero2027 = st.monthName.includes('Enero');
              const adjustedAmount = (isEnero2027 && specialExpenseNovMode === 3)
                ? st.minimumPayment + 121500
                : st.minimumPayment;

              return (
                <div
                  key={idx}
                  className={`bg-[var(--surface-raised)] border rounded-2xl p-3.5 flex flex-col justify-between transition-all shadow-sm ${
                    idx === 0
                      ? 'border-[#00A87E]/50 bg-[#00A87E]/5'
                      : idx === 1
                      ? 'border-[#820ad1]/40'
                      : 'border-[var(--border-primary)]'
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[var(--text-secondary)] block">
                      {st.monthName.split(' ')[0]}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-primary)] block">
                      {st.monthName.split(' ')[1]}
                    </span>
                    <span className="text-[10px] text-[var(--text-tertiary)] block mt-1 leading-tight">
                      {st.cutDate}
                    </span>
                  </div>

                  <div className="mt-3 pt-2 border-t border-[var(--border-primary)]">
                    <span className="text-xs font-mono font-bold text-[var(--text-primary)] block">
                      {formatCop(adjustedAmount)}
                    </span>
                    <span className={`text-[9px] font-mono block ${idx === 0 ? 'text-[#00A87E]' : 'text-[var(--text-tertiary)]'}`}>
                      {idx === 0 ? 'Facturado' : 'Proyectado'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compras en Cuotas Activas Table */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--text-secondary)]" />
              Desglose de Compras en Cuotas Activas ({nuCreditPurchases.length})
            </h3>
            <span className="text-xs font-mono text-[var(--text-secondary)]">
              Suma de cuotas: {formatCop(totalMonthlyNuCuotas)}/mes
            </span>
          </div>

          {/* MÓVIL: Tarjetas de Compras en Cuotas */}
          <div className="md:hidden space-y-3">
            {nuCreditPurchases.map((p) => {
              const remainingMonths = p.totalInstallments - p.currentInstallment + 1;
              return (
                <div
                  key={p.id}
                  className="bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[20px] p-4 space-y-2.5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold text-[var(--text-primary)] block">{p.merchant}</span>
                      <span className="text-[11px] font-mono text-[var(--text-secondary)]">
                        Cuota {p.currentInstallment} de {p.totalInstallments} · Restan {remainingMonths}m
                      </span>
                    </div>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-secondary)]">
                      {p.interestRateMv === 0 ? '0% M.V.' : `~${p.interestRateMv}% M.V.`}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-primary)] text-xs font-mono tabular-nums">
                    <div>
                      <span className="text-[var(--text-tertiary)] block text-[10px]">Cuota mes</span>
                      <span className="font-semibold text-[var(--text-primary)]">{formatCop(p.monthlyAmount)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[var(--text-tertiary)] block text-[10px]">Saldo restante</span>
                      <span className="font-bold text-[var(--text-primary)]">{formatCop(p.remainingBalance)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ESCRITORIO: Tabla */}
          <div className="hidden md:block bg-[var(--surface-raised)] border border-[var(--border-primary)] rounded-[24px] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] bg-[var(--surface-sunken)] text-[var(--text-secondary)] font-mono text-[10px] uppercase tracking-wider">
                    <th className="py-3 px-4">Comercio</th>
                    <th className="py-3 px-4 text-center">Cuota Actual</th>
                    <th className="py-3 px-4 text-center">Meses Restantes</th>
                    <th className="py-3 px-4 text-center">Tasa M.V.</th>
                    <th className="py-3 px-4 text-right">Cuota Mensual</th>
                    <th className="py-3 px-4 text-right">Saldo Restante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-primary)]">
                  {nuCreditPurchases.map((p) => {
                    const remainingMonths = p.totalInstallments - p.currentInstallment + 1;
                    return (
                      <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-medium text-[var(--text-primary)] block">{p.merchant}</span>
                          <span className="text-[10px] text-[var(--text-tertiary)] font-mono">
                            Plan: {p.totalInstallments} cuotas
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          <span className="px-2 py-0.5 rounded-full bg-[var(--surface-sunken)] border border-[var(--border-primary)] text-[var(--text-primary)] font-medium text-[11px]">
                            {p.currentInstallment} de {p.totalInstallments}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-[var(--text-secondary)]">
                          {remainingMonths} meses
                        </td>
                        <td className="py-3 px-4 text-center font-mono">
                          {p.interestRateMv === 0 ? (
                            <span className="text-[#00A87E] font-medium">0% M.V.</span>
                          ) : (
                            <span className="text-[#F59E0B] font-medium">~{p.interestRateMv}% M.V.</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-medium text-[var(--text-primary)]">
                          {formatCop(p.monthlyAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[var(--text-primary)]">
                          {formatCop(p.remainingBalance)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
