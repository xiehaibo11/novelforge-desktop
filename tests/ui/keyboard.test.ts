import { describe, expect, it } from 'vitest';
import { isEnterKey } from '../../src/renderer/components/ui/keyboard';

function press(key: string, keyCode: number, isComposing = false): Parameters<typeof isEnterKey>[0] {
  return { key, keyCode, nativeEvent: { isComposing } };
}

describe('回车提交与输入法选字', () => {
  it('普通回车算提交', () => {
    expect(isEnterKey(press('Enter', 13))).toBe(true);
  });

  it('输入法正在选字时按回车不算（Chromium 会标 isComposing）', () => {
    expect(isEnterKey(press('Enter', 13, true))).toBe(false);
  });

  it('WebKit 确认候选词那一下 isComposing 已是 false，靠 keyCode 229 认出来', () => {
    expect(isEnterKey(press('Enter', 229))).toBe(false);
  });

  it('别的键不算', () => {
    expect(isEnterKey(press('a', 65))).toBe(false);
  });
});
