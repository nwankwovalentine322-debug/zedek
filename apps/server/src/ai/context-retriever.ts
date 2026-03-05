import { ollamaClient } from './ollama-client';
import { messagesRepo } from '../db/repositories/threads';
import { alertsRepo } from '../db/repositories/tokens';
import { Message, TokenAlert } from '@zedek/shared';

export interface RetrievedContext {
  recentMessages: Message[];
  relevantMessages: Message[];
  recentAlerts: TokenAlert[];
  contextTokenCount: number;
}

export async function retrieveContext(threadId: string, userMessage: string): Promise<RetrievedContext> {
  const recentMessages = await messagesRepo.getRecent(threadId, 6);

  let relevantMessages: Message[] = [];
  try {
    const vec = await ollamaClient.embed(userMessage);
    if (vec.length > 0) {
      const results = await messagesRepo.hybridSearch(threadId, userMessage, vec, 8);
      const recentIds = new Set(recentMessages.map(m => m.id));
      relevantMessages = results.filter(m => !recentIds.has(m.id));
    }
  } catch (err) {
    console.warn('Context retrieval fallback:', (err as Error).message);
  }

  let recentAlerts: TokenAlert[] = [];
  try {
    const page = await alertsRepo.findRecent(5, 0);
    recentAlerts = page.items as unknown as TokenAlert[];
  } catch { /* non-critical */ }

  const allText = [...recentMessages, ...relevantMessages].map(m => m.content).join(' ');
  const contextTokenCount = Math.ceil(allText.length / 4);

  return { recentMessages, relevantMessages, recentAlerts, contextTokenCount };
}

export function buildSystemPrompt(context: RetrievedContext, relevantHistory: string): string {
  const alertSummary = context.recentAlerts.length > 0
    ? '\n\n## Recent Token Alerts:\n' + context.recentAlerts.map(a => {
        const t = (a as unknown as { token?: { symbol: string; mint: string } }).token;
        return `- **${t?.symbol ?? '?'}** (${t?.mint?.slice(0,8) ?? '?'}...) Score:${a.score}/100 Type:${a.alert_type}`;
      }).join('\n')
    : '';

  return `You are Zedek, an expert AI agent for Solana DeFi and memecoin trading intelligence.

You have real-time access to:
- Pump.fun live token launches (WebSocket)
- DexScreener liquidity pool data
- Helius on-chain RPC events

Capabilities:
- Score tokens 0-100 across liquidity, volume, social, age, holders, momentum
- Detect rug pulls, honeypots, liquidity removal risks
- Analyze on-chain patterns and pump-and-dump schemes
- Provide actionable trading intelligence with risk framing

Rules:
- Be direct and data-driven. Use metrics.
- Flag rug risks prominently.
- Use markdown tables for multi-token comparisons.
- Never give direct financial advice — give analysis, let users decide.${alertSummary}

${relevantHistory ? `## Relevant history:\n${relevantHistory}` : ''}`;
}
