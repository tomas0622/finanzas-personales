import crypto from 'crypto';
import { get, put } from '@vercel/blob';
import { FinancialState } from '@/types/finance';

const STATE_BLOB_PATH = 'finanzas/state.json';

export interface CloudStateEnvelope {
  state: FinancialState;
  updatedAt: string;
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
