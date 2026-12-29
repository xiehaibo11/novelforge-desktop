import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { AppSettings } from '@shared/types';
import { cloneSettings } from './settingsHelpers';

export interface SettingsDraftController {
  readonly draft: AppSettings;
  readonly setDraft: Dispatch<SetStateAction<AppSettings>>;
  readonly isDirty: boolean;
}

export function useSettingsDraft(settings: AppSettings): SettingsDraftController {
  const prevCoreRef = useRef<string>(
    JSON.stringify({ llm: settings.llm, fanqie: settings.fanqie })
  );
  const [draft, setDraft] = useState<AppSettings>(() => cloneSettings(settings));

  useEffect(() => {
    const nextCore = JSON.stringify({ llm: settings.llm, fanqie: settings.fanqie });
    if (nextCore !== prevCoreRef.current) {
      prevCoreRef.current = nextCore;
      setDraft(cloneSettings(settings));
    } else {
      setDraft((prev) => ({
        ...prev,
        appearance: {
          theme: settings.appearance?.theme ?? 'daylight',
          accent: settings.appearance?.accent ?? 'theme-default',
        },
        ...(settings.publishing ? { publishing: { ...settings.publishing } } : {}),
        ...(settings.comfyui ? { comfyui: { ...settings.comfyui } } : {}),
        ...(settings.skills ? { skills: settings.skills } : {}),
      }));
    }
  }, [settings]);

  const isDirty =
    JSON.stringify({ llm: draft.llm, fanqie: draft.fanqie, skills: draft.skills }) !==
    JSON.stringify({ llm: settings.llm, fanqie: settings.fanqie, skills: settings.skills });

  return { draft, setDraft, isDirty };
}
