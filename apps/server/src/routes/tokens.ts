import { Router, Request, Response, NextFunction } from 'express';
import { tokensRepo, poolsRepo, alertsRepo } from '../db/repositories/tokens';
import { analyzeTokenWithAI } from '../ai/token-analyzer';
import { MonitorOrchestrator } from '../solana/monitor-orchestrator';

export function createTokensRouter(_monitor: MonitorOrchestrator): Router {
  const router = Router();

  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit  = Math.min(parseInt(req.query.limit as string)  || 20, 100);
      const offset = parseInt(req.query.offset as string) || 0;
      const result = await tokensRepo.findRecent(limit, offset);
      res.json({ data: result.items, meta: { total: result.total, page: result.page, limit, has_more: result.has_more } });
    } catch (e) { next(e); }
  });

  router.get('/alerts/feed', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit  = Math.min(parseInt(req.query.limit as string)  || 20, 100);
      const offset = parseInt(req.query.offset as string) || 0;
      const result = await alertsRepo.findRecent(limit, offset);
      const unread = await alertsRepo.getUnreadCount();
      res.json({ data: result.items, meta: { total: result.total, page: result.page, limit, has_more: result.has_more, unread_count: unread } });
    } catch (e) { next(e); }
  });

  router.patch('/alerts/:id/read', async (req: Request, res: Response, next: NextFunction) => {
    try { await alertsRepo.markRead(req.params.id); res.json({ data: { success: true } }); }
    catch (e) { next(e); }
  });

  router.get('/monitor/status', (_req: Request, res: Response) => {
    res.json({ data: { status: 'running', timestamp: new Date().toISOString() } });
  });

  router.get('/:mint', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = await tokensRepo.findByMint(req.params.mint);
      if (!token) return res.status(404).json({ error: 'Token not found' });
      const pool = await poolsRepo.findByMint(req.params.mint);
      res.json({ data: { token, pool } });
    } catch (e) { next(e); }
  });

  router.post('/:mint/analyze', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = await tokensRepo.findByMint(req.params.mint);
      if (!token) return res.status(404).json({ error: 'Token not found' });
      const pool = await poolsRepo.findByMint(req.params.mint);
      const result = await analyzeTokenWithAI(token, pool);
      res.json({ data: result });
    } catch (e) { next(e); }
  });

  return router;
}
