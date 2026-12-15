import { DEFAULT_PROJECT } from '../../../shared/constants';

export const CODER_SIGNAL_REGEX =
  /程序员|代码|Bug|PR|热更新|热更|源码|屎山|空指针|内存泄漏|架构师|调试终端|单元测试|开源|404/i;

export function isStarterCoderProject(title: string, premise: string): boolean {
  const t = title.trim();
  const p = premise.trim();
  if (p === DEFAULT_PROJECT.premise.trim() || t === DEFAULT_PROJECT.title.trim()) {
    return true;
  }
  return (
    /穿进自己写的屎山网文|天道报错404|源码热更新终端|全栈程序员林默/.test(`${t} ${p}`)
  );
}

export const TITLE_STOP_PHRASES = new Set<string>([
  '我的',
  '你的',
  '他的',
  '这个',
  '那个',
  '怎么',
  '什么',
  '一个',
  '开始',
  '之后',
  '以后',
  '第一季',
  '第二季',
  '全本',
  '免费',
  '无女主',
  '单女主',
  '多女主',
  '无系统',
  '系统',
  '爽文',
  '小说',
  '故事',
  '脑洞',
  '热榜',
  '男频',
  '女频',
  '热门',
  '完结',
  '连载',
]);

export function extractCleanTokensFromText(raw: string): string[] {
  const cleaned = raw
    .replace(/[《》【】\[\]()（）<>「」『』]/g, ' ')
    .replace(/第[一二三四五六七八九十\d]+[季部卷章]/g, ' ')
    .replace(/[，。！？：；、,.!?:;“”‘’'"~—…·\-_+/\\|]/g, ' ');
  const parts = cleaned
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !TITLE_STOP_PHRASES.has(s));

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (tok: string): void => {
    const trimmed = tok.replace(/^(我在|我靠|我把|我是|你怎么|你居然|刚想|开局|穿越|穿书)/, '').trim();
    const candidate = trimmed.length >= 2 && trimmed.length <= 8 ? trimmed : tok.slice(0, 6);
    if (
      candidate.length >= 2 &&
      !TITLE_STOP_PHRASES.has(candidate) &&
      !seen.has(candidate)
    ) {
      seen.add(candidate);
      out.push(candidate);
    }
  };

  for (const part of parts) {
    if (part.length <= 8) {
      push(part);
    } else {
      // 从较长子句中截取核心动作/实体片段
      const segments = part.split(/(?:的|了|里|中|后|前|成|把|被|在|是|就|却|竟|都)/);
      for (const seg of segments) {
        if (seg.length >= 2 && seg.length <= 7) {
          push(seg);
        }
      }
    }
  }
  return out;
}
