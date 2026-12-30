// 同一章同一时间只做一件事：精修、AI 写作、发布各要一分钟上下，叠在一起会互相盖掉，或者发出去的和存着的不一样。
const busy = new Map<string, string>();

/** 这一章正在做什么；空着返回 undefined */
export const chapterBusyWith = (chapterId: string): string | undefined => busy.get(chapterId);

export async function withChapterLock<T>(chapterId: string, doing: string, task: () => Promise<T>): Promise<T> {
  const other = busy.get(chapterId);
  if (other) throw new Error(`这一章正在${other}，等它做完再来`);
  busy.set(chapterId, doing);
  try {
    return await task();
  } finally {
    busy.delete(chapterId);
  }
}
