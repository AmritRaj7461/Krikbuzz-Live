import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import http from 'node:http';
import { authRouter } from './auth/routes.js';
import { chatRouter } from './chat/routes.js';
import { config } from './config.js';
import { startSimulatorLoop, stopSimulatorLoop } from './cricket/simulator.js';
import { pool, runMigrations, waitForDatabase } from './db/pool.js';
import { seedDatabase } from './db/seed.js';
import { matchesRouter } from './matches/routes.js';
import { bus } from './realtime/bus.js';
import { getVapidPublicKey, initWebPush } from './realtime/push.js';
import { MatchWsHub } from './realtime/wsHub.js';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: config.corsOrigin,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  // Required contract: GET /api/health -> { "status": "ok" }
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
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
      console.error('[express] unhandled error:', err.message);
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

  const app = createApp();
  const server = http.createServer(app);
  const wsHub = new MatchWsHub(server);

  // Expose light runtime diagnostics on /api/health/details
  app.get('/api/health/details', (_req, res) => {
    res.json({
      status: 'ok',
      instanceId: config.instanceId,
      redisEnabled: bus.isRedisEnabled,
      wsConnections: wsHub.getConnectionCount(),
    });
  });

  server.listen(config.port, config.host, () => {
    console.log(
      `[server] Krikbuzz Live (${config.instanceId}) listening on http://${config.host}:${config.port} (WS at /ws)`,
    );
    startSimulatorLoop();
  });

  const shutdown = async (): Promise<void> => {
    console.log(`[server] Shutting down (${config.instanceId})...`);
    stopSimulatorLoop();
    await wsHub.close();
    await bus.close();
    await pool.end();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
