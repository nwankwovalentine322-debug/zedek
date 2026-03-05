import { ollamaClient } from './ollama-client';
import { retrieveContext, buildSystemPrompt } from './context-retriever';
import { messagesRepo, threadsRepo } from '../db/repositories/threads';
import { tokensRepo, poolsRepo } from '../db/repositories/tokens';
import { analyzeTokenWithAI } from './token-analyzer';
import { Message, Thread } from '@zedek/shared';

export type StreamCallback = (chunk: string, done: boolean) => void;

export class ChatAgent {
  async chat(
    threadId: string,
    userText: string,
    onChunk?: StreamCallback
  ): Promise<{ message: Message; thread: Thread; contextUsed: number }> {
    // Verify thread
    const thread = await threadsRepo.findById(threadId);
    if (!thread) throw new Error(`Thread ${threadId} not found`);

    // Save user message
    const userMessage = await messagesRepo.create(threadId, 'user', userText);
    this.embedAndStore(userMessage.id, userText).catch(() => {});

    // Retrieve context
    const context = await retrieveContext(threadId, userText);
    const relevantHistory = context.relevantMessages
      .map(m => `[${m.role.toUpperCase()}]: ${m.content.slice(0, 300)}`).join('\n');

    // Tool handling
    const toolResult = await this.runTools(userText);

    // Build messages
    const systemPrompt = buildSystemPrompt(context, relevantHistory);
    const history = context.recentMessages.map(m => ({ role: m.role as 'user'|'assistant'|'system', content: m.content }));
    const messages = [
      { role: 'system' as const, content: systemPrompt },
      ...history,
      ...(toolResult ? [{ role: 'system' as const, content: `Tool data: ${toolResult}` }] : []),
      { role: 'user' as const, content: userText },
    ];

    // Stream or complete
    let assistantContent = '';
    if (onChunk) {
      for await (const chunk of ollamaClient.chatStream(messages)) {
        assistantContent += chunk;
        onChunk(chunk, false);
      }
      onChunk('', true);
    } else {
      assistantContent = await ollamaClient.chat(messages);
    }

    // Save assistant message
    const assistantMessage = await messagesRepo.create(threadId, 'assistant', assistantContent, {
      context_msgs: context.recentMessages.length + context.relevantMessages.length,
    });
    this.embedAndStore(assistantMessage.id, assistantContent).catch(() => {});

    // Auto-title first exchange
    const updatedThread = await threadsRepo.findById(threadId);
    if (updatedThread && updatedThread.message_count <= 2 && updatedThread.title === 'New Thread') {
      this.autoTitle(threadId, userText).catch(() => {});
    }

    const finalThread = await threadsRepo.findById(threadId) ?? thread;
    return { message: assistantMessage, thread: finalThread, contextUsed: context.contextTokenCount };
  }

  private async embedAndStore(id: string, text: string): Promise<void> {
    try {
      const vec = await ollamaClient.embed(text);
      if (vec.length > 0) await messagesRepo.updateEmbedding(id, vec);
    } catch { /* optional */ }
  }

  private async runTools(userText: string): Promise<string | null> {
    const lower = userText.toLowerCase();

    // Token analysis: detect Solana base58 address
    const mintMatch = userText.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/);
    if (mintMatch && (lower.includes('analyz') || lower.includes('check') || lower.includes('score') || lower.includes('token'))) {
      const mint = mintMatch[0];
      try {
        const token = await tokensRepo.findByMint(mint);
        const pool = await poolsRepo.findByMint(mint);
        if (token) {
          const result = await analyzeTokenWithAI(token, pool);
          return `Analysis for ${token.symbol} (${mint}): Score=${result.score}/100. ${result.analysis} Recommendation=${result.recommendation.toUpperCase()}. Flags=${result.flags.join(',')||'none'}`;
        }
      } catch { /* non-critical */ }
    }

    // Recent tokens
    if (lower.includes('latest') || lower.includes('recent launch') || lower.includes('new token') || lower.includes('recent token')) {
      try {
        const { items } = await tokensRepo.findRecent(5, 0);
        if (items.length > 0) {
          return 'Latest detected tokens:\n' + items.map((t, i) =>
            `${i+1}. ${t.symbol} — ${t.name} (${t.mint.slice(0,8)}...) via ${t.source}`
          ).join('\n');
        }
      } catch { /* non-critical */ }
    }

    return null;
  }

  private async autoTitle(threadId: string, firstMsg: string): Promise<void> {
    try {
      const title = await ollamaClient.chat([{
        role: 'user',
        content: `Generate a 4-6 word thread title for: "${firstMsg.slice(0,100)}". Reply with ONLY the title, no quotes.`,
      }], 0.5);
      await threadsRepo.updateTitle(threadId, title.trim().slice(0, 60) || 'New Thread');
    } catch { /* optional */ }
  }
}

export const chatAgent = new ChatAgent();
