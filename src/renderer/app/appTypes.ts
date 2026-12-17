export type NavTab =
  | 'project'
  | 'fanqie'
  | 'fusion'
  | 'writer'
  | 'deai'
  | 'video'
  | 'publish'
  | 'settings';
export type ToastLevel = 'success' | 'info' | 'error';

export type AppNotify = (message: string, level?: ToastLevel, action?: ToastAction) => void;

export interface BackgroundStatus {
  readonly active: boolean;
  readonly label: string;
}

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: number;
  message: string;
  level: ToastLevel;
  action?: ToastAction;
}

export type PublishSubTab = 'schedule' | 'portal' | 'connectors' | null;
