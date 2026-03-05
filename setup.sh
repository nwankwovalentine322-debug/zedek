#!/usr/bin/env bash
set -e
echo ""
echo "⚡  ZEDEK — Solana AI Trading Agent Setup"
echo "────────────────────────────────────────────"

command -v docker >/dev/null 2>&1 || { echo "❌ Docker required: https://docker.com"; exit 1; }
command -v node   >/dev/null 2>&1 || { echo "❌ Node.js 20+ required: https://nodejs.org"; exit 1; }

[ ! -f .env ] && cp .env.example .env && echo "✅ Created .env (edit HELIUS_API_KEY)" || echo "ℹ️  .env exists"

echo "🐳 Starting PostgreSQL..."
docker compose up -d postgres

echo "⏳ Waiting for PostgreSQL..."
until docker exec zedek_postgres pg_isready -U zedek >/dev/null 2>&1; do sleep 1; done
echo "✅ PostgreSQL ready"

echo "📦 Installing dependencies..."
npm install
echo "✅ Dependencies installed"

echo "🗄️  Running migrations..."
npm run db:migrate
echo "✅ Schema applied"

if command -v ollama >/dev/null 2>&1; then
  echo "🤖 Pulling Ollama models..."
  ollama pull llama3.2
  ollama pull nomic-embed-text
  echo "✅ Models ready"
else
  echo ""
  echo "⚠️  Ollama CLI not found. After installing (https://ollama.ai):"
  echo "   ollama pull llama3.2"
  echo "   ollama pull nomic-embed-text"
fi

echo ""
echo "────────────────────────────────────────────"
echo "✅  Setup complete!"
echo ""
echo "   Run:       npm run dev"
echo "   Frontend:  http://localhost:3000"
echo "   Backend:   http://localhost:3001/api"
echo "   Health:    http://localhost:3001/api/health"
echo "────────────────────────────────────────────"
