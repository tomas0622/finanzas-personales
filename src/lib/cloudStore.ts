import crypto from 'crypto';
import { get, put } from '@vercel/blob';
import { FinancialState } from '@/types/finance';

const STATE_BLOB_PATH = 'finanzas/state.json';

export interface CloudStateEnvelope {
  state: FinancialState;
  updatedAt: string;
}

export const SESSION_COOKIE_NAME = 'finanzas_session';

function getSessionSecret(): string {
  return process.env.FINANZAS_SYNC_TOKEN || process.env.FINANZAS_ACCESS_PIN || 'local-dev-secret';
}

export function createSessionToken(ttlSeconds = 60 * 60 * 24 * 7): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = String(exp);
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionCookie(req: Request): boolean {
  const cookieHeader = req.headers.get('cookie') || '';
  const match = cookieHeader
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return false;

  const rawVal = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
  const [payload, sig] = rawVal.split('.');
  if (!payload || !sig) return false;

  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;

  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const providedBuf = Buffer.from(sig, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export function verifyAccessPin(pin: string): { ok: boolean; serverPinConfigured: boolean } {
  const expected = process.env.FINANZAS_ACCESS_PIN;
  if (!expected) {
    return { ok: true, serverPinConfigured: false };
  }
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(pin.trim(), 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return { ok: false, serverPinConfigured: true };
  }
  return { ok: crypto.timingSafeEqual(expectedBuf, providedBuf), serverPinConfigured: true };
}

export function verifySyncAuth(req: Request): boolean {
  const expected = process.env.FINANZAS_SYNC_TOKEN;
  if (!expected) return false;

  const authHeader = req.headers.get('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = (req.headers.get('x-sync-token') || '').trim();
  const provided = bearerToken || headerToken;

  if (!provided) return false;

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

export async function readCloudState(): Promise<CloudStateEnvelope | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return null;
  }

  const result = await get(STATE_BLOB_PATH, {
    access: 'private',
    useCache: false,
  });

  if (!result || result.statusCode !== 200 || !result.stream) {
    return null;
  }

  const parsed = (await new Response(result.stream).json()) as CloudStateEnvelope | FinancialState;
  if (parsed && typeof parsed === 'object' && 'state' in parsed && 'updatedAt' in parsed) {
    return parsed as CloudStateEnvelope;
  }

  return {
    state: parsed as FinancialState,
    updatedAt: new Date().toISOString(),
  };
}

export async function writeCloudState(state: FinancialState): Promise<CloudStateEnvelope> {
  const envelope: CloudStateEnvelope = {
    state,
    updatedAt: new Date().toISOString(),
  };

  await put(STATE_BLOB_PATH, JSON.stringify(envelope), {
    access: 'private',
    allowOverwrite: true,
    contentType: 'application/json',
    cacheControlMaxAge: 60,
  });

  return envelope;
}
