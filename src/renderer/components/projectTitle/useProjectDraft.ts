import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { NovelProject, TargetPlatform } from '@shared/types';

export interface ProjectDraft {
  readonly title: string;
  readonly setTitle: Dispatch<SetStateAction<string>>;
  readonly subtitle: string;
  readonly setSubtitle: Dispatch<SetStateAction<string>>;
  readonly targetPlatform: TargetPlatform;
  readonly setTargetPlatform: Dispatch<SetStateAction<TargetPlatform>>;
  readonly styles: string[];
  readonly setStyles: Dispatch<SetStateAction<string[]>>;
  readonly premise: string;
  readonly setPremise: Dispatch<SetStateAction<string>>;
  readonly goldenFinger: string;
  readonly setGoldenFinger: Dispatch<SetStateAction<string>>;
  readonly customStyleInput: string;
  readonly setCustomStyleInput: Dispatch<SetStateAction<string>>;
  readonly isDirty: boolean;
  readonly handleToggleStyle: (tag: string) => void;
  readonly handleAddCustomStyle: () => void;
}

export function useProjectDraft(project: NovelProject, resetVersion: number): ProjectDraft {
  const [title, setTitle] = useState<string>(project.title);
  const [subtitle, setSubtitle] = useState<string>(project.subtitle);
  const [targetPlatform, setTargetPlatform] = useState<TargetPlatform>(project.targetPlatform);
  const [styles, setStyles] = useState<string[]>([...project.styles]);
  const [premise, setPremise] = useState<string>(project.premise);
  const [goldenFinger, setGoldenFinger] = useState<string>(project.goldenFinger);

  const [customStyleInput, setCustomStyleInput] = useState<string>('');

  const syncedRef = useRef<{ project: NovelProject; resetVersion: number }>({ project, resetVersion });
  // 切书或重置版本变化时整表重置；同一本书的对象更新只跟随用户未改动的字段，保留未保存输入
  useEffect(() => {
    const before = syncedRef.current;
    syncedRef.current = { project, resetVersion };
    const reset = before.project.id !== project.id || before.resetVersion !== resetVersion;
    const prev = before.project;
    if (reset || title === prev.title) setTitle(project.title);
    if (reset || subtitle === prev.subtitle) setSubtitle(project.subtitle);
    if (reset || targetPlatform === prev.targetPlatform) setTargetPlatform(project.targetPlatform);
    if (reset || styles.join('|') === prev.styles.join('|')) setStyles([...project.styles]);
    if (reset || premise === prev.premise) setPremise(project.premise);
    if (reset || goldenFinger === prev.goldenFinger) setGoldenFinger(project.goldenFinger);
    // 依赖只放 project/resetVersion：草稿字段变化本身不应触发同步
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, resetVersion]);

  const isDirty =
    title !== project.title ||
    subtitle !== project.subtitle ||
    targetPlatform !== project.targetPlatform ||
    premise !== project.premise ||
    goldenFinger !== project.goldenFinger ||
    styles.join('|') !== project.styles.join('|');

  function handleToggleStyle(tag: string): void {
    setStyles((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function handleAddCustomStyle(): void {
    const val = customStyleInput.trim();
    if (!val) {
      return;
    }
    setStyles((prev) => (prev.includes(val) ? prev : [...prev, val]));
    setCustomStyleInput('');
  }

  return {
    title,
    setTitle,
    subtitle,
    setSubtitle,
    targetPlatform,
    setTargetPlatform,
    styles,
    setStyles,
    premise,
    setPremise,
    goldenFinger,
    setGoldenFinger,
    customStyleInput,
    setCustomStyleInput,
    isDirty,
    handleToggleStyle,
    handleAddCustomStyle,
  };
}
