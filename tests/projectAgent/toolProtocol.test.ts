import { describe, expect, it } from 'vitest';
import {
  createVisibleStreamFilter,
  parseAgentTurnOutput,
} from '../../src/main/services/projectAgent/toolProtocol';

describe('流式标签静音过滤器与鲁棒工具协议解析', () => {
  it('跨任意碎片边界实时透传正文，并完全静音 <tool_call>、```tool_call 与 <suggestions>', () => {
    let visible = '';
    const filter = createVisibleStreamFilter((chunk) => {
      visible += chunk;
    });
    const raw =
      '我先帮你查重书名。<tool_call>{"tool":"check_titles_uniqueness","args":{"candidates":[{"title":"《万法勘误录》","angle":"器物"}]}}</tool_call>查重后再看热榜。```tool_call\n{"tool":"search_fanqie_trends","args":{"channel":"male"}}\n```最后给你建议。<suggestions>["继续细化金手指","换一批书名"]</suggestions>';

    for (let step = 0; step < raw.length; step += 5) {
      filter.push(raw.slice(step, step + 5));
    }
    filter.flush();

    expect(visible).toBe('我先帮你查重书名。查重后再看热榜。最后给你建议。');

    const parsed = parseAgentTurnOutput(raw);
    expect(parsed.toolCalls).toHaveLength(2);
    expect(parsed.toolCalls[0]?.tool).toBe('check_titles_uniqueness');
    expect(parsed.toolCalls[1]?.tool).toBe('search_fanqie_trends');
    expect(parsed.suggestions).toEqual(['继续细化金手指', '换一批书名']);
  });

  it('安全丢弃未知工具名、清理未闭合标签残余，并支持按换行回退解析追问建议', () => {
    const dirty = [
      '这是主回复正文。',
      '<tool_call>{"tool":"delete_entire_disk","args":{}}</tool_call>',
      '<tool_call>{bad json</tool_call>',
      '<suggestions>\n1. 帮我优化黄金三章钩子\n2. 切换到穿书反派视角\n</suggestions>',
      '<tool_call>{"tool":"load_writer_skills"',
    ].join('\n');

    const parsed = parseAgentTurnOutput(dirty);
    expect(parsed.toolCalls).toHaveLength(0);
    expect(parsed.visibleText).toBe('这是主回复正文。');
    expect(parsed.suggestions).toEqual(['帮我优化黄金三章钩子', '切换到穿书反派视角']);
  });
});
