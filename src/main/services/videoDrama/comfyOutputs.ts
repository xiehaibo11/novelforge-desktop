import * as path from '../../platform/path';
import { isRecord } from './comfyHttp';

export interface ComfyUiMediaOutput {
  readonly kind: 'image' | 'video';
  readonly filename: string;
  readonly subfolder: string;
  readonly type: string;
  readonly localPath: string;
}

export interface ComfyUiRunResult {
  readonly promptId: string;
  readonly output: ComfyUiMediaOutput;
}

export function extractInputChoices(objectInfoPayload: unknown, nodeName: string, fieldName: string): string[] {
  if (!isRecord(objectInfoPayload)) return [];
  const nodeDef = objectInfoPayload[nodeName];
  if (!isRecord(nodeDef) || !isRecord(nodeDef.input) || !isRecord(nodeDef.input.required)) {
    return [];
  }
  const fieldDef = nodeDef.input.required[fieldName];
  if (Array.isArray(fieldDef) && Array.isArray(fieldDef[0])) {
    return fieldDef[0].filter((item): item is string => typeof item === 'string');
  }
  return [];
}

export function pickFirstOutputArtifact(
  outputsPayload: unknown,
): { kind: 'image' | 'video'; filename: string; subfolder: string; type: string } | null {
  if (!isRecord(outputsPayload)) return null;

  // Prefer video outputs (gifs / videos) over preview images when both exist
  const candidateKeys: ReadonlyArray<{ key: string; kind: 'video' | 'image' }> = [
    { key: 'videos', kind: 'video' },
    { key: 'gifs', kind: 'video' },
    { key: 'images', kind: 'image' },
  ];

  for (const { key, kind } of candidateKeys) {
    for (const nodeOut of Object.values(outputsPayload)) {
      if (!isRecord(nodeOut)) continue;
      const list = nodeOut[key];
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!isRecord(item) || typeof item.filename !== 'string' || !item.filename.trim()) {
          continue;
        }
        const filename = item.filename.trim();
        const ext = path.extname(filename).toLowerCase();
        const resolvedKind: 'video' | 'image' =
          ext === '.mp4' || ext === '.webm' || ext === '.mov' || ext === '.mkv'
            ? 'video'
            : ext === '.png' || ext === '.jpg' || ext === '.jpeg' || ext === '.webp'
              ? 'image'
              : kind;
        return {
          kind: resolvedKind,
          filename,
          subfolder: typeof item.subfolder === 'string' ? item.subfolder : '',
          type: typeof item.type === 'string' && item.type.trim() ? item.type : 'output',
        };
      }
    }
  }
  return null;
}

export function formatNodeErrors(payload: unknown): string {
  if (!isRecord(payload)) return 'ComfyUI 拒绝了当前工作流';
  const baseErr = isRecord(payload.error) && typeof payload.error.message === 'string'
    ? payload.error.message
    : '';
  const nodeErrors = payload.node_errors;
  if (isRecord(nodeErrors)) {
    const details: string[] = [];
    for (const [nodeId, nodeErr] of Object.entries(nodeErrors)) {
      if (!isRecord(nodeErr)) continue;
      const cls = typeof nodeErr.class_type === 'string' ? nodeErr.class_type : `节点#${nodeId}`;
      const errs = Array.isArray(nodeErr.errors)
        ? nodeErr.errors
            .map((e) => (isRecord(e) && typeof e.message === 'string' ? e.message : ''))
            .filter(Boolean)
            .join('; ')
        : '';
      details.push(`${cls}: ${errs || '参数不匹配'}`);
    }
    if (details.length > 0) {
      return `${baseErr ? `${baseErr} — ` : ''}${details.slice(0, 3).join(' | ')}`;
    }
  }
  return baseErr || 'ComfyUI 工作流校验失败，请检查模型文件与自定义节点是否已安装';
}
