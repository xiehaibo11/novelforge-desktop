export function buildGenreNativeMotifPool(flags: {
  isCoder: boolean;
  isUrbanBiz: boolean;
  isGameData: boolean;
  isHorrorSuspense: boolean;
  isXuanhuanFolk: boolean;
  isHistoryFarm: boolean;
  isRomance: boolean;
  isScifiApoc: boolean;
}): string[] {
  const pool: string[] = [];
  if (flags.isCoder) {
    pool.push('天道补丁', '源码权限', '热更终端', '逻辑漏洞', '底层协议', '异常堆栈');
  }
  if (flags.isXuanhuanFolk) {
    pool.push('香火愿力', '剑道悟性', '古神遗刻', '气运命格', '无上神通', '灵脉秘钥');
  }
  if (flags.isHorrorSuspense) {
    pool.push('禁忌守则', '异常规则', '诡物契约', '暗夜怪谈', '死局破绽', '午夜禁区');
  }
  if (flags.isUrbanBiz) {
    pool.push('商业先机', '万亿筹码', '隐形财阀', '产业棋局', '点金视野', '财富杠杆');
  }
  if (flags.isGameData) {
    pool.push('隐藏词条', '矿脉爆率', '满级面板', '唯一职业', '神级掉落', '副本当局');
  }
  if (flags.isHistoryFarm) {
    pool.push('寒门策论', '边关粮道', '盐铁重器', '山河棋局', '匠造工坊', '乱世兵权');
  }
  if (flags.isRomance) {
    pool.push('心声弹幕', '退婚筹码', '豪门棋局', '反杀剧本', '清醒底牌', '命运换轨');
  }
  if (flags.isScifiApoc) {
    pool.push('末日方舟', '星海基因', '灾变先知', '机械火种', '废土堡垒', '算力核心');
  }
  if (pool.length === 0) {
    pool.push('逆天悟性', '规则漏洞', '隐藏底牌', '跨界机缘', '命运筹码', '破局奇术');
  }
  return Array.from(new Set(pool));
}
