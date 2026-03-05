import db from '../client';
import { Thread, Message } from '@zedek/shared';
import { v4 as uuidv4 } from 'uuid';

export const threadsRepo = {
  async create(title = 'New Thread'): Promise<Thread> {
    const id = uuidv4();
    const res = await db.query<Thread>(
      `INSERT INTO threads (id, title) VALUES ($1, $2) RETURNING id, title, created_at, updated_at`,
      [id, title]
    );
    return { ...res.rows[0], message_count: 0 };
  },

  async findAll(): Promise<Thread[]> {
    const res = await db.query<Thread & { message_count: number }>(
      `SELECT t.id, t.title, t.created_at, t.updated_at,
         COUNT(m.id)::int AS message_count,
         (SELECT content FROM messages WHERE thread_id = t.id ORDER BY created_at DESC LIMIT 1) AS last_message
       FROM threads t LEFT JOIN messages m ON m.thread_id = t.id
       GROUP BY t.id ORDER BY t.updated_at DESC`
    );
    return res.rows;
  },

  async findById(id: string): Promise<Thread | null> {
    const res = await db.query<Thread>(
      `SELECT t.id, t.title, t.created_at, t.updated_at, COUNT(m.id)::int AS message_count
       FROM threads t LEFT JOIN messages m ON m.thread_id = t.id
       WHERE t.id = $1 GROUP BY t.id`,
      [id]
    );
    return res.rows[0] ?? null;
  },

  async updateTitle(id: string, title: string): Promise<Thread | null> {
    const res = await db.query<Thread>(
      `UPDATE threads SET title = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [title, id]
    );
    return res.rows[0] ?? null;
  },

  async delete(id: string): Promise<void> {
    await db.query('DELETE FROM threads WHERE id = $1', [id]);
  },
};

export const messagesRepo = {
  async create(
    threadId: string,
    role: Message['role'],
    content: string,
    metadata?: Record<string, unknown>
  ): Promise<Message> {
    const id = uuidv4();
    const res = await db.query<Message>(
      `INSERT INTO messages (id, thread_id, role, content, metadata)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, thread_id, role, content, metadata, created_at`,
      [id, threadId, role, content, JSON.stringify(metadata ?? {})]
    );
    return res.rows[0];
  },

  async updateEmbedding(id: string, embedding: number[]): Promise<void> {
    await db.query(
      `UPDATE messages SET embedding = $1 WHERE id = $2`,
      [`[${embedding.join(',')}]`, id]
    );
  },

  async findByThread(threadId: string, limit = 50): Promise<Message[]> {
    const res = await db.query<Message>(
      `SELECT id, thread_id, role, content, metadata, created_at
       FROM messages WHERE thread_id = $1 ORDER BY created_at ASC LIMIT $2`,
      [threadId, limit]
    );
    return res.rows;
  },

  async getRecent(threadId: string, limit = 8): Promise<Message[]> {
    const res = await db.query<Message>(
      `SELECT id, thread_id, role, content, metadata, created_at
       FROM messages WHERE thread_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [threadId, limit]
    );
    return res.rows.reverse();
  },

  async hybridSearch(
    threadId: string,
    queryText: string,
    queryVector: number[],
    limit = 10
  ): Promise<Message[]> {
    const res = await db.query<Message>(
      `SELECT id, thread_id, role, content, metadata, created_at
       FROM search_messages($1, $2, $3, $4)
       ORDER BY similarity DESC`,
      [threadId, queryText, `[${queryVector.join(',')}]`, limit]
    );
    return res.rows;
  },
};
