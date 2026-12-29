// 设定提案一键落盘服务：支持「更新到当前作品卡」或「以此新建独立新书（同步初始化角色卡、黄金三章细纲与记忆账本）」。
import type {
  ApplyProjectProposalRequest,
  ChapterItem,
  CharacterCard,
  StoryLedger,
  WorkspaceState,
  WriterFusionDna,
} from '../../../shared/types';
import type { StorageService } from '../storageService';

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

  // 仅当当前书还没有任何已写正文时，才自动填充初始角色与前三章细纲，保护已有连载章节不被覆盖
  const existingChapters = await storage.getActiveChapters(projectId);
  const hasWrittenBody = existingChapters.some((ch) => ch.content.trim().length > 0);
  if (!hasWrittenBody) {
    const starterChars = buildCharacterCards(proposal, now);
    const starterChaps = buildStarterChapters(proposal, now);
    if (starterChars.length > 0) {
      await storage.saveCharacters(starterChars, projectId);
    }
    if (starterChaps.length > 0) {
      await storage.saveChapters(starterChaps, projectId);
    }
  }

  return storage.loadWorkspace();
}

function buildCharacterCards(
  proposal: ApplyProjectProposalRequest['proposal'],
  now: string,
): CharacterCard[] {
  if (!proposal.starterCharacters || proposal.starterCharacters.length === 0) {
    return [];
  }
  return proposal.starterCharacters.map((c, idx) => ({
    id: `char-${Date.now()}-${idx}`,
    name: c.name,
    role: c.role,
    archetype: c.persona.slice(0, 36) || '核心角色',
    traits: proposal.styles.slice(0, 3),
    catchphrase: c.catchphrase ?? '',
    currentState: idx === 0 ? '开篇初始处境，面临首轮生存破局' : '登场待互动',
    notes: `${c.persona}${c.secretGoal ? `｜隐藏动机：${c.secretGoal}` : ''}（立项生成于 ${now.slice(0, 10)}）`,
  }));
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
    const rawTitle = ch.title.replace(/^第\s*\d+\s*章\s*/, '').trim() || `黄金开篇·其${chapterNo}`;
    return {
      id: `chap-${Date.now()}-${idx}`,
      chapterNo,
      title: `第${chapterNo}章 ${rawTitle}`,
      volumeName: '第一卷 潜龙破局',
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
