import { DEFAULT_SETTINGS } from '@shared/constants';
import type { FanqieApiConfig } from '@shared/types';

export function createConfig(overrides: Partial<FanqieApiConfig> = {}): FanqieApiConfig {
  return {
    ...DEFAULT_SETTINGS.fanqie,
    minIntervalMs: 0,
    timeoutMs: 2000,
    ...overrides,
  };
}
