import db from '../client';
import { SolanaToken, LiquidityPool, TokenAlert, PaginatedResponse } from '@zedek/shared';
import { v4 as uuidv4 } from 'uuid';

export const tokensRepo = {
  async upsert(token: Omit<SolanaToken, 'id' | 'created_at'>): Promise<SolanaToken> {
    const res = await db.query<SolanaToken>(
      `INSERT INTO solana_tokens (id,mint,name,symbol,description,image_url,website,twitter,telegram,source,metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (mint) DO UPDATE SET
         name=EXCLUDED.name, symbol=EXCLUDED.symbol,
         description=COALESCE(EXCLUDED.description, solana_tokens.description),
         image_url=COALESCE(EXCLUDED.image_url, solana_tokens.image_url),
         website=COALESCE(EXCLUDED.website, solana_tokens.website),
         twitter=COALESCE(EXCLUDED.twitter, solana_tokens.twitter),
         telegram=COALESCE(EXCLUDED.telegram, solana_tokens.telegram),
         metadata=solana_tokens.metadata || EXCLUDED.metadata
       RETURNING *`,
      [uuidv4(), token.mint, token.name, token.symbol, token.description,
       token.image_url, token.website, token.twitter, token.telegram,
       token.source, JSON.stringify(token.metadata ?? {})]
    );
    return res.rows[0];
  },

  async findByMint(mint: string): Promise<SolanaToken | null> {
    const res = await db.query<SolanaToken>('SELECT * FROM solana_tokens WHERE mint=$1', [mint]);
    return res.rows[0] ?? null;
  },

  async findRecent(limit = 20, offset = 0): Promise<PaginatedResponse<SolanaToken>> {
    const [data, count] = await Promise.all([
      db.query<SolanaToken>('SELECT * FROM solana_tokens ORDER BY created_at DESC LIMIT $1 OFFSET $2', [limit, offset]),
      db.query<{ count: string }>('SELECT COUNT(*) FROM solana_tokens'),
    ]);
    const total = parseInt(count.rows[0].count);
    return { items: data.rows, total, page: Math.floor(offset / limit) + 1, limit, has_more: offset + limit < total };
  },
};

export const poolsRepo = {
  async upsert(pool: Omit<LiquidityPool, 'id' | 'created_at' | 'updated_at'>): Promise<LiquidityPool> {
    const res = await db.query<LiquidityPool>(
      `INSERT INTO liquidity_pools (id,token_mint,dex,pool_address,base_mint,quote_mint,
         liquidity_usd,volume_24h,price_usd,price_change_24h,fdv,market_cap)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (pool_address) DO UPDATE SET
         liquidity_usd=EXCLUDED.liquidity_usd, volume_24h=EXCLUDED.volume_24h,
         price_usd=EXCLUDED.price_usd, price_change_24h=EXCLUDED.price_change_24h,
         fdv=EXCLUDED.fdv, market_cap=EXCLUDED.market_cap, updated_at=NOW()
       RETURNING *`,
      [uuidv4(), pool.token_mint, pool.dex, pool.pool_address, pool.base_mint,
       pool.quote_mint, pool.liquidity_usd, pool.volume_24h, pool.price_usd,
       pool.price_change_24h, pool.fdv, pool.market_cap]
    );
    return res.rows[0];
  },

  async findByMint(mint: string): Promise<LiquidityPool | null> {
    const res = await db.query<LiquidityPool>(
      'SELECT * FROM liquidity_pools WHERE token_mint=$1 ORDER BY liquidity_usd DESC LIMIT 1', [mint]
    );
    return res.rows[0] ?? null;
  },
};

export const alertsRepo = {
  async create(alert: {
    token_mint: string;
    score: number;
    score_breakdown: Record<string, unknown>;
    alert_type: TokenAlert['alert_type'];
    ai_analysis: string;
  }): Promise<TokenAlert> {
    const res = await db.query<TokenAlert>(
      `INSERT INTO token_alerts (id,token_mint,score,score_breakdown,alert_type,ai_analysis)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [uuidv4(), alert.token_mint, alert.score,
       JSON.stringify(alert.score_breakdown), alert.alert_type, alert.ai_analysis]
    );
    return res.rows[0];
  },

  async findRecent(limit = 20, offset = 0): Promise<PaginatedResponse<TokenAlert & { token: SolanaToken; pool: LiquidityPool | null }>> {
    const [data, count] = await Promise.all([
      db.query(
        `SELECT a.*, row_to_json(t.*) AS token, row_to_json(p.*) AS pool
         FROM token_alerts a
         JOIN solana_tokens t ON t.mint = a.token_mint
         LEFT JOIN LATERAL (
           SELECT * FROM liquidity_pools WHERE token_mint=a.token_mint ORDER BY liquidity_usd DESC LIMIT 1
         ) p ON true
         ORDER BY a.created_at DESC LIMIT $1 OFFSET $2`,
        [limit, offset]
      ),
      db.query<{ count: string }>('SELECT COUNT(*) FROM token_alerts'),
    ]);
    const total = parseInt(count.rows[0].count);
    return { items: data.rows, total, page: Math.floor(offset / limit) + 1, limit, has_more: offset + limit < total };
  },

  async markRead(id: string): Promise<void> {
    await db.query('UPDATE token_alerts SET is_read=TRUE WHERE id=$1', [id]);
  },

  async getUnreadCount(): Promise<number> {
    const res = await db.query<{ count: string }>('SELECT COUNT(*) FROM token_alerts WHERE is_read=FALSE');
    return parseInt(res.rows[0].count);
  },

  async updateAnalysis(id: string, analysis: string): Promise<void> {
    await db.query('UPDATE token_alerts SET ai_analysis=$1 WHERE id=$2', [analysis, id]);
  },
};
