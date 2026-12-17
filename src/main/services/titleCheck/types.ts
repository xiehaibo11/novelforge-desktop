import type { TitleConflictMatch, TitleSourceCheckDetail } from '../../../shared/types';

export interface LocalTitleEntry {
  readonly title: string;
  readonly category?: string;
  readonly author?: string;
  readonly label?: string;
}

export interface TitleCheckServiceOptions {
  readonly timeoutMs?: number;
  readonly getLocalTitles?: () => Promise<readonly LocalTitleEntry[]>;
  readonly getFanqieSearchTemplate?: () => Promise<string | undefined>;
}

export interface RemoteSourceResult {
  readonly detail: TitleSourceCheckDetail;
  readonly matches: TitleConflictMatch[];
}

export interface RemoteCacheEntry {
  readonly details: TitleSourceCheckDetail[];
  readonly matches: TitleConflictMatch[];
  readonly expiresAt: number;
}

export interface TitleCheckRuntime {
  readonly timeoutMs: number;
  readonly getLocalTitles: () => Promise<readonly LocalTitleEntry[]>;
  readonly getFanqieSearchTemplate: () => Promise<string | undefined>;
}
