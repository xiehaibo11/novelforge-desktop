// 组件库样张，仅开发用：npx vite --port 5199 后打开 /ui-gallery.html，应用本身不引用这个目录。
// ?theme=obsidian 换主题；?part=forms,overlays 只看其中几块（controls / forms / overlays）；?shot=1 把弹层全部摆开方便截图，?shot=busy 再加锁定状态。
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { THEME_PRESETS } from '@shared/constants';
import { applyDocumentTheme } from '@renderer/app/appHelpers';
import '@renderer/index.css';
import { ToggleChip } from '../ToggleChip';
import { GalleryControls } from './GalleryControls';
import { GalleryForms } from './GalleryForms';
import { GalleryOverlays } from './GalleryOverlays';

const params = new URLSearchParams(window.location.search);
const theme = THEME_PRESETS.find((preset) => preset.id === params.get('theme')) ?? THEME_PRESETS[0];
const parts = params.get('part')?.split(',') ?? ['controls', 'forms', 'overlays'];
applyDocumentTheme(theme.id, 'theme-default');

function goTheme(id: string): void {
  params.set('theme', id);
  window.location.search = params.toString();
}

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('ui-gallery.html 里没有 #root');

createRoot(rootEl).render(
  <StrictMode>
    {/* 应用的 html/body/#root 不滚动，这一页得自己带滚动条 */}
    <div className="h-full overflow-y-auto">
      <main className="max-w-[1100px] mx-auto p-4 space-y-3">
        <header className="flex flex-wrap items-center gap-2">
          <h1 className="text-base font-semibold text-slate-100 mr-2">组件库样张 · {theme.label}</h1>
          {THEME_PRESETS.map((preset) => (
            <ToggleChip key={preset.id} selected={preset.id === theme.id} onClick={() => goTheme(preset.id)}>
              {preset.label}
            </ToggleChip>
          ))}
        </header>
        {parts.includes('controls') && <GalleryControls />}
        {parts.includes('forms') && <GalleryForms />}
        {parts.includes('overlays') && <GalleryOverlays shot={params.get('shot')} />}
      </main>
    </div>
  </StrictMode>,
);
