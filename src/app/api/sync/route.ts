import { NextResponse } from 'next/server';
import { verifySyncAuth, verifySessionCookie, readCloudState, writeCloudState } from '@/lib/cloudStore';
import { FinancialState } from '@/types/finance';

export const dynamic = 'force-dynamic';

function isAuthorizedForSync(req: Request): boolean {
  if (!verifySyncAuth(req)) return false;
  if (process.env.FINANZAS_ACCESS_PIN && !verifySessionCookie(req)) return false;
  return true;
}

export async function GET(req: Request) {
  if (!isAuthorizedForSync(req)) {
    return NextResponse.json({ ok: false, error: 'Sesión o token de sincronización inválido.' }, { status: 401 });
  }

  try {
    const envelope = await readCloudState();
    return NextResponse.json({
      ok: true,
      state: envelope?.state ?? null,
      updatedAt: envelope?.updatedAt ?? null,
    });
  } catch (err) {
    console.error('Error leyendo estado en la nube:', err);
    return NextResponse.json({ ok: false, error: 'No se pudo leer la nube.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isAuthorizedForSync(req)) {
    return NextResponse.json({ ok: false, error: 'Sesión o token de sincronización inválido.' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { state?: FinancialState };
    if (!body?.state || typeof body.state !== 'object' || !body.state.incomes) {
      return NextResponse.json({ ok: false, error: 'Payload de estado inválido.' }, { status: 400 });
    }

    const envelope = await writeCloudState(body.state);
    return NextResponse.json({
      ok: true,
      updatedAt: envelope.updatedAt,
    });
  } catch (err) {
    console.error('Error guardando estado en la nube:', err);
    return NextResponse.json({ ok: false, error: 'No se pudo guardar en la nube.' }, { status: 500 });
  }
}
