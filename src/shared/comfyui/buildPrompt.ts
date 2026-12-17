import type { ComfyUiConfig, ComfyUiWorkflowPresetId } from '../types';
import type { ComfyPromptGraph, ComfyWorkflowInjectionParams } from './graphTypes';
import { buildCheckpointImageGraph } from './graphCheckpoint';
import { buildWanI2vGraph } from './graphWanI2v';
import { buildWanT2vGraph } from './graphWanT2v';
import { isRecord, walkAndReplacePlaceholders, extractLinkedNodeId } from './placeholders';

/**
 * 构建提交给 ComfyUI `POST /prompt` 的标准 API Format 工作流图：
 * - 内置 4 套主流短剧工作流开箱即用；
 * - 自定义 JSON 同时支持 `{{PROMPT}}` 等显式占位符与全自动节点探测注入（直接导入 ComfyUI "Save (API Format)" 即可运行）。
 */
export function buildComfyWorkflowPrompt(
  presetId: ComfyUiWorkflowPresetId,
  config: Pick<ComfyUiConfig, 'customWorkflowJson' | 'aspectRatio'>,
  params: ComfyWorkflowInjectionParams,
): ComfyPromptGraph {
  if (presetId === 'wan22-t2v') {
    return buildWanT2vGraph(params);
  }
  if (presetId === 'wan21-i2v') {
    return buildWanI2vGraph(params);
  }
  if (presetId === 'flux-storyboard-i2v' || presetId === 'sdxl-anime-drama') {
    return buildCheckpointImageGraph(params);
  }

  // custom-json mode
  const rawText = config.customWorkflowJson.trim();
  if (!rawText) {
    throw new Error('自定义工作流 JSON 为空，请先从 ComfyUI 导出「Save (API Format)」JSON 并粘贴或导入');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err: unknown) {
    throw new Error(
      `自定义 ComfyUI 工作流 JSON 解析失败：${err instanceof Error ? err.message : '语法错误'}`,
    );
  }

  if (!isRecord(parsed)) {
    throw new Error('工作流 JSON 根节点必须是对象（ComfyUI API Format）');
  }
  if (Array.isArray(parsed.nodes) && Array.isArray(parsed.links)) {
    throw new Error(
      '检测到这是 ComfyUI 普通画布 UI 格式（包含 nodes/links 数组），请在 ComfyUI 设置中开启 Dev Mode 后点击「Save (API Format)」再导入',
    );
  }

  // 支持包了一层 { "prompt": { ... } } 的 JSON
  const rootGraph = isRecord(parsed.prompt) ? parsed.prompt : parsed;
  const tracker = { replacedPrompt: false, replacedNegative: false, replacedSeed: false };
  const replaced = walkAndReplacePlaceholders(rootGraph, params, tracker);
  if (!isRecord(replaced)) {
    throw new Error('工作流 JSON 格式无效');
  }

  const graph: ComfyPromptGraph = {};
  for (const [id, entry] of Object.entries(replaced)) {
    if (isRecord(entry) && typeof entry.class_type === 'string' && isRecord(entry.inputs)) {
      graph[id] = {
        class_type: entry.class_type,
        inputs: { ...entry.inputs },
        ...(isRecord(entry._meta) ? { _meta: { ...entry._meta } } : {}),
      };
    }
  }

  if (Object.keys(graph).length === 0) {
    throw new Error('未在 JSON 中发现有效的 ComfyUI API 节点（需要包含 class_type 与 inputs）');
  }

  // 若用户直接导入原始 API JSON（未手写占位符），自动探测核心节点完成动态参数注入
  const positiveNodeIds = new Set<string>();
  const negativeNodeIds = new Set<string>();

  for (const node of Object.values(graph)) {
    const ct = node.class_type;
    if (/KSampler|SamplerCustom|WanVideoSampler/i.test(ct)) {
      const posId = extractLinkedNodeId(node.inputs.positive);
      const negId = extractLinkedNodeId(node.inputs.negative);
      if (posId) positiveNodeIds.add(posId);
      if (negId) negativeNodeIds.add(negId);
      if (!tracker.replacedSeed) {
        if ('seed' in node.inputs && typeof node.inputs.seed === 'number') {
          node.inputs.seed = params.seed;
        }
        if ('noise_seed' in node.inputs && typeof node.inputs.noise_seed === 'number') {
          node.inputs.noise_seed = params.seed;
        }
      }
    }
    if (/RandomNoise/i.test(ct) && !tracker.replacedSeed && 'noise_seed' in node.inputs) {
      node.inputs.noise_seed = params.seed;
    }
    if (
      /EmptyLatentImage|EmptySD3LatentImage|EmptyHunyuanLatentVideo|WanImageToVideo/i.test(ct)
    ) {
      if (typeof node.inputs.width === 'number') node.inputs.width = params.width;
      if (typeof node.inputs.height === 'number') node.inputs.height = params.height;
      if (typeof node.inputs.length === 'number') node.inputs.length = params.frames;
    }
    if (/LoadImage/i.test(ct) && params.uploadedImageName && typeof node.inputs.image === 'string') {
      node.inputs.image = params.uploadedImageName;
    }
  }

  if (!tracker.replacedPrompt || !tracker.replacedNegative) {
    const clipNodes = Object.entries(graph).filter(([, node]) =>
      /CLIPTextEncode|WanVideoTextEncode|TextEncode/i.test(node.class_type),
    );
    for (const [id, node] of clipNodes) {
      const metaTitle = typeof node._meta?.title === 'string' ? node._meta.title : '';
      const textField =
        typeof node.inputs.text === 'string'
          ? 'text'
          : typeof node.inputs.positive_prompt === 'string'
            ? 'positive_prompt'
            : null;
      if (!textField) continue;

      const isNeg =
        negativeNodeIds.has(id) || /negative|负面|反向/i.test(metaTitle);
      const isPos =
        positiveNodeIds.has(id) || (!isNeg && /positive|正面|提示/i.test(metaTitle));

      if (isNeg && !tracker.replacedNegative) {
        node.inputs[textField] = params.negativePrompt;
        tracker.replacedNegative = true;
      } else if (isPos && !tracker.replacedPrompt) {
        node.inputs[textField] = params.prompt;
        tracker.replacedPrompt = true;
      }
    }

    // Fallback: first unmatched CLIPTextEncode receives positive prompt
    if (!tracker.replacedPrompt && clipNodes.length > 0) {
      const firstUnmatched = clipNodes.find(([id]) => !negativeNodeIds.has(id)) ?? clipNodes[0];
      if (typeof firstUnmatched[1].inputs.text === 'string') {
        firstUnmatched[1].inputs.text = params.prompt;
      }
    }
  }

  return graph;
}
