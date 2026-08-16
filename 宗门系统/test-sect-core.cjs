const assert = require('node:assert/strict');
const sect = require('./helper-sect.js');
const roleManifest = require('./organization-roles.json');

function baseState() {
  return {
    世界: { 当前时间: '元会历·3726年·1月1日' },
    主角: {
      宗门: '太玄宗',
      宗门贡献: 0,
      极品灵石: 1,
      上品灵石: 2,
      中品灵石: 25,
      下品灵石: 100000,
    },
    宗门: {
      来源: '自建',
      类型: '宗门',
      职位: '宗主',
      个人声望: 20,
      天下声望: 80,
      建设资金: 100000,
      现状: '草创',
      最近建设: '',
      _结算记录: [],
      自建档案: {
        总人数: 5000,
        特色建筑: '太玄道碑',
      },
      建筑: {},
    },
    宗门关系: {},
  };
}

assert.equal(sect.constructionCost(5000, 1), 5000);
assert.equal(sect.constructionCost(5000, 2), 20000);
assert.equal(sect.formatSpiritStones(125600), '12上品·56中品');
assert.equal(sect.fameTier(80), '威名远扬');
assert.equal(sect.relationTier(-85), '死敌');
assert.equal(sect.canonicalRelationKey('血神宫', '蜀山剑门'), '蜀山剑门↔血神宫');
assert.deepEqual(Object.keys(sect.roleCatalogs).sort(), Object.keys(roleManifest.generic).sort());
assert.deepEqual(Object.keys(sect.fixedOrganizationRoleCatalogs).sort(), Object.keys(roleManifest.fixed).sort());
for (const [name, item] of Object.entries(roleManifest.fixed)) {
  assert.deepEqual(
    Object.keys(sect.fixedOrganizationRoleCatalogs[name]),
    Object.keys(item.roles),
    `${name}的脚本职位表必须与权威清单一致`,
  );
}

{
  const state = baseState();
  const result = sect.applyConstruction(state, '宗门主殿');
  assert.equal(result.ok, true);
  assert.equal(result.cost, 5000);
  assert.equal(result.data.主角.下品灵石, 100000);
  assert.equal(result.data.主角.中品灵石, 25);
  assert.equal(result.data.宗门.建设资金, 95000);
  assert.deepEqual(result.data.宗门.建筑.宗门主殿, { 等级: 1, 状态: '正常' });
  assert.equal(state.主角.下品灵石, 100000, '纯函数不得修改输入');
  assert.equal(state.宗门.建设资金, 100000, '纯函数不得修改输入');
}

{
  const state = baseState();
  const result = sect.applyCustomFoundation(state, {
    理念: '以剑问道，护持同道',
    所在地域: '玄天界·东极',
    主要驻地: '青冥峰',
    灵脉品级: '上品灵脉',
  });
  assert.equal(result.ok, true);
  assert.equal(result.data.宗门.自建档案.主要驻地, '青冥峰');
  assert.equal(result.data.宗门.自建档案.灵脉品级, '上品灵脉');
  const fixed = baseState();
  fixed.宗门.来源 = '世界书';
  assert.equal(sect.applyCustomFoundation(fixed, result.foundation).code, 'READ_ONLY_FOUNDATION');
}

{
  const state = baseState();
  state.主角.宗门 = '玄霄盟';
  state.宗门.职位 = '宗主';
  assert.equal(sect.getSystemRole(state), '宗主');
  assert.equal(sect.getRoleDisplayTitle(state), '盟主');
  assert.equal(sect.inferSelfBuiltLeaderTitle('万象会'), '会长');
  assert.equal(sect.inferSelfBuiltLeaderTitle('无名势力'), '首领');
  const renamed = sect.applyCustomLeaderTitle(state, '总舵主');
  assert.equal(renamed.ok, true);
  assert.equal(renamed.data.宗门.职位, '宗主', '权限字段保持规范键');
  assert.equal(renamed.data.宗门.显示职位, '总舵主');
  assert.equal(sect.getRoleDisplayTitle(renamed.data), '总舵主');
  assert.match(sect.buildFacilityPrompt(renamed.data), /内部职位：宗主｜对外称谓：总舵主/);
  const legacy = baseState();
  legacy.主角.宗门 = '凌霄剑宗';
  legacy.宗门.职位 = '掌门';
  assert.equal(sect.getSystemRole(legacy), '宗主', '仅自建旧称谓允许兼容归一');
  assert.equal(sect.getRoleDisplayTitle(legacy), '掌门', '旧存档显示称谓不丢失');
  legacy.宗门.来源 = '世界书';
  assert.equal(sect.getSystemRole(legacy), '掌门', '固定势力不得被近义映射');
}

{
  const state = baseState();
  state.宗门.自建档案.特色建筑 = '太玄道碑';
  state.宗门.自建档案.特色能力 = '参悟道法';
  state.宗门.建筑.太玄道碑 = { 等级: 2, 状态: '正常' };
  const result = sect.applyCustomFeature(state, '万法问心碑', '供弟子参悟功法并接受问心试炼');
  assert.equal(result.ok, true);
  assert.equal(result.data.宗门.自建档案.特色建筑, '万法问心碑');
  assert.equal(result.data.宗门.建筑.万法问心碑.等级, 2, '改名必须保留已有建筑等级');
  assert.equal(result.data.宗门.建筑.太玄道碑, undefined);
  state.宗门.来源 = '世界书';
  assert.equal(sect.applyCustomFeature(state, '不可修改', '不可修改').code, 'READ_ONLY_FEATURE');
}

{
  const state = baseState();
  const result = sect.applyContribution(state, 12500);
  assert.equal(result.ok, true);
  assert.equal(result.data.主角.下品灵石, 87500);
  assert.equal(result.data.宗门.建设资金, 112500);
  assert.equal(state.主角.下品灵石, 100000, '注资纯函数不得修改输入');
}

{
  const state = baseState();
  const result = sect.applyContribution(state, 12, '中品灵石');
  assert.equal(result.ok, true);
  assert.equal(result.lowGradeAmount, 1200);
  assert.equal(result.data.主角.中品灵石, 13);
  assert.equal(result.data.主角.下品灵石, 100000, '注资不得串改其他品级');
  assert.equal(result.data.宗门.建设资金, 101200);
  assert.equal(state.主角.中品灵石, 25, '注资纯函数不得修改输入');
}

{
  const state = baseState();
  assert.equal(sect.applyContribution(state, 1, '上品灵石').lowGradeAmount, 10000);
  assert.equal(sect.applyContribution(state, 1, '极品灵石').lowGradeAmount, 1000000);
  assert.equal(sect.applyContribution(state, 1, '仙石').code, 'INVALID_GRADE');
  assert.equal(sect.applyContribution(state, 26, '中品灵石').code, 'INSUFFICIENT_PERSONAL_FUNDS');
}

{
  const state = baseState();
  state.宗门.建设资金 = 1000;
  const result = sect.applyConstruction(state, '宗门主殿');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'INSUFFICIENT_FUNDS');
}

{
  const state = baseState();
  state.宗门.建筑.宗门主殿 = { 等级: 2, 状态: '正常' };
  const result = sect.applyConstruction(state, '宗门主殿');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'SCALE_LIMIT', '小型宗门不得建设3级建筑');
}

{
  const state = baseState();
  state.宗门.建筑.宗门主殿 = { 等级: 1, 状态: '受损' };
  const result = sect.applyConstruction(state, '宗门主殿');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NEEDS_REPAIR');
}

{
  const state = baseState();
  state.宗门.职位 = '外门弟子';
  const result = sect.applyConstruction(state, '宗门主殿');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NO_PERMISSION');
}

{
  const state = baseState();
  state.主角.宗门 = '黑金阁';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '地下组织';
  state.宗门.职位 = '金面执事';
  const result = sect.applyConstruction(state, '金面交易据点');
  assert.equal(result.ok, true);
  assert.equal(result.targetLevel, 2, '固定势力既有据点应从基线1级升级');
  const denied = sect.applyConstruction(state, '血面暗杀据点');
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'NO_PERMISSION');
}

{
  const state = baseState();
  state.主角.宗门 = '蜀山剑门';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '宗门';
  state.宗门.职位 = '宗主';
  state.宗门.建设资金 = 1000000;
  const catalog = sect.getBuildingCatalog(state);
  assert.equal(catalog.宗门主殿.baselineLevel, 5, '顶尖固定宗门应读取成熟建设基线');
  assert.equal(catalog.山门.baselineLevel, 4);
  const feature = sect.validateConstruction(state, '特色建筑');
  assert.equal(feature.code, 'MAX_LEVEL', '蜀山九层锁妖塔应按世界书名称识别为5级既有特色建筑');
}

{
  const state = baseState();
  state.主角.宗门 = '合欢宗';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '无';
  state.宗门.职位 = '内门弟子';
  assert.equal(sect.inferOrganizationType(state), '宗门', '固定宗门应从正式名称兜底恢复组织类型');
  assert.equal(Object.keys(sect.getBuildingCatalog(state)).length, 8, '非法组织类型不得隐藏压缩后的固定宗门建设目录');
  assert.equal(sect.getBuildingCatalog(state).宗门主殿.baselineLevel, 5);
}

{
  const state = baseState();
  state.主角.宗门 = '湮丹宗';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '宗门';
  state.宗门.职位 = '宗主';
  state.宗门.建设资金 = 1000000;
  const catalog = sect.getBuildingCatalog(state);
  assert.equal(catalog.宗门主殿.baselineLevel, 4, '大型固定宗门应读取稳定大宗基线');
  const result = sect.applyConstruction(state, '特色建筑');
  assert.equal(result.ok, true);
  assert.equal(result.building, '百座炼丹高塔');
  assert.equal(result.targetLevel, 5);
}

{
  const state = baseState();
  state.宗门.职位 = '外门长老';
  state.宗门.建筑.宗门主殿 = { 等级: 1, 状态: '正常' };
  assert.equal(sect.applyConstruction(state, '弟子驻地').ok, true);
  const denied = sect.applyConstruction(state, '百艺诸堂');
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'NO_PERMISSION');
}

{
  const state = baseState();
  state.宗门.职位 = '外门主管';
  state.宗门.建筑.宗门主殿 = { 等级: 1, 状态: '正常' };
  const result = sect.applyConstruction(state, '弟子驻地');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NON_STANDARD_ROLE', '近义职位不得被脚本误识别或授予权限');
  assert.equal(sect.isStandardRole('宗门', '外门长老'), true);
  assert.equal(sect.isStandardRole('宗门', '外门主管'), false);
}

{
  assert.equal(sect.isStandardRole('宗门', '圣女', '合欢宗'), true);
  assert.equal(sect.isStandardRole('宗门', '丹堂堂主', '合欢宗'), false, '固定宗门不得套用其他宗门通用职位');
  assert.equal(sect.isStandardRole('仙朝', '大帝', '大周仙朝'), true);
  assert.equal(sect.isStandardRole('仙朝', '皇帝', '大周仙朝'), false, '近义最高职位不得通过固定组织白名单');
  assert.equal(sect.isStandardRole('宗门', '方丈', '大雷音寺'), true);
  assert.equal(sect.isStandardRole('宗门', '宗主', '大雷音寺'), false);
  assert.equal(sect.isStandardRole('妖族势力', '绛鳞王', '柳蛇族'), true);
  assert.equal(sect.isStandardRole('妖族势力', '族长', '柳蛇族'), false);
}

{
  const state = baseState();
  state.主角.下品灵石 = 1000000;
  state.宗门.建设资金 = 1000000;
  state.主角.宗门 = '大周仙朝';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '仙朝';
  state.宗门.职位 = '镇魔司巡察使';
  assert.equal(sect.applyConstruction(state, '镇魔司地牢').ok, true);
  const denied = sect.applyConstruction(state, '钦天监观星塔');
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'NO_PERMISSION');
}

{
  const state = baseState();
  state.主角.下品灵石 = 1000000;
  state.宗门.建设资金 = 1000000;
  state.主角.宗门 = '万宝楼';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '商会';
  state.宗门.职位 = '地阶楼主';
  assert.equal(sect.applyConstruction(state, '地阶分楼').ok, true);
  assert.equal(sect.applyConstruction(state, '地阶分楼暗室').ok, true);
  const denied = sect.applyConstruction(state, '天阶分楼');
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'NO_PERMISSION');
}

{
  const state = baseState();
  state.主角.宗门 = '神猿族';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '妖族势力';
  state.宗门.职位 = '族长';
  const result = sect.applyConstruction(state, '庚金赤铜矿脉');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'READ_ONLY_FACILITY');
}

{
  const state = baseState();
  const result = sect.applyConstruction(state, '不存在的旧建筑');
  assert.equal(result.ok, false);
  assert.equal(result.code, 'UNKNOWN_BUILDING');
}

{
  const state = baseState();
  const text = `
<SectFameEvent>
宗门: 太玄宗
影响: 正面
范围: 一域
公开: 是
归因: 明确
事件: 太玄宗击退兽潮
</SectFameEvent>
<SectRelationEvent>
势力: 太玄宗 ↔ 蜀山剑门
影响: 改善
程度: 明显
事件: 两宗联手救援仙城
</SectRelationEvent>
<SectFundEvent>
组织: 太玄宗
来源: 任务收益
规模: 中额
事件: 完成仙城护送委托
</SectFundEvent>`;
  const result = sect.settleTaggedEvents(state, text, '9');
  assert.equal(result.ok, true);
  assert.equal(result.changed, true);
  assert.equal(result.data.宗门.天下声望, 80, '天下声望交由额外变量模型，脚本不得结算SectFameEvent');
  assert.equal(result.data.宗门关系['太玄宗↔蜀山剑门'].数值, 5);
  assert.equal(result.data.宗门.建设资金, 100000, 'AI资金事件不得再进入建设资金');
  const repeated = sect.settleTaggedEvents(result.data, text, '9');
  assert.equal(repeated.changed, false, '同楼层同事件不得重复结算');
}

{
  const state = baseState();
  state.宗门.职位 = '丹堂堂主';
  state.宗门.建筑.百艺诸堂 = { 等级: 2, 状态: '正常' };
  assert.equal(sect.monthlyIncome(state), 1200);
  const first = sect.applyMonthlyIncome(state, '元会历·3726年·1月30日');
  assert.equal(first.ok, true);
  assert.equal(first.amount, 1200);
  assert.equal(first.data.宗门.建设资金, 101200);
  assert.equal(first.data.宗门.资金流水.at(-1).类型, '产业收益');
  assert.match(first.data.宗门.资金流水.at(-1).来源, /百艺诸堂/);
  const repeated = sect.applyMonthlyIncome(first.data, '元会历·3726年·1月30日');
  assert.equal(repeated.ok, false);
  assert.equal(repeated.code, 'ALREADY_SETTLED');
  const later = sect.applyMonthlyIncome(first.data, '元会历·3726年·3月1日');
  assert.equal(later.ok, true);
  assert.equal(later.months, 2);
  assert.equal(later.amount, 2400);
}

{
  assert.equal(sect.parseWorldMonth('元会历3726年·惊蛰·巳时二刻').token, '3726-02');
  assert.equal(sect.parseWorldMonth('元会历3726年·2月·惊蛰').token, '3726-02');
  assert.equal(sect.parseWorldMonth('元会历3726年·3月·惊蛰').conflict, true);
  const state = baseState();
  state.主角.姓名 = '萧暮寒';
  state.宗门.天下声望 = 20;
  state.宗门.建筑.弟子驻地 = { 等级: 2, 状态: '正常' };
  const preview = sect.monthlyRecruitmentPreview(state);
  assert.equal(preview.capacity, 50000);
  assert.equal(preview.recruited, 500, 'Lv.2驻地的招募量应随声望与现有建筑动态计算');
  state.宗门.人员架构 = {
    最高负责人: { 姓名: '', 职位: '', 状态: '在任' },
    核心成员: {
      白芷: { 职位: '外门弟子', 状态: '在任' },
      代安池: { 职位: '执事', 状态: '在任' },
    },
  };
  const result = sect.applyMonthlySettlement(state, '元会历3726年·惊蛰·巳时二刻');
  assert.equal(result.ok, true);
  assert.equal(result.recruited, 500);
  assert.match(result.message, /自动招收500名外门弟子/);
  assert.equal(result.data.宗门.自建档案.总人数, 5500);
  assert.equal(result.data.宗门.自建档案.弟子人数.外门, 500);
  assert.deepEqual(result.data.宗门.人员架构.核心成员, {});
  assert.deepEqual(result.data.宗门.人员架构.最高负责人, { 姓名: '萧暮寒', 职位: '宗主', 状态: '在任' });
  const repeated = sect.applyMonthlySettlement(result.data, '元会历3726年·2月·惊蛰');
  assert.equal(repeated.recruited, 0, '同月不得重复招募');
  const noProfile = baseState();
  noProfile.宗门.建筑.弟子驻地 = { 等级: 1, 状态: '正常' };
  noProfile.宗门.天下声望 = 0;
  delete noProfile.宗门.自建档案;
  assert.equal(sect.applyMonthlySettlement(noProfile, '元会历3726年·惊蛰').recruited, 70, '缺失自建档案时应自动补建并招募');
  assert.equal(sect.applyMonthlySettlement(state, '元会历3726年·3月·惊蛰').code, 'WORLD_TIME_CONFLICT');
}

{
  const state = baseState();
  state.主角.姓名 = '测试剑修';
  state.主角.宗门 = '蜀山剑门';
  state.宗门.来源 = '世界书';
  state.宗门.类型 = '宗门';
  state.宗门.职位 = '内门弟子';
  state.宗门.天下声望 = 0;
  state.宗门.人员架构 = {
    最高负责人: { 姓名: '白薇', 职位: '掌门', 状态: '在任' },
    核心成员: {},
  };
  const initialized = sect.applyMonthlySettlement(state, '元会历3726年·惊蛰');
  assert.equal(initialized.changed, true);
  assert.equal(initialized.data.宗门.天下声望, 0, '固定组织基线仅修复职位与人员架构，不写天下声望');
  assert.deepEqual(initialized.data.宗门.人员架构.最高负责人, { 姓名: '白薇', 职位: '宗主', 状态: '在任' });
  assert.deepEqual(initialized.data.宗门.人员架构.核心成员, {
    苏清雪: { 职位: '圣女', 状态: '在任' },
    叶冰: { 职位: '传功长老', 状态: '在任' },
    姜梦: { 职位: '无我峰峰主', 状态: '在任' },
  });
  const repeated = sect.applyMonthlySettlement(initialized.data, '元会历3726年·3月');
  assert.deepEqual(repeated.data.宗门.人员架构, initialized.data.宗门.人员架构, '一次性基线不得在后续月结丢失专名职位');
  assert.equal(repeated.data.宗门._结算记录.some(item => item === 'organization:baseline:v1:蜀山剑门'), true);
  const overwritten = structuredClone(repeated.data);
  overwritten.宗门.天下声望 = 0;
  const restored = sect.applyMonthlySettlement(overwritten, '元会历3726年·4月');
  assert.equal(restored.data.宗门.天下声望, 0, '脚本不得覆盖额外变量模型维护的天下声望');
}

{
  const state = baseState();
  const text = `
<SectFameEvent>
宗门: 太玄宗
影响: 正面
范围: 玄天界
公开: 否
归因: 明确
事件: 秘密救援
</SectFameEvent>`;
  const result = sect.settleTaggedEvents(state, text, '10');
  assert.equal(result.changed, false);
  assert.equal(result.data.宗门.天下声望, 80);
}

(async () => {
  let runtimeData = { stat_data: baseState() };
  let subscribedEvent = '';
  global.eventOn = (event, listener) => {
    subscribedEvent = event;
    return { stop() {}, listener };
  };
  delete global.Mvu;
  assert.equal(sect.installAutoSettlement(), true, 'MVU对象未就绪时也必须能预订阅完成事件');
  assert.equal(subscribedEvent, 'mag_variable_update_ended');
  global.Mvu = {
    events: { VARIABLE_UPDATE_ENDED: 'mvu:update-ended' },
    getMvuData: () => structuredClone(runtimeData),
    replaceMvuData: async next => { runtimeData = structuredClone(next); },
  };
  global.getLastMessageId = () => 21;
  global.getChatMessages = () => [{
    message_id: 21,
    role: 'assistant',
    message: '<SectFundEvent>\n组织: 太玄宗\n来源: 正式拨款\n规模: 小额\n事件: 长老会批准首批建设拨款\n</SectFundEvent>',
  }];
  global.eventOn = (event, listener) => {
    subscribedEvent = event;
    return { stop() {}, listener };
  };
  assert.equal(sect.installAutoSettlement(), true);
  assert.equal(subscribedEvent, 'mvu:update-ended');
  runtimeData.stat_data.主角.宗门 = '蜀山剑门';
  runtimeData.stat_data.宗门.来源 = '世界书';
  runtimeData.stat_data.宗门.职位 = '内门弟子';
  runtimeData.stat_data.宗门.天下声望 = 0;
  runtimeData.stat_data.宗门.人员架构 = {
    最高负责人: { 姓名: '白薇', 职位: '掌门', 状态: '在任' },
    核心成员: {},
  };
  const baseline = await sect.normalizeLatestBaseline();
  assert.equal(baseline.changed, true, '运行时基准只补写固定组织职位和人员架构');
  assert.equal(runtimeData.stat_data.宗门.天下声望, 0);
  assert.equal(Object.keys(runtimeData.stat_data.宗门.人员架构.核心成员).length, 3);
  const result = await sect.autoSettleLatestMessage();
  assert.equal(result.ok, true);
  assert.equal(result.changed, false);
  assert.equal(runtimeData.stat_data.宗门.建设资金, 100000);
  const repeated = await sect.autoSettleLatestMessage();
  assert.equal(repeated.changed, false, '自动监听重复触发不得重复入账');
  delete global.Mvu;
  delete global.getLastMessageId;
  delete global.getChatMessages;
  delete global.eventOn;
  const promptState = baseState();
  promptState.宗门.自建档案.特色建筑 = '万法问心碑';
  promptState.宗门.自建档案.特色能力 = '供弟子参悟功法并接受问心试炼';
  promptState.宗门.建筑.宗门主殿 = { 等级: 1, 状态: '正常' };
  const prompt = sect.buildFacilityPrompt(promptState);
  assert.match(prompt, /CurrentOrganizationContext/);
  assert.match(prompt, /天下声望/);
  assert.match(prompt, /人员规模|自建档案/);
  assert.match(prompt, /特色建筑=万法问心碑/);
  assert.match(prompt, /特色功能=供弟子参悟功法并接受问心试炼/);
  assert.match(prompt, /组织裁决协议/);
  assert.doesNotMatch(prompt, /SectFameEvent/);
  assert.match(prompt, /SectRelationEvent/);
  assert.match(prompt, /否则完全忽略/);
  console.log('SECT_CORE_TEST_OK');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
