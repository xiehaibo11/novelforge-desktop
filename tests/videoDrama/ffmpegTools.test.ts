import { describe, expect, it } from 'vitest';
import { execFileAsync } from '../../src/main/services/videoDrama/ffmpegTools';

describe('execFileAsync', () => {
  it('正常退出返回输出；退出码非零时抛错并带上程序自己打印的原因', async () => {
    const ok = await execFileAsync(process.execPath, ['-e', 'process.stdout.write("1.5")'], { timeout: 5000 });
    expect(ok.stdout).toBe('1.5');

    await expect(
      execFileAsync(process.execPath, ['-e', 'process.stderr.write("找不到声音设备"); process.exit(3)'], { timeout: 5000 }),
    ).rejects.toThrow('找不到声音设备');
  });
});
