// 设置视图纯辅助函数：复用 shared 设置规整器并提供技能包 JSON 提取纯函数。
import type { CliAuthProvider, CustomWriterSkill, LlmProviderPreset } from '@shared/types';
import {
  cloneAppSettings as cloneSettings,
  normalizeDraftAppSettings as normalizeDraftSettings,
} from '@shared/settingsNormalizer';

export { cloneSettings, normalizeDraftSettings };

export function isCliPreset(preset: LlmProviderPreset): preset is CliAuthProvider {
  return preset === 'openai-oauth' || preset === 'claude-code' || preset === 'gemini-oauth';
}

export function extractCandidateSkillArray(parsed: unknown): CustomWriterSkill[] {
  const candidates: unknown[] = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' &&
        parsed !== null &&
        'customSkills' in parsed &&
        Array.isArray((parsed as { customSkills: unknown }).customSkills)
      ? (parsed as { customSkills: unknown[] }).customSkills
      : [parsed];
  return candidates.filter(
    (item): item is CustomWriterSkill =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as { title?: unknown }).title === 'string' &&
      Array.isArray((item as { rules?: unknown }).rules),
  );
}
