// 键盘事件判断。

interface EnterKeyEvent {
  readonly key: string;
  readonly keyCode: number;
  readonly nativeEvent: { readonly isComposing: boolean };
}

/**
 * 是否真的按了回车提交。输入法选字时按回车只是确认候选词，不算。
 * WebKit 在确认那一下 isComposing 已经变回 false，只能靠 keyCode 229 认出来。
 */
export function isEnterKey(event: EnterKeyEvent): boolean {
  return event.key === 'Enter' && !event.nativeEvent.isComposing && event.keyCode !== 229;
}
