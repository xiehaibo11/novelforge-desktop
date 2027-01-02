// 只在桌面自测模式运行。用临时书库验证真实 WebView 编辑和切页，不发起模型请求。
import { getPlatform } from '../../../main/platform';
import { assetsFileName } from '../../../main/services/storage/normalizers';
import { chapterMetrics } from '../../app/chapterMetrics';

async function waitFor<T>(find: () => T | null | undefined, what: string): Promise<T> {
  const end = performance.now() + 12000;
  while (performance.now() < end) {
    const result = find();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  throw new Error(`没有等到${what}`);
}

async function selectView(label: string): Promise<void> {
  const tab = await waitFor(() => Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'))
    .find((el) => el.textContent?.includes(label)), label);
  tab.click();
  await waitFor(() => tab.getAttribute('aria-current') === 'page', label);
}

function enter(el: HTMLTextAreaElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  if (!setter) throw new Error('无法操作当前编辑器');
  setter.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
}

export async function checkDesktop(): Promise<string> {
  const api = window.desktopApi;
  if (!api) throw new Error('桌面接口未挂载');
  const started = performance.now();
  const result = await api.loadWorkspace();
  const loadMs = Math.round(performance.now() - started);
  if (!result.ok) throw new Error(result.error.message);
  const { project, projects, chapters } = result.data;
  const read = getPlatform().fs.readBookCounts;
  if (!read) throw new Error('缺少原生书库统计');
  const [counts] = await read([assetsFileName(project.id)]);
  if (!counts || counts.chapterCount !== chapters.length || counts.totalWordCount !== chapterMetrics(chapters).total) {
    throw new Error('原生统计和编辑器字数不一致');
  }
  await selectView('章节写作');
  const editor = await waitFor(() => document.querySelector<HTMLTextAreaElement>('textarea[placeholder^="在此撰写本章正文"]'), '章节编辑器');
  const active = await waitFor(() => document.querySelector<HTMLElement>('[data-chapter-id][aria-current]'), '恢复当前章节');
  const rail = active.closest<HTMLElement>('[data-nf-rail]');
  if (!rail) throw new Error('没有找到章节目录');
  if (chapters.length > 100) {
    const id = active.dataset.chapterId;
    const firstId = chapters[0].id;
    rail.scrollTop = 0;
    await waitFor(() => rail.querySelector('[data-chapter-id]')?.getAttribute('data-chapter-id') === firstId, '首章');
    const first = rail.querySelector<HTMLElement>('[data-chapter-id]');
    if (!first || first.offsetHeight !== 112) throw new Error('章节卡高度和目录步长不匹配');
    first.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await waitFor(() => rail.querySelector(`[data-chapter-id="${CSS.escape(chapters[chapters.length - 1].id)}"]`), '末章');
    if (id === chapters[chapters.length - 1].id && !rail.querySelector('[aria-current]')) {
      throw new Error('未显示正在编辑的章节');
    }
    if (rail.querySelectorAll('[data-chapter-id]').length > Math.ceil(rail.clientHeight / 120) + 14) {
      throw new Error('目录挂载了过多屏外章节');
    }
  }
  const stored = chapters.find((ch) => ch.id === active.dataset.chapterId);
  const needsReview = Boolean(stored?.incompleteReason || stored?.reviewReason);
  const confirmation = (): HTMLButtonElement | undefined => Array.from(document.querySelectorAll('button'))
    .find((b) => b.textContent?.includes('我已读完并确认本章完整'));
  if (needsReview && !confirmation()) throw new Error('书库重开后未显示待核稿提示');
  const original = editor.value;
  const t0 = performance.now();
  for (let i = 0; i < 20; i++) enter(editor, original + String(i));
  const inputMs = Math.round(performance.now() - t0);
  const draft = original + '临时书库输入校验。';
  enter(editor, draft);
  await waitFor(() => Array.from(document.querySelectorAll('button')).some((b) => b.textContent?.trim() === '保存本章' && !b.disabled), '手写修改生效');
  if (needsReview && !confirmation()?.disabled) throw new Error('未保存的编辑不应解除复核');
  await selectView('去AI味');
  const lab = await waitFor(() => document.querySelector<HTMLTextAreaElement>('textarea[placeholder^="在此粘贴或撰写"]'), '精修编辑器');
  const prior = lab.value;
  enter(lab, '独立编辑区输入校验。');
  await selectView('章节写作');
  if (editor.value !== draft) throw new Error('切页丢失写作草稿');
  await selectView('去AI味');
  if (lab.value !== '独立编辑区输入校验。') throw new Error('切页丢失精修草稿');
  enter(lab, prior);
  await selectView('章节写作');
  enter(editor, original);
  const rows = document.querySelectorAll('[data-chapter-id]');
  const bar = document.querySelector<HTMLElement>('[role=progressbar] > div');
  if (!rows.length || !bar || getComputedStyle(bar).transform === 'none') throw new Error('目录或进度条未渲染');
  const next = await api.loadWorkspace();
  if (!next.ok || next.data.chapters.some((ch, i) => ch.content !== chapters[i]?.content)) {
    throw new Error('测试输入意外改变了存档');
  }
  return `${projects.length} 本书，当前 ${chapters.length} 章，目录挂载 ${rows.length} 行，书库复读 ${loadMs} ms，20 次输入事件 ${inputMs} ms，双编辑区切页通过${needsReview ? '，待核稿提示与确认保护通过' : ''}`;
}
