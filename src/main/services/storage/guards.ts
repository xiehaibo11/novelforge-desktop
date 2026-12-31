export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isErrnoException(err: unknown): err is Error & { code?: string } {
  return err instanceof Error && 'code' in err;
}
