// 拆书契约：拆书请求与拆书结果。
import type { FanqieBook } from './fanqie';

export interface SourceChapterRef {
  readonly order: number;
  readonly title: string;
  readonly volumeName?: string;
}

export interface DeconstructRequest {
  book: Pick<FanqieBook, 'bookId' | 'title' | 'author' | 'category' | 'tags' | 'abstract' | 'sampleText'> & {
    sourceChapterCount?: number;
    sourceVolumes?: readonly string[];
    sourceChapters?: readonly SourceChapterRef[];
  };
  useLlm?: boolean;
}

export interface DeconstructedBook {
  id: string;
  bookId: string;
  title: string;
  author: string;
  category: string;
  coreHook: string;
  goldenFingerPattern: string;
  pacingBeats: string[];
  comedyAndMemeTechniques: string[];
  protagonistArchetype: string;
  dialogueRatio: number;
  conflictDensity: number;
  tags: string[];
  mode: 'local' | 'llm';
  analyzedAt: string;
  /** 参考书实际总章节数（自动同步全书目录或解析导入文本章节得到） */
  sourceChapterCount?: number;
  /** 参考书分卷名称列表 */
  sourceVolumes?: string[];
  /** 参考书完整章节目录索引（用于「整书全章参考」逐章对标节奏，最多保留 2000 章） */
  sourceChapters?: SourceChapterRef[];
}
