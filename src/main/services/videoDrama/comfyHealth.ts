import type { ComfyUiConfig, ComfyUiHealthStatus } from '../../../shared/types';
import { buildComfyAuthHeaders, fetchJsonWithTimeout, isRecord, normalizeComfyServerUrl } from './comfyHttp';
import type { FetchLike } from './comfyHttp';
import { extractInputChoices } from './comfyOutputs';

const LOCAL_COMFY_CANDIDATE_URLS: readonly string[] = [
  'http://127.0.0.1:8188',
  'http://127.0.0.1:8000',
  'http://127.0.0.1:8189',
  'http://127.0.0.1:8181',
];

function isLocalhostUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '::1' ||
      parsed.hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

export async function probeComfyHealth(
  fetchImpl: FetchLike,
  config: ComfyUiConfig,
  localCapabilities: {
    ffmpegAvailable: boolean;
    ttsAvailable: boolean;
    localInstallPath?: string;
  },
): Promise<ComfyUiHealthStatus> {
  const checkedAt = new Date().toISOString();
  let serverUrl: string;
  try {
    serverUrl = normalizeComfyServerUrl(config.serverUrl);
  } catch (err: unknown) {
    return {
      connected: false,
      serverUrl: config.serverUrl,
      ...(localCapabilities.localInstallPath
        ? { localInstallPath: localCapabilities.localInstallPath }
        : {}),
      queueRunning: 0,
      queuePending: 0,
      availableCheckpoints: [],
      availableUnets: [],
      hasVideoHelperSuite: false,
      ffmpegAvailable: localCapabilities.ffmpegAvailable,
      ttsAvailable: localCapabilities.ttsAvailable,
      error: err instanceof Error ? err.message : '服务地址无效',
      checkedAt,
    };
  }

  const headers = buildComfyAuthHeaders(config);
  const localMode = isLocalhostUrl(serverUrl);
  const candidates: string[] = [serverUrl];
  if (localMode) {
    // 自动兼容 localhost -> 127.0.0.1 及 Mac ComfyUI Desktop 默认端口 8000 / 常见端口 8188/8189
    if (serverUrl.includes('://localhost')) {
      const ipv4Alt = serverUrl.replace('://localhost', '://127.0.0.1');
      if (!candidates.includes(ipv4Alt)) candidates.push(ipv4Alt);
    }
    for (const fallbackUrl of LOCAL_COMFY_CANDIDATE_URLS) {
      if (!candidates.includes(fallbackUrl)) {
        candidates.push(fallbackUrl);
      }
    }
  }

  let resolvedUrl: string | null = null;
  let statsPayload: Record<string, unknown> | null = null;
  let lastHttpStatus: number | null = null;
  let lastErrMsg = '';

  for (const candidateUrl of candidates) {
    try {
      const statsRes = await fetchJsonWithTimeout(
        `${candidateUrl}/system_stats`,
        { method: 'GET', headers },
        candidateUrl === serverUrl ? 3500 : 1200,
        fetchImpl,
      );
      if (statsRes.ok && isRecord(statsRes.data)) {
        resolvedUrl = candidateUrl;
        statsPayload = statsRes.data;
        break;
      }
      lastHttpStatus = statsRes.status;
    } catch (err: unknown) {
      lastErrMsg =
        err instanceof Error && err.name === 'AbortError'
          ? '请求超时'
          : err instanceof Error
            ? err.message
            : '连接拒绝';
    }
  }

  if (!resolvedUrl || !statsPayload) {
    const friendlyError = localMode
      ? localCapabilities.localInstallPath
        ? `检测到本机已安装 ComfyUI（${localCapabilities.localInstallPath}），但服务尚未启动（已自动探测 8188 / 8000 / 8189 端口）。请点「一键启动本机 ComfyUI」或先使用「本地故事板极速预览引擎」立即出片。`
        : '本机尚未安装或启动 ComfyUI（已自动探测 8188 / 8000 / 8189 端口均未开启）。你可以直接点「用本地预览引擎一键成片」立即体验完整短剧流水线，或下载安装 Mac 版 ComfyUI Desktop / 填写云端 ComfyUI 地址。'
      : lastHttpStatus !== null
        ? `远程 ComfyUI 返回 HTTP ${lastHttpStatus}，请核对服务地址与云端鉴权 Token`
        : `无法连接到远程 ComfyUI（${lastErrMsg || '网络不可达'}），请检查地址、端口或防火墙配置`;

    return {
      connected: false,
      serverUrl,
      ...(localCapabilities.localInstallPath
        ? { localInstallPath: localCapabilities.localInstallPath }
        : {}),
      queueRunning: 0,
      queuePending: 0,
      availableCheckpoints: [],
      availableUnets: [],
      hasVideoHelperSuite: false,
      ffmpegAvailable: localCapabilities.ffmpegAvailable,
      ttsAvailable: localCapabilities.ttsAvailable,
      error: friendlyError,
      checkedAt,
    };
  }

  const sys = isRecord(statsPayload.system) ? statsPayload.system : {};
  const comfyVersion =
    typeof sys.comfyui_version === 'string' ? sys.comfyui_version : undefined;
  const devices = Array.isArray(statsPayload.devices) ? statsPayload.devices : [];
  const firstDev = isRecord(devices[0]) ? devices[0] : null;
  const gpuName = firstDev && typeof firstDev.name === 'string' ? firstDev.name : undefined;
  const vramTotalGb =
    firstDev && typeof firstDev.vram_total === 'number'
      ? Number((firstDev.vram_total / 1024 ** 3).toFixed(1))
      : undefined;
  const vramFreeGb =
    firstDev && typeof firstDev.vram_free === 'number'
      ? Number((firstDev.vram_free / 1024 ** 3).toFixed(1))
      : undefined;

  const [queueRes, ckptRes, unetRes, vhsRes] = await Promise.all([
    fetchJsonWithTimeout(`${resolvedUrl}/queue`, { method: 'GET', headers }, 3500, fetchImpl).catch(
      () => null,
    ),
    fetchJsonWithTimeout(
      `${resolvedUrl}/object_info/CheckpointLoaderSimple`,
      { method: 'GET', headers },
      4000,
      fetchImpl,
    ).catch(() => null),
    fetchJsonWithTimeout(
      `${resolvedUrl}/object_info/UNETLoader`,
      { method: 'GET', headers },
      4000,
      fetchImpl,
    ).catch(() => null),
    fetchJsonWithTimeout(
      `${resolvedUrl}/object_info/VHS_VideoCombine`,
      { method: 'GET', headers },
      3500,
      fetchImpl,
    ).catch(() => null),
  ]);

  const queueData = queueRes?.ok && isRecord(queueRes.data) ? queueRes.data : {};
  const queueRunning = Array.isArray(queueData.queue_running)
    ? queueData.queue_running.length
    : 0;
  const queuePending = Array.isArray(queueData.queue_pending)
    ? queueData.queue_pending.length
    : 0;

  const availableCheckpoints = ckptRes?.ok
    ? extractInputChoices(ckptRes.data, 'CheckpointLoaderSimple', 'ckpt_name').slice(0, 60)
    : [];
  const availableUnets = unetRes?.ok
    ? extractInputChoices(unetRes.data, 'UNETLoader', 'unet_name').slice(0, 60)
    : [];
  const hasVideoHelperSuite = Boolean(
    vhsRes?.ok && isRecord(vhsRes.data) && isRecord(vhsRes.data.VHS_VideoCombine),
  );

  return {
    connected: true,
    serverUrl: resolvedUrl,
    ...(resolvedUrl !== serverUrl ? { discoveredServerUrl: resolvedUrl } : {}),
    ...(localCapabilities.localInstallPath
      ? { localInstallPath: localCapabilities.localInstallPath }
      : {}),
    ...(comfyVersion ? { comfyVersion } : {}),
    ...(gpuName ? { gpuName } : {}),
    ...(vramTotalGb !== undefined ? { vramTotalGb } : {}),
    ...(vramFreeGb !== undefined ? { vramFreeGb } : {}),
    queueRunning,
    queuePending,
    availableCheckpoints,
    availableUnets,
    hasVideoHelperSuite,
    ffmpegAvailable: localCapabilities.ffmpegAvailable,
    ttsAvailable: localCapabilities.ttsAvailable,
    checkedAt,
  };
}
