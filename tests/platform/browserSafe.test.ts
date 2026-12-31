import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// 核心代码要在界面层（浏览器环境）里跑：从入口出发能走到的文件，都不许碰 Node 或 Electron。
const ROOT = path.resolve(__dirname, '../..');
const ENTRY = path.join(ROOT, 'src/main/core.ts');

const NODE_BUILTINS = new Set(['fs', 'path', 'os', 'child_process', 'util', 'url', 'crypto', 'stream', 'buffer', 'events', 'http', 'https', 'net']);
const IMPORT_RE = /(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g;
const FORBIDDEN_GLOBALS: readonly [string, RegExp][] = [
  ['Buffer', /(?<![.\w])Buffer\b/],
  ['process.', /(?<![.\w])process\./],
  ['__dirname', /\b__dirname\b/],
  ['require(', /(?<![.\w])require\(/],
];

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

function resolveImport(fromFile: string, spec: string): string | null {
  const base = path.resolve(path.dirname(fromFile), spec);
  for (const candidate of [`${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), base]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function scanFrom(entry: string): { files: string[]; problems: string[] } {
  const seen = new Set<string>();
  const problems: string[] = [];
  const queue = [entry];
  while (queue.length > 0) {
    const file = queue.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    const rel = path.relative(ROOT, file);
    const code = stripComments(fs.readFileSync(file, 'utf8'));
    for (const match of code.matchAll(IMPORT_RE)) {
      const spec = match[1];
      if (spec.startsWith('.')) {
        const target = resolveImport(file, spec);
        if (target) queue.push(target);
        else problems.push(`${rel}: 找不到 ${spec}`);
      } else if (spec.startsWith('node:') || spec === 'electron' || NODE_BUILTINS.has(spec)) {
        problems.push(`${rel}: 引用了 ${spec}`);
      }
    }
    for (const [name, pattern] of FORBIDDEN_GLOBALS) {
      if (pattern.test(code)) problems.push(`${rel}: 用了 ${name}`);
    }
  }
  return { files: [...seen], problems };
}

describe('核心代码可以在界面层运行', () => {
  it('从 createCore 出发走不到任何 node:*、electron 或 Node 全局变量', () => {
    const { files, problems } = scanFrom(ENTRY);
    expect(problems).toEqual([]);
    // 扫描真的铺开了：各领域服务和通道都在图里，而 Node 版宿主实现不在
    const rels = files.map((file) => path.relative(ROOT, file));
    expect(rels.length).toBeGreaterThan(200);
    expect(rels).toContain(path.join('src/main/services/storage/envelope.ts'));
    expect(rels).toContain(path.join('src/main/ipc/channels/writer.ts'));
    expect(rels).not.toContain(path.join('src/main/platform/node.ts'));
  });

  it('扫描能认出违规写法', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nf-browser-safe-'));
    try {
      const bad = path.join(dir, 'bad.ts');
      fs.writeFileSync(bad, "import fs from 'node:fs/promises';\nconst a = Buffer.from('x');\nconst b = process.env.HOME;\n// process.cwd() 只在注释里\nconst ok = getPlatform().process.run;\n");
      expect(scanFrom(bad).problems).toEqual([
        'bad.ts: 引用了 node:fs/promises',
        'bad.ts: 用了 Buffer',
        'bad.ts: 用了 process.',
      ].map((line) => path.join(path.relative(ROOT, dir), line)));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
