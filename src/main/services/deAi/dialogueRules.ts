import type { ReplacementRule } from './replacementEngine';

export function buildDialogueRules(): ReplacementRule[] {
  return [
    {
      pattern: /(?:总而言之|综上所述)[，,]?/g,
      light: '说白了，',
      medium: '说白了，',
      hardcore: '讲人话就是，',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
    {
      pattern: /值得一提的是[，,]?/g,
      light: '顺便一提，',
      medium: '顺嘴说一句，',
      hardcore: '最搞笑的是，',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
    {
      pattern: /而且没有做空指针校验[。]?/g,
      light: '而且连空指针校验都没做。',
      medium: '连最基础的空指针校验都没写。',
      hardcore: '连最基础的空指针校验都敢省。',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
    {
      pattern: /只要我输入一个非法灵力参数[，,]整个护山大阵就会直接崩溃/g,
      light: '只要我塞个非法灵力参数进去，整个护山大阵就得崩',
      medium: '我随便塞个非法灵力参数进去，你这护山大阵当场就得崩盘',
      hardcore: '我随手塞个非法灵力参数进去，你这护山大阵当场就得炸成烟花',
      stage: '优化对话口语感（剔除台词里的书面过渡词）',
    },
  ];
}
