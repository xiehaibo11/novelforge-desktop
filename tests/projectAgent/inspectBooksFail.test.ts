import { describe, expect, it } from 'vitest';
import { DEFAULT_PROJECT } from '@shared/constants';
import { executeProjectAgentTool, type AgentToolContext } from '../../src/main/services/projectAgent/toolExecutor';

describe('对话里现拆对标书', () => {
  it('AI 没拆成时不让整轮对话报错，原因写进工具结果', async () => {
    const ctx = {
      project: DEFAULT_PROJECT, referenceBookIds: [],
      storage: { getDeconstructedBooks: async () => [] },
      fanqie: { fetchRanking: async () => ({ books: [{ bookId: 'b1', title: '榜上某书' }] }) },
      fusion: { deconstructBook: async () => { throw new Error('还没接入 AI'); } },
    } as unknown as AgentToolContext;
    const outcome = await executeProjectAgentTool(ctx, { tool: 'inspect_reference_books', args: { deconstructFanqieBookId: 'b1' } });
    expect(outcome.ok).toBe(true);
    expect(outcome.summary).toContain('「榜上某书」现拆没拆成（还没接入 AI）');
  });
});
