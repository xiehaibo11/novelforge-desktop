import { safeStorage, session } from 'electron';
import type { SecretCipher } from '../services/storageService';

export function createElectronSecretCipher(): SecretCipher {
  return {
    isAvailable: (): boolean => {
      try {
        return safeStorage.isEncryptionAvailable();
      } catch {
        return false;
      }
    },
    encrypt: (plain: string): string => safeStorage.encryptString(plain).toString('base64'),
    decrypt: (cipherText: string): string =>
      safeStorage.decryptString(Buffer.from(cipherText, 'base64')),
  };
}

export function installProductionCsp(devServerUrl: string | null): void {
  if (devServerUrl) {
    return;
  }
  const prodCsp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' novelforge-media: data: https: blob:",
    "media-src 'self' novelforge-media: data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
  ].join('; ');

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [prodCsp],
      },
    });
  });
}
