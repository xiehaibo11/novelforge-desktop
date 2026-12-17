import type {
  ChapterItem,
  NovelProject,
  PublishActionMode,
  PublishApiConfig,
} from '../../../shared/types';
import { buildGitHubHeaders, fetchJsonWithTimeout, extractApiErrorDetail, isRecord } from './publishHttp';
import { countNonWsChars, sanitizeFileSlug } from './publishFormat';

export async function publishSingleChapterViaGitHub(
  config: PublishApiConfig,
  project: NovelProject,
  chapter: ChapterItem,
  cleanContent: string,
  mode: PublishActionMode,
  scheduledAt?: string,
): Promise<{ remoteId?: string; remoteUrl?: string; message: string }> {
  const owner = config.githubOwner.trim();
  const repo = config.githubRepo.trim();
  const branch = config.githubBranch.trim() || 'main';
  const dir = (config.githubDir.trim() || 'chapters').replace(/^\/+|\/+$/g, '');
  if (!owner || !repo || !config.githubToken.trim()) {
    throw new Error('GitHub Owner、仓库名或 Personal Access Token 未配置完整');
  }

  const paddedNo = String(chapter.chapterNo).padStart(3, '0');
  const fileName = `${paddedNo}-${sanitizeFileSlug(chapter.title)}.md`;
  const repoPath = dir ? `${dir}/${fileName}` : fileName;
  const encodedPath = repoPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const baseApiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;

  // 先探测远端文件是否已存在，若存在则携带 sha 覆盖更新
  let existingSha: string | undefined;
  try {
    const probe = await fetchJsonWithTimeout(
      `${baseApiUrl}?ref=${encodeURIComponent(branch)}`,
      {
        method: 'GET',
        headers: buildGitHubHeaders(config),
      },
      [config.githubToken],
    );
    if (probe.ok && isRecord(probe.parsed) && typeof probe.parsed.sha === 'string') {
      existingSha = probe.parsed.sha;
    }
  } catch {
    // ignore probe failure; PUT will report actual auth/network issue
  }

  const authorNote = chapter.authorNote?.trim() || config.defaultAuthorNote.trim();
  const markdownDoc = [
    '---',
    `book: "${project.title.replace(/"/g, '\\"')}"`,
    `volume: "${(chapter.volumeName || '正文卷').replace(/"/g, '\\"')}"`,
    `chapterNo: ${chapter.chapterNo}`,
    `title: "${chapter.title.replace(/"/g, '\\"')}"`,
    `wordCount: ${countNonWsChars(cleanContent)}`,
    `publishMode: "${mode}"`,
    ...(scheduledAt ? [`scheduledAt: "${scheduledAt}"`] : []),
    `updatedAt: "${new Date().toISOString()}"`,
    '---',
    '',
    `# ${chapter.title}`,
    '',
    cleanContent,
    ...(authorNote ? ['', '---', '', `> **作家的话**：${authorNote}`] : []),
    '',
  ].join('\n');

  const res = await fetchJsonWithTimeout(
    baseApiUrl,
    {
      method: 'PUT',
      headers: buildGitHubHeaders(config),
      body: JSON.stringify({
        message: `${existingSha ? 'update' : 'publish'}: ${chapter.title}`,
        content: Buffer.from(markdownDoc, 'utf8').toString('base64'),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    },
    [config.githubToken],
  );

  if (!res.ok) {
    throw new Error(extractApiErrorDetail(res.parsed, res.status, res.rawText));
  }

  const parsed = isRecord(res.parsed) ? res.parsed : {};
  const contentObj = isRecord(parsed.content) ? parsed.content : {};
  const remoteUrl = typeof contentObj.html_url === 'string' ? contentObj.html_url : undefined;
  const remoteId = typeof contentObj.sha === 'string' ? contentObj.sha.slice(0, 10) : undefined;
  return {
    ...(remoteId ? { remoteId } : {}),
    ...(remoteUrl ? { remoteUrl } : {}),
    message: existingSha
      ? `已更新 GitHub 连载章节 ${repoPath}`
      : `已提交发布至 GitHub 仓库 ${repoPath}`,
  };
}
