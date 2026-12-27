import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import crypto from 'node:crypto';
import http from 'node:http';
import { authRouter } from './auth/routes.js';
import { chatRouter } from './chat/routes.js';
import { config } from './config.js';
import { startSimulatorLoop, stopSimulatorLoop } from './cricket/simulator.js';
import { pool, runMigrations, waitForDatabase } from './db/pool.js';
import { seedDatabase } from './db/seed.js';
import { logger } from './lib/logger.js';
import { matchesRouter } from './matches/routes.js';
import { bus } from './realtime/bus.js';
import { getVapidPublicKey, initWebPush } from './realtime/push.js';
import { MatchWsHub } from './realtime/wsHub.js';

interface AppDiagnostics {
  getWsConnections: () => number;
}

export function createApp(diag?: AppDiagnostics) {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  // Lightweight request-ID middleware for traceability across instances
  app.use((req, res, next) => {
    const reqId = (req.header('x-request-id') ?? crypto.randomUUID()).slice(0, 64);
    res.setHeader('x-request-id', reqId);
    const start = Date.now();
    res.on('finish', () => {
      if (req.path === '/api/health') return;
      logger.debug('http', `${req.method} ${req.path}`, {
        reqId,
        status: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  // Required contract: GET /api/health -> { "status": "ok" }
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Registered before /api 404 catch-all (fixes previous route-order shadowing bug)
  app.get('/api/health/details', (_req, res) => {
    res.json({
      status: 'ok',
      instanceId: config.instanceId,
      nodeEnv: config.nodeEnv,
      redisEnabled: bus.isRedisEnabled,
      wsConnections: diag?.getWsConnections() ?? 0,
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/push/vapid-key', (_req, res) => {
    res.json({ publicKey: getVapidPublicKey() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/matches', chatRouter);

  // Clean 404 & error handlers
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found' });
  });

  app.use(
    (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      logger.error('express', 'unhandled error', { error: err.message });
      res.status(500).json({ error: 'Internal server error' });
    },
  );

  return app;
}

async function main(): Promise<void> {
  await waitForDatabase();
  await runMigrations();
  await seedDatabase();
  await bus.init();
  initWebPush();

  let wsHub: MatchWsHub | null = null;
  const app = createApp({ getWsConnections: () => wsHub?.getConnectionCount() ?? 0 });
  const server = http.createServer(app);
  wsHub = new MatchWsHub(server);

  server.listen(config.port, config.host, () => {
    logger.info('server', 'Krikbuzz Live listening', {
      url: `http://${config.host}:${config.port}`,
      wsPath: '/ws',
      redisEnabled: bus.isRedisEnabled,
      simulatorEnabled: config.simulatorEnabled,
    });
    startSimulatorLoop();
  });

  const shutdown = async (): Promise<void> => {
    logger.info('server', 'Graceful shutdown initiated');
    stopSimulatorLoop();
    await wsHub?.close();
    await bus.close();
    await pool.end();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  logger.error('server', 'Fatal startup error', { error: (err as Error).message });
  process.exit(1);
});
