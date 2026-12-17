

/**
 * 常见番茄自定义字库 PUA（Private Use Area）码位映射表。
 * 映射区间外残留的 U+E000-U+F8FF 私用区字符会在清洗阶段被剔除，避免出现乱码方框。
 */
const FANQIE_PUA_MAP: Readonly<Record<number, string>> = {
  0xe3e8: '0',
  0xe3e9: '1',
  0xe3ea: '2',
  0xe3eb: '3',
  0xe3ec: '4',
  0xe3ed: '5',
  0xe3ee: '6',
  0xe3ef: '7',
  0xe3f0: '8',
  0xe3f1: '9',
  0xe3f2: '的',
  0xe3f3: '一',
  0xe3f4: '是',
  0xe3f5: '了',
  0xe3f6: '不',
  0xe3f7: '在',
  0xe3f8: '人',
  0xe3f9: '有',
  0xe3fa: '我',
  0xe3fb: '他',
  0xe3fc: '这',
  0xe3fd: '中',
  0xe3fe: '大',
  0xe3ff: '来',
  0xe400: '上',
  0xe401: '个',
  0xe402: '到',
  0xe403: '说',
  0xe404: '们',
  0xe405: '为',
  0xe406: '子',
  0xe407: '和',
  0xe408: '你',
  0xe409: '地',
  0xe40a: '出',
  0xe40b: '道',
  0xe40c: '也',
  0xe40d: '时',
  0xe40e: '年',
  0xe40f: '得',
  0xe410: '就',
  0xe411: '，',
  0xe412: '。',
  0xe413: '！',
  0xe414: '？',
  0xe415: '“',
  0xe416: '”',
};

export function decodeFanqiePuaText(raw: string): string {
  if (raw.length === 0) {
    return '';
  }
  let output = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0);
    if (code === undefined) {
      continue;
    }
    if (code >= 0xe000 && code <= 0xf8ff) {
      const mapped = FANQIE_PUA_MAP[code];
      if (mapped !== undefined) {
        output += mapped;
      }
      continue;
    }
    if (code === 0x200b || code === 0x200c || code === 0x200d || code === 0xfeff) {
      continue;
    }
    output += ch;
  }
  return output
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
