import { Router, Request, Response, NextFunction } from 'express';
import { threadsRepo, messagesRepo } from '../db/repositories/threads';
import { chatAgent } from '../ai/chat-agent';
import { WSBroadcaster } from '../ws/broadcaster';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';

export function createThreadsRouter(broadcaster: WSBroadcaster): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try { res.json({ data: await threadsRepo.findAll() }); }
    catch (e) { next(e); }
  });

  router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try { res.status(201).json({ data: await threadsRepo.create(req.body?.title) }); }
    catch (e) { next(e); }
  });

  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const t = await threadsRepo.findById(req.params.id);
      if (!t) return res.status(404).json({ error: 'Thread not found' });
      res.json({ data: t });
    } catch (e) { next(e); }
  });

  router.get('/:id/messages', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      res.json({ data: await messagesRepo.findByThread(req.params.id, limit) });
    } catch (e) { next(e); }
  });

  router.post('/:id/chat', async (req: Request, res: Response, next: NextFunction) => {
    const parsed = z.object({ message: z.string().min(1).max(4000) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid message' });

    const { message } = parsed.data;
    const threadId   = req.params.id;
    const wantsSSE   = req.headers.accept?.includes('text/event-stream');

    if (wantsSSE) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      const msgId = uuidv4();
      try {
        await chatAgent.chat(threadId, message, (chunk, done) => {
          if (!done) {
            res.write(`data: ${JSON.stringify({ type: 'chunk', content: chunk, message_id: msgId })}\n\n`);
            broadcaster.broadcast({
              type: 'chat_chunk',
              payload: { thread_id: threadId, message_id: msgId, chunk, done: false },
              timestamp: new Date().toISOString(),
            });
          } else {
            res.write(`data: ${JSON.stringify({ type: 'done', message_id: msgId })}\n\n`);
            res.end();
            broadcaster.broadcast({
              type: 'chat_done',
              payload: { thread_id: threadId, message_id: msgId },
              timestamp: new Date().toISOString(),
            });
          }
        });
      } catch (err) {
        res.write(`data: ${JSON.stringify({ type: 'error', error: (err as Error).message })}\n\n`);
        res.end();
      }
    } else {
      try {
        const result = await chatAgent.chat(threadId, message);
        res.json({ data: result.message, thread: result.thread, context_used: result.contextUsed });
      } catch (e) { next(e); }
    }
  });

  router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try { await threadsRepo.delete(req.params.id); res.status(204).send(); }
    catch (e) { next(e); }
  });

  router.patch('/:id/title', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const t = await threadsRepo.updateTitle(req.params.id, req.body?.title);
      if (!t) return res.status(404).json({ error: 'Thread not found' });
      res.json({ data: t });
    } catch (e) { next(e); }
  });

  return router;
}
