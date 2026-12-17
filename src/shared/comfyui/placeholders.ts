import type { ComfyWorkflowInjectionParams } from './graphTypes';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function replaceStringPlaceholders(raw: string, params: ComfyWorkflowInjectionParams): unknown {
  const trimmed = raw.trim();
  if (trimmed === '{{SEED}}') return params.seed;
  if (trimmed === '{{WIDTH}}') return params.width;
  if (trimmed === '{{HEIGHT}}') return params.height;
  if (trimmed === '{{STEPS}}') return params.steps;
  if (trimmed === '{{CFG}}') return params.cfg;
  if (trimmed === '{{FPS}}') return params.fps;
  if (trimmed === '{{FRAMES}}') return params.frames;

  return raw
    .replace(/\{\{PROMPT\}\}/g, params.prompt)
    .replace(/\{\{NEGATIVE_PROMPT\}\}/g, params.negativePrompt)
    .replace(/\{\{SEED\}\}/g, String(params.seed))
    .replace(/\{\{WIDTH\}\}/g, String(params.width))
    .replace(/\{\{HEIGHT\}\}/g, String(params.height))
    .replace(/\{\{STEPS\}\}/g, String(params.steps))
    .replace(/\{\{CFG\}\}/g, String(params.cfg))
    .replace(/\{\{FPS\}\}/g, String(params.fps))
    .replace(/\{\{FRAMES\}\}/g, String(params.frames))
    .replace(/\{\{CHECKPOINT\}\}/g, params.checkpointName)
    .replace(/\{\{UNET\}\}/g, params.unetName)
    .replace(/\{\{IMAGE\}\}/g, params.uploadedImageName || 'novelforge_keyframe.png');
}

export function walkAndReplacePlaceholders(
  node: unknown,
  params: ComfyWorkflowInjectionParams,
  tracker: { replacedPrompt: boolean; replacedNegative: boolean; replacedSeed: boolean },
): unknown {
  if (typeof node === 'string') {
    if (node.includes('{{PROMPT}}')) tracker.replacedPrompt = true;
    if (node.includes('{{NEGATIVE_PROMPT}}')) tracker.replacedNegative = true;
    if (node.includes('{{SEED}}')) tracker.replacedSeed = true;
    return replaceStringPlaceholders(node, params);
  }
  if (Array.isArray(node)) {
    return node.map((item) => walkAndReplacePlaceholders(item, params, tracker));
  }
  if (isRecord(node)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = walkAndReplacePlaceholders(v, params, tracker);
    }
    return out;
  }
  return node;
}

export function extractLinkedNodeId(value: unknown): string | null {
  if (Array.isArray(value) && value.length >= 1) {
    const first = value[0];
    if (typeof first === 'string' || typeof first === 'number') {
      return String(first);
    }
  }
  return null;
}
