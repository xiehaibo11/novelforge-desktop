import { describe, expect, it } from 'vitest';
import { DeAiService } from '../../src/main/services/deAiService';
import { rewriteLocally } from '../../src/main/services/deAi/rewriteLocally';
import { buildLineDiff } from '../../src/main/services/deAi/lineDiff';
import { splitDialogueSegments } from '../../src/main/services/deAi/textUtils';
import { createUnconfiguredLlm } from './fixtures';

const localOptions = {
  mode: 'local' as const,
  intensity: 'medium' as const,
  preserveDialogue: false,
  styleTags: [],
};

describe('本地去 AI 味规则', () => {
  it('D8: 识别半角 "…" 对话，且台词整段不被当作旁白改写', () => {
    const segments = splitDialogueSegments('他说"先别急，我们再想想"，然后走了。');
    expect(segments).toEqual([
      { isDialogue: false, text: '他说' },
      { isDialogue: true, text: '"先别急，我们再想想"' },
      { isDialogue: false, text: '，然后走了。' },
    ]);
  });

  it('D10: 「心中不由得一沉」替换文本不再向旁白插入中文引号', () => {
    const { rewrittenText } = rewriteLocally('林默心中不由得一沉。', localOptions);
    expect(rewrittenText).toContain('心里咯噔一沉');
    expect(rewrittenText).not.toMatch(/[“”]/);
  });

  it('D11: 单行与多行混比时两侧使用同一切分粒度，不产生虚假的删除行', () => {
    const diff = buildLineDiff('A。B。', 'A。B。\nC。');
    expect(diff).toEqual([
      { type: 'same', text: 'A。B。' },
      { type: 'added', text: 'C。' },
    ]);
  });

  it('D12: 本地改写保留段首全角缩进，只裁剪半角空白', async () => {
    const { rewrittenText } = rewriteLocally('　　林默走进大殿。', localOptions);
    expect(rewrittenText.startsWith('　　林默')).toBe(true);

    const service = new DeAiService(async () => createUnconfiguredLlm());
    const result = await service.rewriteDeAi('　　林默走进大殿。\n', localOptions);
    expect(result.rewrittenText.startsWith('　　')).toBe(true);
    expect(result.rewrittenText.endsWith('\n')).toBe(false);
  });
});
