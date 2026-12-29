// AI 立项对话工具共享类型与描述纯函数（消除 toolExecutor 与 toolExecutorMutations 的双向互引）。
import type {
  AppSettings,
  DerivativeSubMode,
  NovelProject,
  ProjectChatCard,
  ProjectCreationMode,
  WriterSkillModule,
} from '../../../shared/types';
import type { FanqieService } from '../fanqieService';
import type { FusionService } from '../fusionService';
import type { StorageService } from '../storageService';
import type { TitleCheckService } from '../titleCheckService';
import type { ParsedToolInvocation } from './toolProtocol';

export interface AgentToolContext {
  readonly project: NovelProject;
  readonly creationMode: ProjectCreationMode;
  readonly derivativeSubMode: DerivativeSubMode;
  readonly referenceBookIds: readonly string[];
  readonly storage: StorageService;
  readonly fanqie: FanqieService;
  readonly fusion: FusionService;
  readonly titleCheck: TitleCheckService;
  readonly loadedSkills: readonly WriterSkillModule[];
  readonly onSkillsAdded: (added: readonly WriterSkillModule[]) => void;
  readonly onProjectMutated: (updated: NovelProject) => void;
  readonly onSettingsMutated: (updated: AppSettings) => void;
}

export interface ToolExecutionOutcome {
  readonly ok: boolean;
  readonly summary: string;
  readonly detail?: string;
  readonly llmResultJson: string;
  readonly card?: ProjectChatCard;
}

export function describeToolStart(inv: ParsedToolInvocation): string {
  switch (inv.tool) {
    case 'search_fanqie_trends':
      return `正在检索番茄热榜与风口对标书${typeof inv.args.keyword === 'string' && inv.args.keyword ? `（${inv.args.keyword}）` : ''}…`;
    case 'inspect_reference_books':
      return '正在调取拆书资产与爆款结构骨架…';
    case 'check_titles_uniqueness':
      return '正在执行全网多源书名深度查重与二创防撞名检测…';
    case 'load_writer_skills':
      return '正在按需动态加载匹配的创作技能规则…';
    case 'apply_project_skills':
      return '正在将选定创作技能挂载至当前作品…';
    case 'save_custom_skill':
      return '正在将新提炼的创作技能保存至全局设置技能库…';
    case 'propose_project_settings':
      return '正在生成结构化作品设定提案卡并校验书名…';
  }
}
