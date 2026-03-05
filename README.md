# ⚡ Zedek — Solana AI Trading Agent

> Real-time Solana memecoin intelligence fused with a durable AI chat agent. Watches every token launch on Pump.fun, scores them 0–100, runs AI analysis via Ollama (local/free), and gives you a chat interface with full persistent memory — all in one system.

## ✨ Features

| Feature | Description |
|---|---|
| 🔭 **Live Token Scanner** | Pump.fun WebSocket watches every new token launch in real-time |
| 💧 **Liquidity Analysis** | DexScreener pool data fetched automatically after each launch |
| 📡 **Helius RPC** | On-chain event monitoring via Helius WebSocket |
| 🤖 **AI Scoring** | 0–100 score across liquidity, volume, social, age, holders, momentum |
| 🧠 **AI Chat Agent** | Ollama (local LLM) — ask anything, analyze any mint address |
| 🧵 **Durable Threads** | Conversation history persists across sessions in PostgreSQL |
| 🔍 **Hybrid Search** | pgvector + BM25 pulls semantically relevant history into every LLM call |
| ⚡ **Real-time Sync** | WebSocket broadcasts token alerts + AI chunks to all open tabs |
| 🚨 **Smart Alerts** | AI-written analysis for every token that passes the scoring threshold |

## 🏗️ Architecture

```
Browser (Next.js 14)
  ├── Thread Sidebar (chat history)
  ├── Chat Panel (SSE streaming)
  └── Alert Feed (live WebSocket)
          │
     HTTP + WebSocket
          │
Node.js / Express Server
  ├── Chat Agent (Ollama LLM + context retrieval)
  ├── WS Broadcaster (multi-client sync)
  ├── Monitor Orchestrator
  │     ├── Pump.fun WebSocket
  │     ├── Helius RPC WebSocket
  │     └── DexScreener REST API
  └── REST API (/threads /tokens /alerts)
          │
PostgreSQL + pgvector
  ├── threads + messages (with vector embeddings)
  ├── solana_tokens + liquidity_pools
  ├── token_alerts
  └── search_messages() — hybrid BM25 + cosine similarity
          │
Ollama (local)
  ├── llama3.2 (chat + analysis)
  └── nomic-embed-text (embeddings)
```

## 🚀 Quick Start

### Prerequisites
- Docker + Docker Compose
- Node.js 20+
- [Ollama](https://ollama.ai) installed locally

### 1. Clone & Configure
```bash
git clone <your-repo>
cd zedek
cp .env.example .env
# Edit .env — add HELIUS_API_KEY (free at helius.dev, optional)
```

### 2. Start Infrastructure
```bash
docker compose up -d postgres
# Optional GPU-accelerated Ollama:
docker compose up -d ollama
```

### 3. Pull AI Models
```bash
ollama pull llama3.2          # ~2GB chat model
ollama pull nomic-embed-text  # ~274MB embedding model
```

### 4. Install & Migrate
```bash
npm install
npm run db:migrate
```

### 5. Run
```bash
npm run dev
```

| Service | URL |
|---|---|
| **Frontend** | http://localhost:3000 |
| **Backend API** | http://localhost:3001/api |
| **Health Check** | http://localhost:3001/api/health |
| **WebSocket** | ws://localhost:3001/ws |

---

## 🎯 Token Scoring

| Dimension | Max | Criteria |
|---|---|---|
| Liquidity | 25 | USD in pool ($1K→$100K+) |
| Volume 24h | 20 | Trading volume ($1K→$500K+) |
| Social | 20 | Twitter+Telegram+Website+Description |
| Age | 15 | Newer = higher (within 1hr = max) |
| Holders | 10 | Unique wallets |
| Momentum | 10 | 24h price change |

Tokens scoring ≥ 30 trigger an alert with AI analysis.

## 💬 Chat Examples

- `Analyze token 7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2rh`
- `Show me the latest token launches`
- `What are the top warning signs of a Solana rug pull?`
- `Which tokens have liquidity over $50k?`

## 📦 Stack

Next.js 14 · React 18 · Tailwind CSS · Zustand · Express · TypeScript · PostgreSQL · pgvector · Ollama · WebSocket · Pump.fun · Helius · DexScreener

## 📜 License
MIT
