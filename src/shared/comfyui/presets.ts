import type { ComfyUiWorkflowPresetId } from '../types';

export interface ComfyUiPresetMeta {
  readonly id: ComfyUiWorkflowPresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly outputKind: 'image' | 'video';
  readonly vramHint: string;
  readonly description: string;
  readonly recommendedModels: string;
}

export const COMFYUI_WORKFLOW_PRESETS: Readonly<Record<ComfyUiWorkflowPresetId, ComfyUiPresetMeta>> =
  {
    'flux-storyboard-i2v': {
      id: 'flux-storyboard-i2v',
      label: '电影分镜出图 + 动态运镜成片 (推荐)',
      shortLabel: '分镜+运镜',
      outputKind: 'image',
      vramHint: '8GB+ 显存 · 最稳最快',
      description:
        '通过 ComfyUI 渲染高颜值短剧分镜关键帧（Checkpoint/Flux/SDXL 通用），再由 FFmpeg 自动施加推拉摇移电影运镜、中文字幕与角色配音，单集 1 分钟内稳定出片。',
      recommendedModels: 'sd_xl_base_1.0 / flux1-dev-fp8 / juggernautXL',
    },
    'sdxl-anime-drama': {
      id: 'sdxl-anime-drama',
      label: '国风漫剧 / 爽文动态漫分镜',
      shortLabel: '国风漫剧',
      outputKind: 'image',
      vramHint: '6GB–8GB 显存 · 漫剧爆款',
      description:
        '专为番茄/红果/抖音热门爽文动态漫设计，自动叠加二次元厚涂光影与赛璐璐描边提示词，配合镜头缩放与卡点转场直出竖屏漫剧。',
      recommendedModels: 'animagineXL / Pony / Counterfeit / GhostMix',
    },
    'wan22-t2v': {
      id: 'wan22-t2v',
      label: 'Wan 2.2 / 2.1 文生视频 (T2V 直出动态镜头)',
      shortLabel: 'Wan T2V视频',
      outputKind: 'video',
      vramHint: '12GB–24GB 显存 · 真视频镜头',
      description:
        '直接调用 ComfyUI 原生 Wan 2.1 / Wan 2.2 视频生成节点（UNETLoader + EmptyHunyuanLatentVideo + VHS_VideoCombine），每个分镜直出动态 MP4 再自动拼接配音。',
      recommendedModels: 'wan2.1_t2v_1.3B_fp16 / wan2.2_t2v_14B_fp8',
    },
    'wan21-i2v': {
      id: 'wan21-i2v',
      label: 'Wan 2.1 图生视频 (I2V 首帧驱动)',
      shortLabel: 'Wan I2V图生视频',
      outputKind: 'video',
      vramHint: '16GB+ 显存 · 人物一致性最佳',
      description:
        '将已有分镜参考图通过 POST /upload/image 上传至 ComfyUI，以 WanImageToVideo 驱动首帧动态运镜并输出视频片段。',
      recommendedModels: 'wan2.1_i2v_480p_14B_fp8 / wan2.1_i2v_720p',
    },
    'custom-json': {
      id: 'custom-json',
      label: '自定义 ComfyUI API Workflow JSON',
      shortLabel: '自定义JSON',
      outputKind: 'video',
      vramHint: '兼容任意自定义节点/工作流',
      description:
        '在 ComfyUI 中开启 Dev Mode 点击「Save (API Format)」导出的任意工作流 JSON 均可直接导入！自动识别 CLIP 提示词/KSampler 种子/宽高，也支持 {{PROMPT}} 占位符精准绑定。',
      recommendedModels: '支持 Kling / CogVideoX / LTX-Video / Hunyuan / Flux / AnimateDiff 等',
    },
  };
