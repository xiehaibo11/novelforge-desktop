import { describe, expect, it } from 'vitest';
import {
  extractExplicitProtagonistName,
  extractProtagonistName,
} from '../../src/main/services/storage/blueprintNames';
import { normalizeCharacterCard } from '../../src/main/services/storage/normalizers';

describe('主角姓名自动抽取与角色卡修复', () => {
  it('可靠抽取显式姓名键、【主角·姓名】、称号后紧跟真名及全角空格格式', () => {
    expect(extractProtagonistName('【主角·纪衡】21岁，老柏船坞补船学徒', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角：陈野】', '')).toBe('陈野');
    expect(extractProtagonistName('【主角：纪衡】21岁', '')).toBe('纪衡');
    expect(extractProtagonistName('主角·纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('主角：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('姓名：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('真名：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('本名：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('主角名：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('主角名字：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角】纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角】\u3000纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('主角叫纪衡，19岁', '')).toBe('纪衡');
    expect(extractProtagonistName('主角名为纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('主角名曰纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('主角是纪衡，老柏船坞学徒', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角•纪衡】船坞学徒', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角・纪衡】船坞学徒', '')).toBe('纪衡');
    expect(extractProtagonistName('主角-纪衡，21岁', '')).toBe('纪衡');
    expect(extractProtagonistName('主角—纪衡，21岁', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角·司马青衫】19岁，边城账房', '')).toBe('司马青衫');
    expect(extractProtagonistName('【主角·笑面狠人】纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('【主角·寒门书生】李长青', '')).toBe('李长青');
    expect(extractProtagonistName('【主角·赘婿】林北', '')).toBe('林北');
    expect(extractProtagonistName('【主角人设：护短记仇、账目控】姓名：纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('【绑定灵兽·石墩】青壳老龟\n纪衡，19岁', '')).toBe('纪衡');
    expect(extractProtagonistName('【补船学徒·纪衡】21岁', '')).toBe('纪衡');
    expect(extractProtagonistName('纪衡，21岁，老柏船坞补船学徒', '')).toBe('纪衡');
  });

  it('严格拦截称号/地点/标签/形容词/灵兽/自然词等误抽负例', () => {
    expect(extractProtagonistName('【主角·船坞小工】', '')).toBe('主角');
    expect(extractProtagonistName('补船小工，护短记仇\n开局导入', '')).toBe('主角');
    expect(extractProtagonistName('账目控，笑面狠人，19岁', '')).toBe('主角');
    expect(extractProtagonistName('护短记仇，冷静果断', '')).toBe('主角');
    expect(extractProtagonistName('落魄书生，重情重义', '')).toBe('主角');
    expect(extractProtagonistName('补船学徒，曾经是名门弟子', '')).toBe('主角');
    expect(extractProtagonistName('老柏船坞，纪衡是补船学徒。', '')).toBe('纪衡');
    expect(extractProtagonistName('九曲渡，补船学徒纪衡', '')).toBe('纪衡');
    expect(extractProtagonistName('【人设：狠辣果决】', '')).toBe('主角');
    expect(extractProtagonistName('【性格：隐忍腹黑】', '')).toBe('主角');
    expect(extractProtagonistName('【定位：底层逆袭】', '')).toBe('主角');
    expect(extractProtagonistName('【背景·赤江】', '')).toBe('主角');
    expect(extractProtagonistName('【主角人设卡（目标风格：杀伐果断 / 越阶逆袭）】', '')).toBe('主角');
    expect(extractProtagonistName('【主角·冷静克制】', '')).toBe('主角');
    expect(extractProtagonistName('测试主角，冷静果断。', '')).toBe('主角');
    expect(extractProtagonistName('开局导入', '')).toBe('主角');
    expect(extractProtagonistName('', '白雾淡淡弥漫，水面无波。')).toBe('主角');
    expect(extractProtagonistName('', '石墩低头啃着铁钉。')).toBe('主角');
    expect(extractProtagonistName('', '江风开口般呼啸，白浪看着岸边。')).toBe('主角');
    expect(extractProtagonistName('', '人群齐声开口迎客。')).toBe('主角');
  });

  it('动作句支持双字复姓与新增网文姓氏，且不因泛用副词误抽', () => {
    expect(extractProtagonistName('', '船坞光线昏暗，纪衡低头抹了一把桐油。')).toBe('纪衡');
    expect(extractProtagonistName('', '齐声开口间，裴寂抬眼望来。')).toBe('裴寂');
    expect(extractProtagonistName('', '灯影一晃，晏辞轻笑一声。')).toBe('晏辞');
    expect(extractProtagonistName('', '院门嘎吱一响，祁夜皱眉起身。')).toBe('祁夜');
    expect(extractProtagonistName('', '案前茶已凉透，温砚起身推门。')).toBe('温砚');
    expect(extractProtagonistName('', '长街雨落，景明抬手挡下刀锋。')).toBe('景明');
    expect(extractProtagonistName('', '厉声开口者不绝，霍沉眯眼看着账簿。')).toBe('霍沉');
    expect(extractProtagonistName('', '风起廊下，厉渊抬眼冷笑。')).toBe('厉渊');
    expect(extractProtagonistName('', '夜色沉沉，殷彻转身离开。')).toBe('殷彻');
    expect(extractProtagonistName('', '堂内鸦雀无声，穆青挑眉一笑。')).toBe('穆青');
    expect(extractProtagonistName('', '风雪交加，凌霄低头看剑。')).toBe('凌霄');
    expect(extractProtagonistName('', '钟鼓方歇，齐珩抬眼扫过众人。')).toBe('齐珩');
    expect(extractProtagonistName('', '议事厅内，司马昭起身拱手。')).toBe('司马昭');
    expect(extractProtagonistName('', '月下石阶，欧阳锋冷笑一声。')).toBe('欧阳锋');
    expect(extractProtagonistName('', '廊下灯暗，慕容复抬眼看人。')).toBe('慕容复');
    expect(extractProtagonistName('', '帘后微动，上官婉儿挑眉开口。')).toBe('上官婉儿');
    expect(extractProtagonistName('', '棋局未终，诸葛青轻笑落子。')).toBe('诸葛青');
    expect(extractProtagonistName('', '断崖风急，独孤求败转身离去。')).toBe('独孤求败');
  });

  it('normalizeCharacterCard 仅凭高置信显式信息恢复真名，绝不静默篡改无真名历史卡', () => {
    expect(extractExplicitProtagonistName('落魄书生，重情重义')).toBeNull();
    expect(extractExplicitProtagonistName('补船小工，护短记仇')).toBeNull();

    const recoveredFromArchetype = normalizeCharacterCard({
      id: 'char-protag-1',
      name: '主角',
      role: 'protagonist',
      notes: '开局导入',
      archetype: '【主角·纪衡】19岁',
      traits: ['护短'],
      catchphrase: '',
      currentState: '在老柏船坞当学徒',
    });
    expect(recoveredFromArchetype?.name).toBe('纪衡');

    const recoveredFromAgeNotes = normalizeCharacterCard({
      id: 'char-protag-2',
      name: '主角',
      role: 'protagonist',
      notes: '纪衡，21岁，老柏船坞补船学徒',
      archetype: '老柏船坞补船学徒',
      traits: [],
      catchphrase: '',
      currentState: '',
    });
    expect(recoveredFromAgeNotes?.name).toBe('纪衡');

    const keepUnnamedEpithetA = normalizeCharacterCard({
      id: 'char-protag-3',
      name: '主角',
      role: 'protagonist',
      notes: '开局导入',
      archetype: '落魄书生，重情重义',
      traits: [],
      catchphrase: '',
      currentState: '',
    });
    expect(keepUnnamedEpithetA?.name).toBe('主角');

    const keepUnnamedEpithetB = normalizeCharacterCard({
      id: 'char-protag-4',
      name: '主角',
      role: 'protagonist',
      notes: '开局导入',
      archetype: '补船小工，护短记仇',
      traits: [],
      catchphrase: '',
      currentState: '',
    });
    expect(keepUnnamedEpithetB?.name).toBe('主角');

    const untouchedNamed = normalizeCharacterCard({
      id: 'char-protag-5',
      name: '陈野',
      role: 'protagonist',
      notes: '开局导入',
      archetype: '【主角·纪衡】19岁',
      traits: [],
      catchphrase: '',
      currentState: '',
    });
    expect(untouchedNamed?.name).toBe('陈野');
  });
});
