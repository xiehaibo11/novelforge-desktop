// 延迟加载的顶级导航视图模块集中声明（为 TabContent.tsx 减负，保持外壳层简洁）。
import { lazy } from 'react';

export const DeAiLabView = lazy(async () => ({
  default: (await import('../components/DeAiLabView')).DeAiLabView,
}));
export const FanqieRadarView = lazy(async () => ({
  default: (await import('../components/FanqieRadarView')).FanqieRadarView,
}));
export const FusionStudioView = lazy(async () => ({
  default: (await import('../components/FusionStudioView')).FusionStudioView,
}));
export const ProjectTitleView = lazy(async () => ({
  default: (await import('../components/ProjectTitleView')).ProjectTitleView,
}));
export const PublishCenterView = lazy(async () => ({
  default: (await import('../components/PublishCenterView')).PublishCenterView,
}));
export const SettingsView = lazy(async () => ({
  default: (await import('../components/SettingsView')).SettingsView,
}));
export const VideoDramaStudioView = lazy(async () => ({
  default: (await import('../components/VideoDramaStudioView')).VideoDramaStudioView,
}));
export const WriterStudioView = lazy(async () => ({
  default: (await import('../components/WriterStudioView')).WriterStudioView,
}));
