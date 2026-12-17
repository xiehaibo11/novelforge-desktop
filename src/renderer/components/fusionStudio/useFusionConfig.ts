import { useEffect, useRef, useState } from 'react';
import type { Dispatch, KeyboardEvent, RefObject, SetStateAction } from 'react';
import { AVAILABLE_STYLE_TAGS, DEFAULT_FUSION_WEIGHTS } from '@shared/constants';
import type { FusionGenreFocus, FusionWeights } from '@shared/types';

export interface FusionConfigState {
  readonly weights: FusionWeights;
  readonly setWeights: Dispatch<SetStateAction<FusionWeights>>;
  readonly genreFocus: FusionGenreFocus;
  readonly setGenreFocus: Dispatch<SetStateAction<FusionGenreFocus>>;
  readonly chapterCount: number;
  readonly setChapterCount: Dispatch<SetStateAction<number>>;
  readonly fullBookReference: boolean;
  readonly setFullBookReference: Dispatch<SetStateAction<boolean>>;
  readonly referenceBookId: string;
  readonly setReferenceBookId: Dispatch<SetStateAction<string>>;
  readonly customChapterInput: string;
  readonly setCustomChapterInput: Dispatch<SetStateAction<string>>;
  readonly sourceDrivenOnly: boolean;
  readonly setSourceDrivenOnly: Dispatch<SetStateAction<boolean>>;
  readonly fusionStyles: string[];
  readonly setFusionStyles: Dispatch<SetStateAction<string[]>>;
  readonly styleInput: string;
  readonly setStyleInput: Dispatch<SetStateAction<string>>;
  readonly useLlm: boolean;
  readonly setUseLlm: Dispatch<SetStateAction<boolean>>;
  readonly userToggledLlmRef: RefObject<boolean>;
  readonly handleAddFreeStyle: (raw?: string) => void;
  readonly handleToggleFreeStyle: (tag: string) => void;
  readonly handleRandomizeFreeStyles: () => void;
  readonly handleStyleInputKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly handleWeightChange: (key: keyof FusionWeights, value: number) => void;
}

export function useFusionConfig({ hasLlmConfigured }: { readonly hasLlmConfigured: boolean }): FusionConfigState {
  const userToggledLlmRef = useRef<boolean>(false);
  const [weights, setWeights] = useState<FusionWeights>({ ...DEFAULT_FUSION_WEIGHTS });
  const [genreFocus, setGenreFocus] = useState<FusionGenreFocus>('auto');
  const [chapterCount, setChapterCount] = useState<number>(3);
  const [fullBookReference, setFullBookReference] = useState<boolean>(false);
  const [referenceBookId, setReferenceBookId] = useState<string>('');
  const [customChapterInput, setCustomChapterInput] = useState<string>('');
  const [sourceDrivenOnly, setSourceDrivenOnly] = useState<boolean>(true);
  const [fusionStyles, setFusionStyles] = useState<string[]>([]);
  const [styleInput, setStyleInput] = useState<string>('');
  const [useLlm, setUseLlm] = useState<boolean>(hasLlmConfigured);

  useEffect(() => {
    if (!userToggledLlmRef.current) {
      setUseLlm(hasLlmConfigured);
    }
  }, [hasLlmConfigured]);

  function handleAddFreeStyle(raw?: string): void {
    const val = (raw ?? styleInput).trim();
    if (!val) {
      return;
    }
    setFusionStyles((prev) => (prev.includes(val) ? prev : [...prev, val]));
    if (raw === undefined) {
      setStyleInput('');
    }
  }

  function handleToggleFreeStyle(tag: string): void {
    setFusionStyles((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }

  function handleRandomizeFreeStyles(): void {
    const shuffled = [...AVAILABLE_STYLE_TAGS].sort(() => Math.random() - 0.5);
    setFusionStyles(shuffled.slice(0, 2 + Math.floor(Math.random() * 2)));
  }

  function handleStyleInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddFreeStyle();
    }
  }

  function handleWeightChange(key: keyof FusionWeights, value: number): void {
    setWeights((prev) => ({ ...prev, [key]: value }));
  }

  return {
    weights,
    setWeights,
    genreFocus,
    setGenreFocus,
    chapterCount,
    setChapterCount,
    fullBookReference,
    setFullBookReference,
    referenceBookId,
    setReferenceBookId,
    customChapterInput,
    setCustomChapterInput,
    sourceDrivenOnly,
    setSourceDrivenOnly,
    fusionStyles,
    setFusionStyles,
    styleInput,
    setStyleInput,
    useLlm,
    setUseLlm,
    userToggledLlmRef,
    handleAddFreeStyle,
    handleToggleFreeStyle,
    handleRandomizeFreeStyles,
    handleStyleInputKeyDown,
    handleWeightChange,
  };
}
