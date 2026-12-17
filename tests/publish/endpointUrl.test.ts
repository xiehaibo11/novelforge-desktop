import { describe, expect, it } from 'vitest';
import { isValidHttpUrl } from '../../src/main/services/publish/publishHttp';
import { normalizeComfyServerUrl } from '../../src/main/services/videoDrama/comfyHttp';

describe('发布与 ComfyUI 地址的传输安全（E10）', () => {
  it('远程地址必须 https，本机回环允许 http', () => {
    expect(isValidHttpUrl('http://novel.example.com/api')).toBe(false);
    expect(isValidHttpUrl('https://novel.example.com/api')).toBe(true);
    expect(isValidHttpUrl('http://localhost:8080/hook')).toBe(true);
    expect(isValidHttpUrl('http://127.0.0.1/hook')).toBe(true);
    expect(isValidHttpUrl('http://[::1]:8080/hook')).toBe(true);
    expect(isValidHttpUrl('ftp://127.0.0.1/hook')).toBe(false);
  });

  it('ComfyUI 远程地址必须 https，本机回环允许 http', () => {
    expect(() => normalizeComfyServerUrl('http://comfy.example.com:8188')).toThrow('https://');
    expect(normalizeComfyServerUrl('https://comfy.example.com/')).toBe('https://comfy.example.com');
    expect(normalizeComfyServerUrl('http://127.0.0.1:8188')).toBe('http://127.0.0.1:8188');
  });
});
