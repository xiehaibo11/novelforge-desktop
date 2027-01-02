// 宿主能力接口：核心代码（src/main）只通过它接触文件、进程、网络、密钥和系统外壳。
// 正式环境由 Rust（Tauri 命令）实现，测试由 Node 实现。本文件不得引用 node:*、electron 或 DOM 专有类型。

/** 所有文件操作失败时抛出的错误都带 code，沿用 Node 的 errno 名字 */
export type PlatformErrorCode =
  | 'ENOENT'
  | 'EACCES'
  | 'EEXIST'
  | 'ENOTDIR'
  | 'EISDIR'
  | 'ENOTEMPTY'
  /** 路径不在允许范围内 */
  | 'ESCOPE'
  /** 其余读写失败。绝不能把它报成 ENOENT：读取层见到 ENOENT 会写入默认内容，等于盖掉好文件 */
  | 'EIO';

export interface PlatformFileStat {
  readonly size: number;
  readonly mtimeMs: number;
  readonly isFile: boolean;
  readonly isDirectory: boolean;
}

export interface BookCounts {
  readonly chapterCount: number;
  readonly totalWordCount: number;
}

export interface PlatformFs {
  /** 只读当前书库的存档文件名，按入参顺序返回。缺失或需完整恢复的一项返回 null。 */
  readBookCounts?(names: readonly string[]): Promise<readonly (BookCounts | null)[]>;
  readText(path: string): Promise<string>;
  readBytes(path: string): Promise<Uint8Array>;
  /** 普通写入，父目录不存在就建。只给可以重新生成的文件用 */
  write(path: string, data: string | Uint8Array): Promise<void>;
  /** 原子写入：建目录、写临时文件、落盘、改名，失败时清掉临时文件。书稿只走这个 */
  writeAtomic(path: string, text: string): Promise<void>;
  /** 只问在不在，任何路径都可以问，不抛错 */
  exists(path: string): Promise<boolean>;
  stat(path: string): Promise<PlatformFileStat>;
  /** 只返回名字，不含路径 */
  readDir(path: string): Promise<string[]>;
  /** 逐级创建，已存在不算错 */
  mkdir(path: string): Promise<void>;
  copyFile(from: string, to: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  /** 目标不存在不算错；目录要带 recursive */
  remove(path: string, options?: { readonly recursive?: boolean }): Promise<void>;
}

export interface PlatformAutoReply {
  readonly match: RegExp;
  readonly reply: string;
}

export interface PlatformProcessOptions {
  /** 叠加在宿主自身环境变量之上 */
  readonly env?: Readonly<Record<string, string>>;
  /** 叠加之后再删掉的变量名 */
  readonly stripEnv?: readonly string[];
  /** 不给就用系统临时目录 */
  readonly cwd?: string;
  /** 写入标准输入后关闭；不给就直接关闭（有 autoReply 时保持打开） */
  readonly stdin?: string;
  /** 输出里出现 match 就往标准输入写 reply，每条规则只回一次 */
  readonly autoReply?: readonly PlatformAutoReply[];
  /** 到时先发 SIGTERM，2 秒后还活着就 SIGKILL，并且不再等管道关闭 */
  readonly timeoutMs: number;
  /** 中止时先发 SIGTERM，800 毫秒后 SIGKILL，并立刻以 name 为 AbortError 的错误结束 */
  readonly signal?: AbortSignal;
  /** 按 UTF-8 解码后的文本块；一个汉字被切在两块之间时要拼好再给，不能出现 � */
  readonly onStdout?: (text: string) => void;
  readonly onStderr?: (text: string) => void;
}

export interface PlatformProcessResult {
  /** 被信号杀掉时为 null */
  readonly code: number | null;
  readonly stdout: string;
  readonly stderr: string;
  readonly timedOut: boolean;
}

export interface PlatformProcess {
  /** 退出码非零不算失败，照常返回；程序启动不了才抛错。只能运行宿主白名单里的程序 */
  run(
    binaryPath: string,
    args: readonly string[],
    options: PlatformProcessOptions,
  ): Promise<PlatformProcessResult>;
}

export interface PlatformHttp {
  /**
   * 与 fetch 同形：返回真正的 Response，响应体可以流式读取。
   * 走系统代理，回环地址不走。中止时请求以 AbortError 结束，已经在读的流也要以 AbortError 结束，不能一直挂着。
   */
  fetch(url: string, init?: RequestInit): Promise<Response>;
}

export interface PlatformSecrets {
  isAvailable(): Promise<boolean>;
  encrypt(plain: string): Promise<string>;
  /** 解不开必须抛错：调用方靠这个保留原来的密文 */
  decrypt(cipherText: string): Promise<string>;
}

export interface PlatformFileFilter {
  readonly name: string;
  readonly extensions: readonly string[];
}

export interface PlatformShell {
  openExternal(url: string): Promise<void>;
  /** 用系统默认程序打开文件或文件夹，打不开就抛错 */
  openPath(path: string): Promise<void>;
  /** 作者取消时返回 null。选中的路径此后允许读取 */
  pickFile(options: { readonly title: string; readonly filters: readonly PlatformFileFilter[] }): Promise<string | null>;
  /** 作者取消时返回 null。选中的路径此后允许写入 */
  pickSavePath(options: {
    readonly title: string;
    readonly defaultName: string;
    readonly filters: readonly PlatformFileFilter[];
  }): Promise<string | null>;
}

export interface PlatformEnv {
  readonly homeDir: string;
  readonly tempDir: string;
  /** 书稿目录（novelforge-data）的绝对路径 */
  readonly dataDir: string;
  readonly platform: 'darwin' | 'win32' | 'linux';
  /** 只读得到宿主白名单里的环境变量：PATH、CODEX_HOME、GOOGLE_CLOUD_PROJECT、GOOGLE_CLOUD_PROJECT_ID */
  get(name: string): string | undefined;
}

export interface Platform {
  readonly fs: PlatformFs;
  readonly process: PlatformProcess;
  readonly http: PlatformHttp;
  readonly secrets: PlatformSecrets;
  readonly shell: PlatformShell;
  readonly env: PlatformEnv;
}
