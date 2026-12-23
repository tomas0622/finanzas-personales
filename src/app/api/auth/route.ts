import { NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifyAccessPin,
  verifySessionCookie,
} from '@/lib/cloudStore';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const authenticated = verifySessionCookie(req);
  const serverPinRequired = Boolean(process.env.FINANZAS_ACCESS_PIN);
  return NextResponse.json({
    ok: true,
    authenticated,
    serverPinRequired,
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { pin?: string };
    const pin = (body?.pin || '').trim();
    if (!pin || pin.length < 4) {
      return NextResponse.json(
        { ok: false, error: 'Ingresa un PIN de al menos 4 dígitos.' },
        { status: 400 }
      );
    }

    const check = verifyAccessPin(pin);
    if (!check.ok) {
      return NextResponse.json(
        { ok: false, error: 'PIN incorrecto.' },
        { status: 401 }
      );
    }

    const token = createSessionToken();
    const res = NextResponse.json({
      ok: true,
      authenticated: true,
      serverPinConfigured: check.serverPinConfigured,
    });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: 'Solicitud inválida.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
