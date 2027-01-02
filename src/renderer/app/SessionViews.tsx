import { useSyncExternalStore, type ReactElement } from 'react';
import type { DeAiLabViewProps } from '../components/DeAiLabView';
import { DeAiLabView } from './lazyViews';
import type { SessionText, WriterStatus } from './sessionText';

export function WriterProgressText({ status }: { status: WriterStatus }): string {
  return useSyncExternalStore(status.subscribe, status.read);
}

type EditorProps = Omit<DeAiLabViewProps, 'editorText' | 'onEditorTextChange'> & {
  readonly buffer: SessionText;
};

export function DeAiEditorTab({ buffer, ...props }: EditorProps): ReactElement {
  const text = useSyncExternalStore(buffer.subscribe, buffer.read);
  return <DeAiLabView {...props} editorText={text} onEditorTextChange={buffer.write} />;
}
