-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ─── Threads ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS threads (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title      TEXT NOT NULL DEFAULT 'New Thread',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Messages ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  thread_id  UUID NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content    TEXT NOT NULL,
  metadata   JSONB DEFAULT '{}',
  embedding  vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS messages_thread_id_idx   ON messages (thread_id);
CREATE INDEX IF NOT EXISTS messages_created_at_idx  ON messages (created_at DESC);
CREATE INDEX IF NOT EXISTS messages_fulltext_idx    ON messages USING gin (to_tsvector('english', content));
CREATE INDEX IF NOT EXISTS messages_embedding_idx   ON messages USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);

CREATE OR REPLACE FUNCTION update_thread_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE threads SET updated_at = NOW() WHERE id = NEW.thread_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS messages_update_thread ON messages;
CREATE TRIGGER messages_update_thread
  AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION update_thread_updated_at();

-- ─── Solana Tokens ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS solana_tokens (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mint        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  symbol      TEXT NOT NULL,
  description TEXT,
  image_url   TEXT,
  website     TEXT,
  twitter     TEXT,
  telegram    TEXT,
  source      TEXT NOT NULL CHECK (source IN ('pump_fun','raydium','jupiter')),
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tokens_mint_idx       ON solana_tokens (mint);
CREATE INDEX IF NOT EXISTS tokens_created_at_idx ON solana_tokens (created_at DESC);

-- ─── Liquidity Pools ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS liquidity_pools (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token_mint       TEXT NOT NULL REFERENCES solana_tokens(mint) ON DELETE CASCADE,
  dex              TEXT NOT NULL,
  pool_address     TEXT NOT NULL UNIQUE,
  base_mint        TEXT NOT NULL,
  quote_mint       TEXT NOT NULL,
  liquidity_usd    NUMERIC(20,6) DEFAULT 0,
  volume_24h       NUMERIC(20,6) DEFAULT 0,
  price_usd        NUMERIC(30,12) DEFAULT 0,
  price_change_24h NUMERIC(10,4) DEFAULT 0,
  fdv              NUMERIC(20,6) DEFAULT 0,
  market_cap       NUMERIC(20,6) DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS pools_token_mint_idx  ON liquidity_pools (token_mint);
CREATE INDEX IF NOT EXISTS pools_liquidity_idx   ON liquidity_pools (liquidity_usd DESC);

-- ─── Token Alerts ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS token_alerts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token_mint      TEXT NOT NULL REFERENCES solana_tokens(mint) ON DELETE CASCADE,
  score           NUMERIC(5,2) NOT NULL DEFAULT 0,
  score_breakdown JSONB NOT NULL DEFAULT '{}',
  alert_type      TEXT NOT NULL CHECK (alert_type IN ('new_launch','liquidity_spike','volume_spike','high_score','rug_risk')),
  ai_analysis     TEXT NOT NULL DEFAULT '',
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS alerts_created_at_idx ON token_alerts (created_at DESC);
CREATE INDEX IF NOT EXISTS alerts_score_idx      ON token_alerts (score DESC);
CREATE INDEX IF NOT EXISTS alerts_is_read_idx    ON token_alerts (is_read);

-- ─── Hybrid search function ───────────────────────────────────────────
CREATE OR REPLACE FUNCTION search_messages(
  p_thread_id    UUID,
  p_query_text   TEXT,
  p_query_vector vector(768),
  p_limit        INT DEFAULT 10
)
RETURNS TABLE (
  id UUID, thread_id UUID, role TEXT,
  content TEXT, metadata JSONB, created_at TIMESTAMPTZ, similarity FLOAT
) AS $$
BEGIN
  RETURN QUERY
  WITH vec AS (
    SELECT m.id, m.thread_id, m.role, m.content, m.metadata, m.created_at,
           1 - (m.embedding <=> p_query_vector) AS score
    FROM messages m
    WHERE m.thread_id = p_thread_id AND m.embedding IS NOT NULL
    ORDER BY m.embedding <=> p_query_vector
    LIMIT p_limit * 2
  ),
  txt AS (
    SELECT m.id, m.thread_id, m.role, m.content, m.metadata, m.created_at,
           ts_rank(to_tsvector('english', m.content), plainto_tsquery('english', p_query_text))::float AS score
    FROM messages m
    WHERE m.thread_id = p_thread_id
      AND to_tsvector('english', m.content) @@ plainto_tsquery('english', p_query_text)
    LIMIT p_limit * 2
  ),
  combined AS (
    SELECT COALESCE(v.id,t.id) id, COALESCE(v.thread_id,t.thread_id) thread_id,
           COALESCE(v.role,t.role) role, COALESCE(v.content,t.content) content,
           COALESCE(v.metadata,t.metadata) metadata, COALESCE(v.created_at,t.created_at) created_at,
           COALESCE(v.score,0)*0.7 + COALESCE(t.score,0)*0.3 AS similarity
    FROM vec v FULL OUTER JOIN txt t ON v.id = t.id
  )
  SELECT DISTINCT ON (c.id) c.id, c.thread_id, c.role, c.content, c.metadata, c.created_at, c.similarity
  FROM combined c ORDER BY c.id, c.similarity DESC LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;
