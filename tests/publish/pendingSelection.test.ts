import { expect, it } from 'vitest';
import type { ChapterItem, ChapterPublishStatus } from '@shared/types';
import { pendingChapterIds } from '../../src/renderer/components/publishCenter/publishHelpers';
import { createPlaceholderChapter } from '../../src/renderer/components/writerStudio/writerStudioHelpers';

it('待发的章只算写了正文、还没发布的', () => {
  const chapter = (id: string, content: string, publishStatus?: ChapterPublishStatus): ChapterItem => ({
    ...createPlaceholderChapter(1), id, content, publishStatus,
  });
  expect(
    pendingChapterIds([
      chapter('已发布', '正文', 'published'),
      chapter('没发成功', '正文', 'failed'),
      chapter('排了期', '正文', 'scheduled'),
      chapter('没排期', '正文'),
      chapter('空章', ' \n ', 'scheduled'),
    ]),
  ).toEqual(['没发成功', '排了期', '没排期']);
});
