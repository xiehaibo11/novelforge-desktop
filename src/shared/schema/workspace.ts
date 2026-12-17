// 工作区契约：工作区状态与文件导入导出。
import type { DeconstructedBook } from './deconstruct';
import type { DramaEpisode } from './drama';
import type { FusionBlueprint } from './fusion';
import type { NovelProject, ProjectSummary } from './project';
import type { AppSettings } from './settings';
import type { ChapterItem, CharacterCard, ForeshadowItem, StoryLedger } from './writer';

export interface WorkspaceState {
  project: NovelProject;
  projects: ProjectSummary[];
  chapters: ChapterItem[];
  characters: CharacterCard[];
  foreshadows: ForeshadowItem[];
  storyLedger: StoryLedger;
  deconstructedBooks: DeconstructedBook[];
  fusionHistory: FusionBlueprint[];
  dramaEpisodes: DramaEpisode[];
  settings: AppSettings;
  dataDir: string;
}

export interface ExportFileRequest {
  defaultFileName: string;
  content: string;
  extension: 'md' | 'txt' | 'json' | 'csv' | 'srt';
}

export interface ImportTextResult {
  filePath: string;
  fileName: string;
  content: string;
}
