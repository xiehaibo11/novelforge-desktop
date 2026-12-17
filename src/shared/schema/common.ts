// 通用契约：应用错误与 Result 包装。
export interface AppError {
  code: string;
  message: string;
  details?: string;
}

export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: AppError };
