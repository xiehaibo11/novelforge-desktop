import { describe, expect, it, vi } from 'vitest';
import { chapterMetrics, savedWordCount } from '../../src/renderer/app/chapterMetrics';
import { createSessionText, createWriterStatus } from '../../src/renderer/app/sessionText';
import { railWindow, revealTop, RAIL_STRIDE } from '../../src/renderer/components/writerStudio/railWindow';
import { SAMPLE_CHAPTER } from '../writer/fixtures';

describe('桌面端局部刷新', () => {
  it('进度每次变化只通知对应订阅者。开始和结束之外忙碌状态保持不变', () => {
    const status = createWriterStatus();
    const editor = createSessionText();
    const other = createWriterStatus();
    const touched = vi.fn();
    editor.subscribe(touched);
    let busy = false;
    let switches = 0;
    const changes: string[] = [];
    const off = status.subscribe(() => {
      changes.push(status.read());
      if (status.busy() !== busy) switches++;
      busy = status.busy();
    });
    for (let i = 0; i < 500; i++) {
      status.update({ active: true, label: `第 ${i} 字` });
      status.update({ active: true, label: `第 ${i} 字` });
    }
    status.update(null);
    off();
    status.update({ active: true, label: '已退订' });
    expect(changes).toHaveLength(501);
    expect(switches).toBe(2);
    expect(other.busy()).toBe(false);
    expect(touched).not.toHaveBeenCalled();
  });

  it('输入缓冲区独立，换书清空后不再显示旧值', () => {
    const a = createSessionText(), b = createSessionText();
    const onChange = vi.fn();
    const off = a.subscribe(onChange);
    a.write('未保存草稿');
    a.write('未保存草稿');
    expect(a.read()).toBe('未保存草稿');
    expect(b.read()).toBe('');
    a.write('');
    expect(a.read()).toBe('');
    off();
    a.write('新书正文');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('只重算发生变化的章节，保持字数与发布状态一致', () => {
    const a = { ...SAMPLE_CHAPTER, id: 'a', content: ' 文 \n 😃\u3000', publishStatus: 'published' as const };
    const b = { ...SAMPLE_CHAPTER, id: 'b', content: '   ' };
    const book = [a, b];
    const first = chapterMetrics(book);
    expect(first).toMatchObject({ total: 3, published: 1, written: 1, scheduled: 0 });
    expect(chapterMetrics(book)).toBe(first);
    const next = chapterMetrics([a, { ...b, content: '第二章', publishStatus: 'scheduled' }]);
    expect(next).toMatchObject({ total: 6, published: 1, written: 2, scheduled: 1 });
    expect(first.words.get('b')).toBe(0);
    expect(savedWordCount({ ...a, content: '改稿' })).toBe(2);
  });
});

describe('长篇章节目录', () => {
  it('跳到最后一章无需挂载前面全部卡片', () => {
    const height = 640;
    const top = revealTop(1999, 0, height);
    expect(top).toBe(2000 * RAIL_STRIDE - height);
    const last = railWindow(2000, top, height);
    expect(last.end).toBe(2000);
    expect(last.end - last.start).toBeLessThan(20);
    expect(revealTop(0, top, height)).toBe(0);
  });

  it('顶部、滚动中段、窗口缩放、搜索结果骤减及空列表都不越界', () => {
    for (const height of [200, 640, 1800]) {
      for (const count of [0, 1, 80, 6000]) {
        for (const offset of [-100, 0, 411, 35001, 999999]) {
          const { start, end } = railWindow(count, offset, height);
          expect(start).toBeGreaterThanOrEqual(0);
          expect(end).toBeLessThanOrEqual(count);
          expect(end - start).toBeLessThanOrEqual(Math.ceil(height / RAIL_STRIDE) + 13);
          if (count) expect(end).toBeGreaterThan(start);
        }
      }
    }
  });
});
