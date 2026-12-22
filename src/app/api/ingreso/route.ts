import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifySyncAuth, readCloudState, writeCloudState } from '@/lib/cloudStore';
import { INITIAL_FINANCIAL_STATE } from '@/data/seedData';
import { IncomeEntry } from '@/types/finance';

export const dynamic = 'force-dynamic';

const IncomingIncomeSchema = z
  .object({
    amount: z.union([z.number(), z.string()]).optional(),
    monto: z.union([z.number(), z.string()]).optional(),
    description: z.string().optional(),
    desc: z.string().optional(),
    concepto: z.string().optional(),
    category: z.enum(['SALARY', 'OVERTIME', 'REIMBURSEMENT', 'YIELD', 'OTHER']).optional(),
    status: z.enum(['RECEIVED', 'PENDING']).optional(),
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
    const parsed = IncomingIncomeSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Cuerpo JSON inválido.' }, { status: 400 });
    }

    const d = parsed.data;
    const amount = parseFlexibleAmount(d.amount ?? d.monto);
    if (Number.isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { ok: false, error: 'El monto ("amount" o "monto") debe ser mayor a 0.' },
        { status: 400 }
      );
    }

    const description = (d.description || d.desc || d.concepto || '').trim() || 'Ingreso registrado';
    const bogotaDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());

    const envelope = await readCloudState();
    const currentState = envelope?.state || {
      ...INITIAL_FINANCIAL_STATE,
      isBlankStart: true,
      isDemoSeed: false,
      targetMonthlyBuffer: 0,
      incomes: { salary: 0, savingsNov: 0, primaDic: 0, extras: 0 },
      fixedExpenses: [],
      pocketExpenses: [],
      incomeEntries: [],
      customSpecialExpenses: [],
      customDebts: [],
      cards: [],
      nuStatements: [],
      nuCreditPurchases: [],
    };

    const newEntry: IncomeEntry = {
      id: `inc-api-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      description,
      amount: Math.round(amount),
      date: bogotaDate,
      category: d.category || 'OTHER',
      status: d.status || 'RECEIVED',
    };

    const updatedState = {
      ...currentState,
      incomeEntries: [newEntry, ...(currentState.incomeEntries || [])],
    };

    const saved = await writeCloudState(updatedState);

    return NextResponse.json({
      ok: true,
      added: newEntry,
      updatedAt: saved.updatedAt,
      incomeCount: updatedState.incomeEntries.length,
    });
  } catch (err) {
    console.error('Error registrando ingreso:', err);
    return NextResponse.json({ ok: false, error: 'Error interno al guardar el ingreso.' }, { status: 500 });
  }
}
