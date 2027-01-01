// 设定提案一键落盘服务：支持「更新到当前作品卡」或「以此新建独立新书（同步初始化角色卡、黄金三章细纲与记忆账本）」。
import { formatChapterTitle } from '../../../shared/chapterTitle';
import type {
  ApplyProjectProposalRequest,
  ChapterItem,
  CharacterCard,
  StoryLedger,
  WorkspaceState,
  WriterFusionDna,
} from '../../../shared/types';
import type { StorageService } from '../storageService';
import { isGarbageOrTitleOnlyName } from '../writer/characterFilter';

export async function applyProjectProposalToWorkspace(
  storage: StorageService,
  req: ApplyProjectProposalRequest,
): Promise<WorkspaceState> {
  const { proposal, action, projectId } = req;
  const now = new Date().toISOString();
  const formattedTitle = proposal.title.trim().startsWith('《')
    ? proposal.title.trim()
    : `《${proposal.title.trim() || '未命名新书'}》`;

  const fusionDna: WriterFusionDna | undefined =
    proposal.creationMode === 'derivative'
      ? {
          ...(proposal.sourceBookIds && proposal.sourceBookIds.length > 0
            ? { sourceBookIds: proposal.sourceBookIds }
            : {}),
          sourceTitles: proposal.sourceBookTitles ?? [],
          worldRule: proposal.premise.slice(0, 320),
          goldenFinger: proposal.goldenFinger.slice(0, 320),
          fusionTraits: proposal.styles.slice(0, 6),
        }
      : undefined;

  if (action === 'create-new') {
    const createdWs = await storage.createProject({
      title: formattedTitle,
      subtitle: proposal.subtitle,
      premise: proposal.premise,
      goldenFinger: proposal.goldenFinger,
      styles: [...proposal.styles],
      targetPlatform: proposal.targetPlatform,
    });
    const newProjId = createdWs.project.id;

    await storage.updateProject(
      {
        ...(proposal.recommendedSkillIds && proposal.recommendedSkillIds.length > 0
          ? { writerSkillIds: [...proposal.recommendedSkillIds] }
          : {}),
        ...(proposal.sourceBookIds && proposal.sourceBookIds.length > 0
          ? { sourceBookIds: [...proposal.sourceBookIds] }
          : {}),
        ...(fusionDna ? { fusionDna } : {}),
      },
      newProjId,
    );

    const starterChars = buildCharacterCards(proposal, now);
    const starterChaps = buildStarterChapters(proposal, now);
    const starterLedger = buildStarterLedger(proposal, starterChars, now);

    if (starterChars.length > 0) {
      await storage.saveCharacters(starterChars, newProjId);
    }
    if (starterChaps.length > 0) {
      await storage.saveChapters(starterChaps, newProjId);
    }
    await storage.saveStoryLedger(starterLedger, newProjId);

    return storage.loadWorkspace();
  }

  // action === 'apply-current'
  await storage.updateProject(
    {
      title: formattedTitle,
      subtitle: proposal.subtitle,
      targetPlatform: proposal.targetPlatform,
      styles: [...proposal.styles],
      premise: proposal.premise,
      goldenFinger: proposal.goldenFinger,
      ...(proposal.recommendedSkillIds && proposal.recommendedSkillIds.length > 0
        ? { writerSkillIds: [...proposal.recommendedSkillIds] }
        : {}),
      ...(proposal.sourceBookIds && proposal.sourceBookIds.length > 0
        ? { sourceBookIds: [...proposal.sourceBookIds] }
        : {}),
      ...(fusionDna ? { fusionDna } : {}),
    },
    projectId,
  );

  // 仅当当前书还没有任何已写正文时，才自动填充初始角色、前三章细纲与开篇账本，保护已有连载章节不被覆盖
  const existingChapters = await storage.getActiveChapters(projectId);
  const hasWrittenBody = existingChapters.some((ch) => ch.content.trim().length > 0);
  if (!hasWrittenBody) {
    const starterChars = buildCharacterCards(proposal, now);
    const starterChaps = buildStarterChapters(proposal, now);
    const starterLedger = buildStarterLedger(proposal, starterChars, now);
    if (starterChars.length > 0) {
      await storage.saveCharacters(starterChars, projectId);
    }
    if (starterChaps.length > 0) {
      await storage.saveChapters(starterChaps, projectId);
    }
    await storage.saveStoryLedger(starterLedger, projectId);
  }

  return storage.loadWorkspace();
}

function extractTraitsFromPersona(persona: string): string[] {
  return persona
    .split(/[，,、；;｜|/（）()\s]+/)
    .map((seg) => seg.trim())
    .filter((seg) => seg.length >= 2 && seg.length <= 10)
    .slice(0, 3);
}

function buildCharacterCards(
  proposal: ApplyProjectProposalRequest['proposal'],
  now: string,
): CharacterCard[] {
  if (!proposal.starterCharacters || proposal.starterCharacters.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const cards: CharacterCard[] = [];
  for (let idx = 0; idx < proposal.starterCharacters.length; idx += 1) {
    const c = proposal.starterCharacters[idx];
    const cleanName = c.name.trim();
    if (!cleanName || seen.has(cleanName) || isGarbageOrTitleOnlyName(cleanName)) continue;
    seen.add(cleanName);
    const ownTraits = c.traits && c.traits.length > 0 ? [...c.traits] : extractTraitsFromPersona(c.persona);
    const noteParts = [
      c.persona.trim(),
      c.secretGoal?.trim() ? `隐藏动机：${c.secretGoal.trim()}` : '',
      c.weakness?.trim() ? `软肋：${c.weakness.trim()}` : '',
      c.relation?.trim() ? `关系：${c.relation.trim()}` : '',
    ].filter((part) => part.length > 0);
    cards.push({
      id: `char-${Date.now()}-${idx}`,
      name: cleanName,
      role: c.role === 'protagonist' && cards.some((x) => x.role === 'protagonist') ? 'ally' : c.role,
      archetype: c.persona.slice(0, 48) || '核心角色',
      traits: ownTraits,
      catchphrase: c.catchphrase ?? '',
      currentState: c.role === 'protagonist' ? '开篇初始处境，面临首轮生存破局' : '开篇待出场',
      notes: `${noteParts.join('｜')}（立项生成于 ${now.slice(0, 10)}）`,
    });
  }
  return cards;
}

function buildStarterChapters(
  proposal: ApplyProjectProposalRequest['proposal'],
  now: string,
): ChapterItem[] {
  if (!proposal.starterChapters || proposal.starterChapters.length === 0) {
    return [];
  }
  return proposal.starterChapters.map((ch, idx) => {
    const chapterNo = ch.chapterNo || idx + 1;
    const rawTitle = ch.title.replace(/^第\s*\d+\s*章[：:\s]*/, '').trim() || `黄金开篇·其${chapterNo}`;
    return {
      id: `chap-${Date.now()}-${idx}`,
      chapterNo,
      title: formatChapterTitle(chapterNo, rawTitle),
      volumeName: '第一卷 · 潜龙破局',
      outlineHook: idx === 0 ? '300字内切入主角迫在眉睫的困境与身份反差' : '承接上章悬念，矛盾升级',
      outlineConflict: ch.outline || '围绕核心脑洞展开正面冲突与金手指兑现',
      outlinePayoff: ch.hook || '阶段反杀兑现爽点，并抛出下一章更大危机钩子',
      memeLine: '',
      content: '',
      status: 'outline',
      updatedAt: now,
    };
  });
}

function buildStarterLedger(
  proposal: ApplyProjectProposalRequest['proposal'],
  chars: readonly CharacterCard[],
  now: string,
): StoryLedger {
  const protag = chars.find((c) => c.role === 'protagonist')?.name ?? '主角';
  return {
    currentTimeLocation: '第 1 章开篇起点',
    protagonistState: `${protag}处于初始绝境，准备首次动用金手指破局`,
    inventory: proposal.goldenFinger ? [proposal.goldenFinger.slice(0, 48)] : [],
    worldRules: [proposal.premise.slice(0, 140)].filter((x) => x.length > 0),
    styleSample: '',
    chapterEvents: [],
    updatedAt: now,
  };
}
