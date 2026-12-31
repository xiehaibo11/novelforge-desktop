import { DEFAULT_COMFYUI_CONFIG, DEFAULT_PUBLISH_CONFIG } from '../../../shared/constants';
import type { AppSettings } from '../../../shared/types';
import type { PersistedAppSettings, SecretCipher, StorageContext } from './types';
import { isRecord } from './guards';

export const SECRET_UNAVAILABLE_MESSAGE = '系统钥匙串不可用，密钥未保存';

export interface SecretSlot {
  readonly plain: string;
  readonly encrypted?: string;
}

export interface SealedSettings {
  readonly persisted: PersistedAppSettings;
  /** 有新密钥但加密不可用，该密钥未落盘（其他设置已正常保存） */
  readonly blocked: boolean;
}

export async function decryptSecretField(
  plainVal: unknown,
  encryptedVal: unknown,
  fallback: string,
  cipher?: SecretCipher,
): Promise<string> {
  if (typeof encryptedVal === 'string' && encryptedVal.length > 0 && cipher && (await cipher.isAvailable())) {
    try {
      return await cipher.decrypt(encryptedVal);
    } catch {
      return '';
    }
  }
  return typeof plainVal === 'string' ? plainVal : fallback;
}

function readSlot(raw: unknown, plainKey: string, encryptedKey: string): SecretSlot {
  const rec = isRecord(raw) ? raw : {};
  const plain = rec[plainKey];
  const encrypted = rec[encryptedKey];
  return {
    plain: typeof plain === 'string' ? plain : '',
    ...(typeof encrypted === 'string' && encrypted.length > 0 ? { encrypted } : {}),
  };
}

async function canDecrypt(cipher: SecretCipher | undefined, encrypted: string): Promise<boolean> {
  if (!cipher || !(await cipher.isAvailable())) {
    return false;
  }
  try {
    await cipher.decrypt(encrypted);
    return true;
  } catch {
    return false;
  }
}

/**
 * 计算某个密钥要落盘的字段。disk 为磁盘上的原值。
 * - 空值：若磁盘密文当前无法解密，保留原密文（解密失败时 UI 里是空的，不能因保存而抹掉）；否则按用户清空处理。
 * - 非空且可加密：写入密文。
 * - 非空但加密不可用：拒绝写入新密钥，沿用磁盘原值并标记 blocked。
 */
async function sealSecret(
  ctx: StorageContext,
  value: string,
  disk: SecretSlot,
): Promise<{ slot: SecretSlot; blocked: boolean }> {
  const trimmed = value.trim();
  const cipher = ctx.secretCipher;
  if (trimmed.length === 0) {
    const keepCipher = disk.encrypted !== undefined && !(await canDecrypt(cipher, disk.encrypted));
    return { slot: keepCipher ? { plain: '', encrypted: disk.encrypted } : { plain: '' }, blocked: false };
  }
  if (cipher && (await cipher.isAvailable())) {
    try {
      return { slot: { plain: '', encrypted: await cipher.encrypt(trimmed) }, blocked: false };
    } catch {
      // 加密异常与不可用同样处理，走下方拦截分支
    }
  }
  return { slot: disk, blocked: true };
}

export async function toPersistedSettings(ctx: StorageContext, settings: AppSettings, disk?: unknown): Promise<SealedSettings> {
  const raw = isRecord(disk) ? disk : {};
  const pub = settings.publishing ?? DEFAULT_PUBLISH_CONFIG;
  const comfy = settings.comfyui ?? DEFAULT_COMFYUI_CONFIG;
  const llm = await sealSecret(ctx, settings.llm.apiKey, readSlot(raw.llm, 'apiKey', 'apiKeyEncrypted'));
  const webhook = await sealSecret(ctx, pub.webhookToken, readSlot(raw.publishing, 'webhookToken', 'webhookTokenEncrypted'));
  const wp = await sealSecret(ctx, pub.wpAppPassword, readSlot(raw.publishing, 'wpAppPassword', 'wpAppPasswordEncrypted'));
  const gh = await sealSecret(ctx, pub.githubToken, readSlot(raw.publishing, 'githubToken', 'githubTokenEncrypted'));
  const auth = await sealSecret(ctx, comfy.authToken, readSlot(raw.comfyui, 'authToken', 'authTokenEncrypted'));

  const persisted: PersistedAppSettings = {
    llm: {
      ...settings.llm,
      apiKey: llm.slot.plain,
      ...(llm.slot.encrypted ? { apiKeyEncrypted: llm.slot.encrypted } : {}),
    },
    fanqie: { ...settings.fanqie },
    appearance: settings.appearance ? { ...settings.appearance } : undefined,
    publishing: {
      ...pub,
      webhookToken: webhook.slot.plain,
      ...(webhook.slot.encrypted ? { webhookTokenEncrypted: webhook.slot.encrypted } : {}),
      wpAppPassword: wp.slot.plain,
      ...(wp.slot.encrypted ? { wpAppPasswordEncrypted: wp.slot.encrypted } : {}),
      githubToken: gh.slot.plain,
      ...(gh.slot.encrypted ? { githubTokenEncrypted: gh.slot.encrypted } : {}),
    },
    comfyui: {
      ...comfy,
      authToken: auth.slot.plain,
      ...(auth.slot.encrypted ? { authTokenEncrypted: auth.slot.encrypted } : {}),
    },
    ...(settings.skills ? { skills: settings.skills } : {}),
  };
  return {
    persisted,
    blocked: llm.blocked || webhook.blocked || wp.blocked || gh.blocked || auth.blocked,
  };
}
