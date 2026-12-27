import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const parseOrigins = (raw: string | undefined): string[] | '*' => {
  if (!raw || raw.trim() === '*') return '*';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
};

function requireInt(name: string, raw: string | undefined, fallback: number, min: number, max: number): number {
  const val = raw === undefined || raw.trim() === '' ? fallback : Number(raw);
  if (!Number.isInteger(val) || val < min || val > max) {
    throw new Error(`Invalid env ${name}="${raw ?? ''}" — expected integer between ${min} and ${max}.`);
  }
  return val;
}

const nodeEnv = (process.env.NODE_ENV ?? 'development').trim();
const isProd = nodeEnv === 'production';
const jwtSecret = process.env.JWT_SECRET ?? 'krikbuzz-dev-secret-change-me-32-chars-min';
const databaseUrl = process.env.DATABASE_URL ?? 'postgres://krikbuzz:krikbuzz_dev@localhost:5433/krikbuzz';

if (isProd && (jwtSecret.length < 32 || jwtSecret.includes('dev-secret'))) {
  throw new Error('Production requires JWT_SECRET of at least 32 characters (non-default).');
}
if (!databaseUrl.startsWith('postgres://') && !databaseUrl.startsWith('postgresql://')) {
  throw new Error(`Invalid DATABASE_URL protocol — expected postgres:// or postgresql://.`);
}

export const config = {
  port: requireInt('PORT', process.env.PORT, 4001, 1, 65535),
  host: process.env.HOST ?? '0.0.0.0',
  nodeEnv,
  isProd,
  instanceId: process.env.INSTANCE_ID ?? `api-${process.pid}`,
  corsOrigin: parseOrigins(process.env.CORS_ORIGIN),
  databaseUrl,
  redisUrl: process.env.REDIS_URL?.trim() || '',
  jwtSecret,
  jwtExpiresInSec: 24 * 60 * 60,
  adminEmail: (process.env.ADMIN_EMAIL ?? 'admin@krikbuzz.live').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD ?? 'AdminCricket!2026',
  adminName: process.env.ADMIN_NAME ?? 'Match Director',
  simulatorEnabled: (process.env.SIMULATOR_ENABLED ?? 'true') !== 'false',
  simulatorIntervalMs: requireInt('SIMULATOR_INTERVAL_MS', process.env.SIMULATOR_INTERVAL_MS, 2500, 500, 60_000),
  simulatorMatchId: process.env.SIMULATOR_MATCH_ID ?? 'demo',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
  openaiCompatApiKey: process.env.OPENAI_COMPAT_API_KEY?.trim() || '',
  openaiCompatBaseUrl: process.env.OPENAI_COMPAT_BASE_URL?.trim() || '',
  openaiCompatModel: process.env.OPENAI_COMPAT_MODEL?.trim() || '',
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY?.trim() || '',
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY?.trim() || '',
  vapidSubject: process.env.VAPID_SUBJECT?.trim() || 'mailto:alerts@krikbuzz.live',
  recentBallCacheSize: 250,
  chatRateLimitMax: 5,
  chatRateLimitWindowMs: 10_000,
};
