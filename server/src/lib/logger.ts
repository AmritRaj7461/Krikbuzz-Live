type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const activeLevel: LogLevel =
  process.env.LOG_LEVEL && process.env.LOG_LEVEL in LEVEL_RANK
    ? (process.env.LOG_LEVEL as LogLevel)
    : process.env.NODE_ENV === 'production'
      ? 'info'
      : 'debug';

const instanceId = process.env.INSTANCE_ID ?? `api-${process.pid}`;

function emit(level: LogLevel, scope: string, message: string, meta?: Record<string, unknown>): void {
  if (LEVEL_RANK[level] < LEVEL_RANK[activeLevel]) return;

  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    instanceId,
    scope,
    msg: message,
    ...(meta ?? {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

export const logger = {
  debug: (scope: string, message: string, meta?: Record<string, unknown>) => emit('debug', scope, message, meta),
  info: (scope: string, message: string, meta?: Record<string, unknown>) => emit('info', scope, message, meta),
  warn: (scope: string, message: string, meta?: Record<string, unknown>) => emit('warn', scope, message, meta),
  error: (scope: string, message: string, meta?: Record<string, unknown>) => emit('error', scope, message, meta),
};
