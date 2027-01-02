// 在番茄作家后台页面里执行的脚本：只点官方页面上作者自己也会点的按钮，不碰登录、验证码和风控。

/** 页面脚本统一返回这个结构；ok 为 false 时 message 是给作者看的原因 */
export interface FanqieStepResult {
  readonly ok: boolean;
  readonly message: string;
}

export interface FanqieFillInput {
  readonly bookId: string;
  readonly bookName: string;
  readonly chapterNo: number;
  readonly title: string;
  readonly text: string;
}

const HELPERS = `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const visible = (el) => el.getClientRects().length > 0;
const button = (root, text) => [...root.querySelectorAll('button')].find((b) => visible(b) && b.textContent.trim() === text);
const modals = () => [...document.querySelectorAll('.arco-modal')].filter((m) => visible(m) && m.innerText.trim());
const until = async (check, ms) => { const end = Date.now() + ms; for (;;) { const hit = check(); if (hit) return hit; if (Date.now() > end) return null; await wait(250); } };
const flat = (s) => s.replace(/\\s+/g, ' ').trim();
const fail = (message) => ({ ok: false, message });
const done = (message) => ({ ok: true, message });
`;

function wrap(input: unknown, body: string): string {
  // JSON 里的 U+2028/2029 直接放进脚本会被当成换行
  const json = JSON.stringify(input).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `(async () => { const INPUT = ${json}; ${HELPERS} ${body} })()`;
}

/** 作品列表；没登录或页面还没就绪时返回 null，由调用方重试 */
export const LIST_BOOKS_SCRIPT = wrap(null, `
  if (location.hostname !== 'fanqienovel.com') return null;
  // shortcut: 只读前 50 本，作品更多时再翻页
  const res = await fetch('/api/author/book/book_list/v0/?aid=2503&app_name=muye_novel&page_count=50&page_index=0', { credentials: 'include' });
  const json = await res.json().catch(() => null);
  if (!json || json.code !== 0) return null;
  return (json.data?.book_list ?? []).map((b) => ({ id: String(b.book_id), name: String(b.book_name) }));
`);

/** 番茄上最新一章的章号，包含审核中的；一章都没有时是 0，读取失败返回 null */
export function latestChapterNoScript(bookId: string): string {
  return wrap({ bookId }, `
    const res = await fetch('/api/author/chapter/chapter_list/v1?aid=2503&app_name=muye_novel&book_id=' + INPUT.bookId + '&page_index=0&page_count=15&status=0&sort=', { credentials: 'include' });
    const json = await res.json().catch(() => null);
    if (!json || json.code !== 0) return null;
    const numbers = (json.data?.item_list ?? []).map((c) => Number(/^第\\s*(\\d+)\\s*章/.exec(c.title)?.[1] ?? c.index));
    return Math.max(0, ...numbers.filter(Number.isFinite));
  `);
}

/** 填章号、标题和正文，并逐段比对 */
export function fillChapterScript(input: FanqieFillInput): string {
  return wrap(input, `
    const ready = await until(() => /\\/publish\\/\\d+/.test(location.pathname)
      && document.querySelector('input.serial-input')
      && document.querySelector('input[placeholder="请输入标题"]') && document.querySelector('.ProseMirror')
      && document.body.innerText.includes(INPUT.bookName), 20000);
    if (!ready || !location.pathname.includes('/' + INPUT.bookId + '/')) return fail('番茄的写作页没有打开，或者打开的不是《' + INPUT.bookName + '》');
    for (let i = 0; i < 4; i += 1) { const guide = document.querySelector('.guide-card-footer-btn'); if (!guide) break; guide.click(); await wait(300); }
    button(document, '知道了')?.click();
    const editor = document.querySelector('.ProseMirror');
    const existing = editor.innerText.trim();
    if (existing && existing !== '请输入正文' && !existing.includes('试试AI开书灵感')) return fail('番茄的写作页里已经有内容，没有覆盖');
    const setValue = (el, value) => {
      el.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.blur();
    };
    const numberInput = document.querySelector('input.serial-input');
    const titleInput = document.querySelector('input[placeholder="请输入标题"]');
    if (!numberInput || !titleInput) return fail('番茄写作页缺少章号或标题输入框');
    setValue(numberInput, String(INPUT.chapterNo));
    setValue(titleInput, INPUT.title);
    editor.focus();
    const data = new DataTransfer();
    data.setData('text/plain', INPUT.text);
    editor.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    const want = INPUT.text.split('\\n').map((l) => l.trim()).filter(Boolean).join('|');
    const same = await until(() => [...editor.querySelectorAll('p')].map((p) => p.innerText.trim()).filter(Boolean).join('|') === want, 6000);
    if (!same) return fail('填进番茄的正文和软件里的不一致，已停下');
    if (numberInput.value !== String(INPUT.chapterNo) || titleInput.value !== INPUT.title) return fail('章号或标题没有填对，已停下（标题可能太长）');
    // 等字数刷新再存，太早会存成空章
    await until(() => /正文字数\\s*[1-9]/.test(document.body.innerText), 10000);
    const draftId = /\\/publish\\/(\\d+)/.exec(location.pathname)[1];
    const heading = '第' + INPUT.chapterNo + '章 ' + INPUT.title;
    // 番茄自动保存时会忽略「存草稿」，页面上的「已保存」也不可靠：以草稿接口里的章名和字数为准，没存对就再点
    for (let i = 0; i < 12; i += 1) {
      button(document, '存草稿')?.click();
      await wait(1500);
      const res = await fetch('/api/author/chapter/draft_list/v1?aid=2503&app_name=muye_novel&book_id=' + INPUT.bookId + '&page_index=0&page_count=100&status=0&sort=', { credentials: 'include' }).catch(() => null);
      const json = await res?.json().catch(() => null);
      const draft = (json?.data?.draft_list ?? json?.data?.item_list ?? []).find((d) => String(d.item_id) === draftId);
      const words = Number(/正文字数\\s*(\\d+)/.exec(document.body.innerText)?.[1]);
      if (draft && words > 0 && draft.word_number === words && flat(draft.title) === flat(heading)) return done('');
    }
    return fail('番茄没有保存成功，请检查网络');
  `);
}

/** 从「下一步」走到提交：错别字提示、全面检测、发布设置。遇到没见过的弹窗就停，不猜 */
export function submitChapterScript(input: { chapterNo: number; title: string; usedAi: boolean }): string {
  return wrap(input, `
    const next = document.querySelector('button.auto-editor-next') ?? button(document, '下一步');
    if (!next) return fail('没有找到番茄的「下一步」按钮');
    next.click();
    const handled = new WeakSet();
    let typo = false;
    let strange = null;
    let strangeSince = 0;
    const settings = await (async () => {
      const end = Date.now() + 75000;
      while (Date.now() < end) {
        await wait(400);
        const open = modals().filter((m) => !handled.has(m));
        const confirm = open.find((m) => m.classList.contains('publish-confirm-container-new'));
        if (confirm) return confirm;
        const modal = open[0];
        if (!modal) continue;
        const step = /错别字/.test(modal.innerText) ? button(modal, '提交')
          : /请选择内容检测方式/.test(modal.innerText) ? button(modal, '全面检测') ?? button(modal, '仅基础检测')
          : modal.classList.contains('auto-editor-audit-modal') ? button(modal, '我知道了') : null;
        if (step) { if (/错别字/.test(modal.innerText)) typo = true; handled.add(modal); step.click(); continue; }
        if (strange !== modal) { strange = modal; strangeSince = Date.now(); }
        else if (Date.now() - strangeSince > 2500) return flat(modal.innerText).slice(0, 160);
      }
      return null;
    })();
    if (typeof settings === 'string') return fail('番茄弹出提示：' + settings);
    if (!settings) return fail('番茄检测后没有进入发布设置，可能有风险提示，请在番茄窗口里查看');
    const heading = '第' + INPUT.chapterNo + '章 ' + INPUT.title;
    if (!flat(settings.innerText).includes(flat(heading))) return fail('番茄发布设置里的章节名对不上，已停下');
    const answer = INPUT.usedAi ? '是' : '否';
    const label = [...settings.querySelectorAll('label')].find((l) => l.textContent.trim() === answer);
    if (label) { label.click(); await wait(400); }
    if (!label?.querySelector('input')?.checked) return fail('番茄的「是否使用AI」没有选上，已停下');
    const submit = button(settings, '确认提交');
    if (!submit) return fail('没有找到番茄的「确认提交」按钮');
    submit.click();
    const ok = await until(() => /已提交/.test(document.body.innerText) || location.pathname.includes('/chapter-manage/'), 15000);
    return ok ? done('已提交番茄审核' + (typo ? '（番茄提示有疑似错别字，已按原文提交）' : '')) : fail('点了提交，但番茄没有提示成功，请到番茄「章节管理」确认');
  `);
}
