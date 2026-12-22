import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifySyncAuth, readCloudState, writeCloudState } from '@/lib/cloudStore';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { PocketExpense } from '@/types/finance';

export const dynamic = 'force-dynamic';

const IncomingExpenseSchema = z
  .object({
    amount: z.union([z.number(), z.string()]).optional(),
    monto: z.union([z.number(), z.string()]).optional(),
    gasto: z.union([z.number(), z.string()]).optional(),
    description: z.string().optional(),
    desc: z.string().optional(),
    concepto: z.string().optional(),
    comercio: z.string().optional(),
    cardName: z.string().optional(),
    tarjeta: z.string().optional(),
    isReimbursable: z.boolean().optional(),
    source: z.enum(['MANUAL', 'APPLE_PAY', 'EXTRACTO']).optional(),
  })
  .passthrough();

function parseFlexibleAmount(raw: number | string | undefined): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw !== 'string') return NaN;
  const cleaned = raw.replace(/[^0-9.,-]/g, '').replace(/\./g, '').replace(',', '.');
  return parseFloat(cleaned);
}

export async function POST(req: Request) {
  if (!verifySyncAuth(req)) {
    return NextResponse.json(
      { ok: false, error: 'Token inválido. Configura Authorization: Bearer <FINANZAS_SYNC_TOKEN>.' },
      { status: 401 }
    );
  }

  try {
    const rawBody = await req.json();
    const parsed = IncomingExpenseSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Cuerpo JSON inválido.' }, { status: 400 });
    }

    const d = parsed.data;
    const amount = parseFlexibleAmount(d.amount ?? d.monto ?? d.gasto);
    if (Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { ok: false, error: 'El monto ("amount" o "monto") debe ser mayor a 0.' },
        { status: 400 }
      );
    }

    const roundedAmount = Math.round(amount);
    const description =
      (d.description || d.desc || d.concepto || d.comercio || '').trim() || 'Gasto Apple Pay / Atajo';
    const cardName = (d.cardName || d.tarjeta || '').trim();

    const envelope = await readCloudState();
    const currentState = envelope?.state || {
      ...INITIAL_FINANCIAL_STATE,
      isBlankStart: true,
      isDemoSeed: false,
      targetMonthlyBuffer: 0,
      incomes: { salary: 0, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [],
      pocketExpenses: [],
      customSpecialExpenses: [],
      customDebts: [],
      cards: [],
      nuStatements: [],
      nuCreditPurchases: [],
    };

    const bogotaDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    // 1. Enrutamiento por tarjeta (si cardName coincide con alguna tarjeta configurada, suma a su saldo y próximo corte)
    let routedCardAlias: string | null = null;
    const updatedCards = (currentState.cards || []).map((c) => {
      if (!cardName) return c;
      const needle = cardName.toLowerCase();
      const matchesCard =
        c.alias.toLowerCase().includes(needle) ||
        c.bankName.toLowerCase().includes(needle) ||
        c.bankId.toLowerCase() === needle;

      if (!matchesCard) return c;
      routedCardAlias = c.alias;

      const stmts = [...(c.statements || [])];
      if (stmts.length >= 2) {
        stmts[1] = {
          ...stmts[1],
          minimumPayment: (stmts[1].minimumPayment || 0) + roundedAmount,
        };
      } else if (stmts.length === 1) {
        stmts.push({
          monthName: 'Próximo Mes',
          cutDate: `Corte día ${c.cutDay}`,
          payDate: `Pago día ${c.payDay}`,
          minimumPayment: roundedAmount,
          isEstimated: true,
        });
      }

      return {
        ...c,
        totalDebt: (c.totalDebt || 0) + roundedAmount,
        statements: stmts,
      };
    });

    // 2. Reglas de autoclasificación por comercio: evitar doble descuento si ya pertenece a un gasto fijo
    const lowerDesc = description.toLowerCase();
    const matchedRule = (currentState.merchantRules || []).find(
      (r) => r.keyword.trim() && lowerDesc.includes(r.keyword.trim().toLowerCase())
    );

    let updatedFixed = currentState.fixedExpenses || [];
    let classifiedAs: 'FIXED' | 'POCKET' = 'POCKET';
    let updatedPocket = currentState.pocketExpenses || [];

    if (matchedRule && matchedRule.targetType === 'FIXED' && matchedRule.fixedExpenseId) {
      classifiedAs = 'FIXED';
      updatedFixed = updatedFixed.map((f) =>
        f.id === matchedRule.fixedExpenseId ? { ...f, isPaid: true } : f
      );
    } else {
      const newExpense: PocketExpense = {
        id: `pocket-api-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description,
        amount: roundedAmount,
        date: bogotaDate,
        source: d.source || 'APPLE_PAY',
        cardName: cardName || undefined,
        isReimbursable: Boolean(d.isReimbursable),
      };
      updatedPocket = [newExpense, ...updatedPocket];
    }

    const updatedState = {
      ...currentState,
      cards: updatedCards,
      fixedExpenses: updatedFixed,
      pocketExpenses: updatedPocket,
    };

    const saved = await writeCloudState(updatedState);

    return NextResponse.json({
      ok: true,
      classifiedAs,
      routedCard: routedCardAlias,
      amount: roundedAmount,
      description,
      updatedAt: saved.updatedAt,
      pocketCount: updatedPocket.length,
    });
  } catch (err) {
    console.error('Error registrando gasto silencioso:', err);
    return NextResponse.json({ ok: false, error: 'Error interno al guardar el gasto.' }, { status: 500 });
  }
}
