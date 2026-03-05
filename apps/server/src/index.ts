import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { WebSocketServer } from 'ws';

import { WSBroadcaster } from './ws/broadcaster';
import { MonitorOrchestrator } from './solana/monitor-orchestrator';
import { createThreadsRouter } from './routes/threads';
import { createTokensRouter } from './routes/tokens';
import { ollamaClient } from './ai/ollama-client';
import { updateAlertAnalysis } from './ai/token-analyzer';
import { alertsRepo } from './db/repositories/tokens';
import db from './db/client';
import { SolanaToken, LiquidityPool, TokenAlert } from '@zedek/shared';

const PORT = parseInt(process.env.PORT ?? '3001', 10);
const app    = express();
const server = http.createServer(app);

// ─── Middleware ────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:3000', credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, max: 500, standardHeaders: true, legacyHeaders: false }));

// ─── WebSocket ─────────────────────────────────────────────────────────
const wss         = new WebSocketServer({ server, path: '/ws' });
const broadcaster = new WSBroadcaster(wss);

// ─── Solana Monitor ────────────────────────────────────────────────────
const monitor = new MonitorOrchestrator();

monitor.on('new_token', (token: SolanaToken) => broadcaster.broadcastNewToken(token));
monitor.on('token_update', ({ token, pool }: { token: SolanaToken; pool: LiquidityPool }) => broadcaster.broadcastNewToken(token, pool));
monitor.on('new_alert', async ({ alert, token, pool }: { alert: TokenAlert; token: SolanaToken; pool: LiquidityPool | null }) => {
  // Run AI analysis async then re-broadcast enriched alert
  updateAlertAnalysis(alert.id, token, pool).then(async () => {
    try {
      const { items } = await alertsRepo.findRecent(1, 0);
      if (items[0]) broadcaster.broadcastAlert(items[0] as unknown as TokenAlert);
    } catch { /* non-critical */ }
  }).catch(() => {});
});

// ─── Routes ────────────────────────────────────────────────────────────
app.use('/api/threads', createThreadsRouter(broadcaster));
app.use('/api/tokens',  createTokensRouter(monitor));

app.get('/api/health', async (_req: Request, res: Response) => {
  const [dbOk, ollamaOk] = await Promise.all([
    db.query('SELECT 1').then(() => true).catch(() => false),
    ollamaClient.isAvailable(),
  ]);
  const models = ollamaOk ? await ollamaClient.listModels() : [];
  res.json({
    status: dbOk && ollamaOk ? 'ok' : 'degraded',
    database: dbOk ? 'connected' : 'disconnected',
    ollama: ollamaOk ? 'available' : 'unavailable',
    models,
    ws_clients: broadcaster.getStats().connected_clients,
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

app.get('/api/ws/stats', (_req: Request, res: Response) => res.json({ data: broadcaster.getStats() }));

app.use((_req: Request, res: Response) => res.status(404).json({ error: 'Not found' }));
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

// ─── Start ─────────────────────────────────────────────────────────────
async function start() {
  try {
    await db.query('SELECT 1');
    console.log('✅ Database connected');
  } catch (err) {
    console.error('❌ Database connection failed:', err);
    console.error('Run: docker compose up -d postgres && npm run db:migrate');
    process.exit(1);
  }

  const ollamaOk = await ollamaClient.isAvailable();
  if (!ollamaOk) {
    console.warn('⚠️  Ollama not available — chat degraded. Run: docker compose up -d ollama');
  } else {
    const models = await ollamaClient.listModels();
    console.log(`✅ Ollama ready — models: ${models.join(', ') || 'none (run: ollama pull llama3.2)'}`);
  }

  server.listen(PORT, () => {
    console.log(`\n🚀 Zedek server → http://localhost:${PORT}`);
    console.log(`📡 WebSocket     → ws://localhost:${PORT}/ws`);
    console.log(`🏥 Health check  → http://localhost:${PORT}/api/health\n`);
  });

  setTimeout(() => { monitor.start(); console.log('🔭 Solana monitor started'); }, 2000);
}

start().catch(err => { console.error('Fatal:', err); process.exit(1); });

process.on('SIGTERM', () => { monitor.stop(); broadcaster.shutdown(); server.close(() => process.exit(0)); });
process.on('SIGINT',  () => { monitor.stop(); broadcaster.shutdown(); server.close(() => process.exit(0)); });
