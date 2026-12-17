import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { net, protocol } from 'electron';

// 注册 novelforge-media:// 协议（注意 registerSchemesAsPrivileged 必须在 app ready 前由入口调用）
// 严格限定仅读取本地 video-studio 目录内渲染的素材与成片，阻止路径穿越
export function registerNovelforgeMediaProtocol(videoMediaRoot: string): void {
  protocol.handle('novelforge-media', (request) => {
    try {
      const parsed = new URL(request.url);
      const rawPath = parsed.searchParams.get('path') ?? '';
      if (!rawPath) {
        return new Response('Missing media path', { status: 400 });
      }
      const resolved = path.resolve(rawPath);
      if (resolved !== videoMediaRoot && !resolved.startsWith(`${videoMediaRoot}${path.sep}`)) {
        return new Response('Forbidden media path', { status: 403 });
      }
      return net.fetch(pathToFileURL(resolved).toString(), { headers: request.headers });
    } catch {
      return new Response('Invalid media URL', { status: 400 });
    }
  });
}
