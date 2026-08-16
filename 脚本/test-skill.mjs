// 技能系统逻辑测试（V0.7.1 多技能+buff蓄势）
// 运行: node 脚本/test-skill.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);

globalThis.window = globalThis;
globalThis.parent = globalThis;
globalThis.$ = () => {};
globalThis.eventOn = () => ({ stop() {} });
globalThis.toastr = { success() {}, error() {}, warning() {} };
globalThis.Mvu = { events: { VARIABLE_UPDATE_ENDED: 'mag_variable_update_ended' }, getMvuData() {} };
globalThis.tavern_events = { GENERATION_AFTER_COMMANDS: 'GENERATION_AFTER_COMMANDS' };
globalThis.injectPrompts = () => {};
globalThis.uninjectPrompts = () => {};

const helper = require('./helper-combat.js');

let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
}

const skillModalSource = readFileSync('战斗状态栏/components/SkillCastModal.vue', 'utf8');
const gongfaPanelSource = readFileSync('战斗状态栏/components/GongfaPanel.vue', 'utf8');
const panelCardSource = readFileSync('战斗状态栏/components/PanelCard.vue', 'utf8');
const statusbarDist = readFileSync('战斗状态栏/dist/index.html', 'utf8');
check('状态栏源码生成精确技能协议', skillModalSource.includes('施展「${props.skillName}」鈾→攻击「${selected.value}」'));
check('状态栏构建产物包含鈾协议标记', statusbarDist.includes('鈾→攻击'));
check('功法标题栏左侧包含AI自主裁决按钮', gongfaPanelSource.includes('#action-left') && gongfaPanelSource.includes('class="combat-autonomy-action"'));
check('PanelCard支持标题栏左侧操作位', panelCardSource.includes('name="action-left"'));
check('状态栏按钮填写精确自主裁决协议', gongfaPanelSource.includes("insertIntoInput('「AI自主裁决·后果自负」')"));
check('自主裁决按钮使用技能徽章尺寸', gongfaPanelSource.includes('padding: 0.05em 0.45em') && gongfaPanelSource.includes('border-radius: 2px') && !gongfaPanelSource.includes('min-height: 30px'));
check('状态栏构建产物包含自主裁决协议', statusbarDist.includes('AI自主裁决·后果自负'));

// ===== 1. 原有意图识别保留 =====
console.log('== 1. 原有意图识别（保留）==');
check('攻击 命中', helper._hasExplicitCombatIntent('我攻击那头妖兽'));
check('施展火系剑诀 命中（原正则词尾）', helper._hasExplicitCombatIntent('施展火系剑诀'));
check('自由措辞"凝聚剑气劈落" 原逻辑不命中（预期）', !helper._hasExplicitCombatIntent('凝聚剑气朝那妖兽劈落'));

// ===== 基础 stat_data（含功法技能 + 人物 + 妖兽）=====
const statData = {
  世界: { 游戏难度: '普通' },
  战斗: { 是否战斗中: false, 当前轮次: 0 },
  主角: {
    姓名: '陈渊',
    境界: '金丹初期（DC:49）',
    生命: 100, 灵力: 100,
    五维: { 攻伐: { 合计: 50 }, 御守: { 合计: 50 }, 遁速: { 合计: 30 }, 神魂: { 合计: 40 }, 灵压: { 合计: 40 } },
    功法: {
      焚天诀: { 品阶: '天阶', 本源: '五行-火', 效果类型: '强攻杀伐', 熟练度: 60,
        技能: {
          焚天剑气: { 类型: '攻击', 描述: '火系剑气蓄力一击' },
          火灵护体: { 类型: '防御', 描述: '火灵力裹身化解冲击' },
          爆炎术: { 类型: '攻击', 描述: '火球爆裂' },
        } },
      玄冰功: { 品阶: '玄阶', 本源: '异种-冰', 效果类型: '防御守护', 熟练度: 40,
        技能: { 冰甲术: { 类型: '防御', 描述: '凝冰成甲' }, 寒息: { 类型: '辅助', 描述: '回复灵力' } } },
      天枢剑经: { 品阶: '地阶', 本源: '五行-金', 效果类型: '强攻杀伐', 熟练度: 50,
        技能: { 天枢剑引: { 类型: '攻击', 描述: '引剑光穿刺' }, 七星镇魂: { 类型: '攻击', 描述: '七星剑气镇魂' } } },
      摇光步: { 品阶: '玄阶', 本源: '异种-风', 效果类型: '身法遁术', 熟练度: 40,
        技能: { 摇光幻步: { 类型: '辅助', 描述: '身法增幅' } } },
      九阳诀: { 品阶: '地阶', 本源: '五行-火', 效果类型: '防御守护', 熟练度: 40,
        技能: { 九阳护体: { 类型: '防御', 描述: '九阳真火护体' } } },
    },
  },
  人物: {
    血屠老祖: { 境界: '金丹中期（DC:52）', 生命: 80, 关系阶段: '敌对', 五维: { 攻伐: { 合计: 60 }, 御守: { 合计: 40 }, 遁速: { 合计: 25 }, 神魂: { 合计: 30 }, 灵压: { 合计: 30 } } },
    温小暖: { 境界: '筑基中期（DC:28）', 生命: 100, 关系阶段: '陌生', 五维: { 攻伐: { 合计: 20 }, 御守: { 合计: 22 }, 遁速: { 合计: 24 }, 神魂: { 合计: 18 }, 灵压: { 合计: 18 } } },
  },
  妖兽: {
    妖狼: { 境界: '筑基后期（DC:31）', 生命: 70, 敌对状态: '中立', 五维: { 攻伐: { 合计: 40 }, 御守: { 合计: 30 }, 遁速: { 合计: 40 }, 神魂: { 合计: 20 }, 灵压: { 合计: 20 } } },
  },
};

// ===== 0. 效果类型决定战斗主职，本源保留为副维 =====
console.log('== 0. 功法职责五维映射 ==');
const roleStats = helper._calcFiveStats(49, [
  { 名: '九阳神功', 品: '天阶', 熟: 1, 本: { 主维: '神魂', 权重: 0.8, 辅: [] }, 效: '强攻杀伐' },
  { 名: '七星剑法', 品: '天阶', 熟: 1, 本: { 主维: '灵压', 权重: 0.7, 辅: ['攻伐','御守','遁速','神魂'] }, 效: '强攻杀伐' },
]);
check('强攻杀伐九阳计入攻伐主维', roleStats.攻伐.加成来源.九阳神功 === 20, `实际=${roleStats.攻伐.加成来源.九阳神功}`);
check('强攻杀伐七星计入攻伐主维', roleStats.攻伐.加成来源.七星剑法 === 17, `实际=${roleStats.攻伐.加成来源.七星剑法}`);
check('光本源保留神魂风格副维', roleStats.神魂.加成来源.九阳神功 === 3, `实际=${roleStats.神魂.加成来源.九阳神功}`);
check('星辰本源保留灵压风格副维', roleStats.灵压.加成来源.七星剑法 === 3, `实际=${roleStats.灵压.加成来源.七星剑法}`);
check('两部强攻功法叠加后攻伐49→86', roleStats.攻伐.合计 === 86, `实际=${roleStats.攻伐.合计}`);
const weaponStats = helper._calcFiveStats(49, [
  { 名: '器物:星河剑', 品: '地阶', 熟: 80, 本: { 主维: '灵压', 权重: 0.7, 辅: ['攻伐'] }, 效: '强攻杀伐' },
]);
check('可用攻伐器物直接叠入攻伐五维', weaponStats.攻伐.合计 > 49 && weaponStats.攻伐.加成来源['器物:星河剑'] > 0, JSON.stringify(weaponStats.攻伐));

console.log('== 0.1 五维战斗交互 ==');
const neutral = { 五维: { 遁速: 50, 神魂: 50, 灵压: 50 } };
const fast = helper._fiveDimensionCombatModifier({ 五维: { 遁速: 70, 神魂: 50, 灵压: 50 } }, neutral);
check('遁速领先20提供命中+4', fast.speedHit === 4, JSON.stringify(fast));
check('遁速命中修正上限为+4', helper._fiveDimensionCombatModifier({ 五维: { 遁速: 500, 神魂: 50, 灵压: 50 } }, neutral).speedHit === 4);
const soulPen = helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 80, 灵压: 50 } }, neutral);
check('神魂领先30提供30%穿甲', soulPen.armorPenetration === 0.3, JSON.stringify(soulPen));
check('神魂穿甲上限为30%', helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 500, 灵压: 50 } }, neutral).armorPenetration === 0.3);
check('神魂落后不产生负穿甲', helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 1, 灵压: 50 } }, neutral).armorPenetration === 0);
check('灵压领先20产生×1.1', helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 50, 灵压: 70 } }, neutral).pressureMultiplier === 1.1);
check('灵压落后20产生×0.9', helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 50, 灵压: 30 } }, neutral).pressureMultiplier === 0.9);
check('灵压倍率限制×0.75~×1.25', helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 50, 灵压: 500 } }, neutral).pressureMultiplier === 1.25 && helper._fiveDimensionCombatModifier({ 五维: { 遁速: 50, 神魂: 50, 灵压: -500 } }, neutral).pressureMultiplier === 0.75);
check('擦伤取正常伤害50%', helper._regularDamageForResult('擦伤', 12.9, 12, 7) === 8.95);
check('命中保留完整正常伤害', helper._regularDamageForResult('命中', 12.9, 12, 7) === 17.9);
check('落空伤害为0', helper._regularDamageForResult('落空', 12.9, 12, 7) === 0);

// ===== 2. 技能精确协议解析 =====
console.log('== 2. 技能顺序解析 ==');
function castSkills(sd, msg) {
  return helper._resolveCastSkills(sd, msg);
}

// 单技能
const one = castSkills(statData, '施展「焚天剑气」鈾→攻击「血屠老祖」');
check('单技能解析: 焚天剑气=攻击+目标', one.length === 1 && one[0].类型 === '攻击' && one[0].目标 === '血屠老祖');
// 用户多技能场景
const multiMsg = '施展「九阳护体」 施展「天枢剑引」鈾→攻击「妖狼」 施展「七星镇魂」鈾→攻击「妖狼」 施展「摇光幻步」';
const multi = castSkills(statData, multiMsg);
check('多技能解析出 4 个', multi.length === 4, `实际=${multi.length}`);
check('九阳护体→防御无目标', multi[0]?.类型 === '防御' && multi[0]?.目标 === '');
check('天枢剑引→攻击目标妖狼', multi[1]?.类型 === '攻击' && multi[1]?.目标 === '妖狼');
check('七星镇魂→攻击目标妖狼', multi[2]?.类型 === '攻击' && multi[2]?.目标 === '妖狼');
check('摇光幻步→辅助无目标', multi[3]?.类型 === '辅助' && multi[3]?.目标 === '');
check('施展不存在的技能仍解析出(类型兜底攻击)', castSkills(statData, '施展「九天玄雷」')[0]?.类型 === '攻击');
check('旧自然语言格式不再被技能解析', castSkills(statData, '施展天枢剑引，攻击妖狼').length === 0);

// ===== 3. buff 修正（_identifyCombatants + skillBuff 数组）=====
console.log('== 3. buff 修正 ==');
function identify(stat, buff) {
  // 取消交战判定后：点名在场目标即触发战斗（测试用妖狼作强制目标）
  return helper._identifyCombatants(stat, { forceCombat: true, forcedEnemyNames: new Set(['妖狼']), skillBuff: buff });
}
const noBuff = identify(statData, []);
check('无buff：主角有效护甲=7', noBuff.主角?.有效护甲 === 7, `实际=${noBuff.主角?.有效护甲}`);
check('无buff：主角攻伐=50', noBuff.主角?.五维?.攻伐 === 50, `实际=${noBuff.主角?.五维?.攻伐}`);

const defBuff = identify(statData, [{ 类型: '防御' }]);
check('防御buff：护甲 7→10', defBuff.主角?.有效护甲 === 10, `实际=${defBuff.主角?.有效护甲}`);

const auxBuff = identify(statData, [{ 类型: '辅助' }]);
check('辅助buff：攻伐 50→60', auxBuff.主角?.五维?.攻伐 === 60, `实际=${auxBuff.主角?.五维?.攻伐}`);
check('辅助buff：命中加值 12', auxBuff.主角?.命中加值 === 12, `实际=${auxBuff.主角?.命中加值}`);
check('辅助buff：伤害基础 9', auxBuff.主角?.伤害基础 === 9, `实际=${auxBuff.主角?.伤害基础}`);

const dbl = identify(statData, [{ 类型: '防御' }, { 类型: '辅助' }]);
check('双buff：护甲10 + 攻伐60', dbl.主角?.有效护甲 === 10 && dbl.主角?.五维?.攻伐 === 60, `实际=护甲${dbl.主角?.有效护甲}/攻伐${dbl.主角?.五维?.攻伐}`);

// ===== 4. 强制目标并入（中立妖兽也可打）=====
console.log('== 4. 强制目标并入 ==');
const forced = new Set(['妖狼']);
const combat = helper._identifyCombatants(statData, { forceCombat: true, forcedEnemyNames: forced });
check('中立妖狼被识别为敌人', combat.敌人.some(e => e.name === '妖狼'));
check('战斗中=true', combat.战斗中 === true);

check('简称不派生目标', helper._resolveForcedEnemyNames(statData, '施展「焚天剑气」鈾→攻击「血屠」').size === 0);

// ===== 5. 多技能票据（每攻击技能独立一张）=====
console.log('== 5. 多技能票据 ==');
const attackSkills = multi.filter(s => s.类型 === '攻击' && s.目标);
check('带目标的攻击技能收集 2 个', attackSkills.length === 2);
const forcedWolf = new Set(['妖狼']);
const wolfCombat = helper._identifyCombatants(statData, { forceCombat: true, forcedEnemyNames: forcedWolf, skillBuff: [{ 类型: '防御' }, { 类型: '辅助' }] });
check('双buff下妖狼仍为敌人', wolfCombat.敌人.some(e => e.name === '妖狼'));
check('旁观NPC不进入脚本友方', wolfCombat.友方.length === 0);
check('点名目标存在时不扩张到其他敌对人物', wolfCombat.敌人.every(e => e.name === '妖狼'));
const tickets = helper._buildCombatTickets(wolfCombat, { value: 'test', round: 0 }, '普通', { 玩家攻击技能: attackSkills });
check('2 个攻击技能 → 2 张独立票据', tickets.length === 2, `实际=${tickets.length}`);
check('票据 ID 唯一（可各结算一次）', new Set(tickets.map(t => t.id)).size === 2);
check('独立技能使用独立骰种', tickets[0].text.match(/D20:([^+]+)/)?.[1] !== tickets[1].text.match(/D20:([^+]+)/)?.[1] || tickets[0].text.match(/D12:(\d+)/)?.[1] !== tickets[1].text.match(/D12:(\d+)/)?.[1]);
check('票据均指向妖狼', tickets.every(t => t.defender === '妖狼'));
check('权威票据攻击者仅为玩家', tickets.every(t => t.attacker === '陈渊'));
check('权威票据不包含NPC/敌方方向', tickets.every(t => !['温小暖', '血屠老祖', '妖狼'].includes(t.attacker)));
check('票据写入神魂穿甲', tickets.every(t => t.text.includes('神魂穿甲20%')), tickets[0]?.text);
check('票据写入灵压差倍率', tickets.every(t => t.text.includes('灵压:差+20(×1.1)')), tickets[0]?.text);
check('票据明确拆分攻伐与遁速命中项', tickets.every(t => /D20:.*\+攻伐\d+\+遁速\d+=/.test(t.text)), tickets[0]?.text);
const directTickets = helper._buildCombatTickets(wolfCombat, { value: 'direct', round: 0 }, '普通', { 玩家攻击技能: [] });
check('普通点名攻击只生成玩家A/S候选', directTickets.length === 2 && directTickets.every(t => t.attacker === '陈渊' && t.defender === '妖狼'));

// ===== 5.1 UID 122 DC 与简单难度同阶压制 =====
console.log('== 5.1 UID 122 DC 与简单难度倍率 ==');
check('标准境界DC覆盖文本错配值', helper._parseRealm('金丹初期（DC:40）').DC === 49);
check('表外特殊境界保留显式DC', helper._parseRealm('伪真仙（DC:210）').DC === 210);
check('同阶段差0~2保持×1', helper._playerToEnemy(58, 56, '简单').倍率 === 1);
check('简单：玩家高打低差3=×1.25', helper._playerToEnemy(58, 55, '简单').倍率 === 1.25);
check('简单：玩家高打低差6=×1.5', helper._playerToEnemy(58, 52, '简单').倍率 === 1.5);
check('简单：玩家高打低差9=×3', helper._playerToEnemy(58, 49, '简单').倍率 === 3);
check('简单：玩家低打高差3=×0.9', helper._playerToEnemy(55, 58, '简单').倍率 === 0.9);
check('简单：玩家低打高差6=×0.8', helper._playerToEnemy(52, 58, '简单').倍率 === 0.8);
check('简单：玩家低打高差9=×0.7', helper._playerToEnemy(49, 58, '简单').倍率 === 0.7);
check('简单：高阶敌人打玩家差3=×1.1', helper._enemyToPlayer(58, 55, '简单').倍率 === 1.1);
check('简单：高阶敌人打玩家差6=×1.25', helper._enemyToPlayer(58, 52, '简单').倍率 === 1.25);
check('简单：高阶敌人打玩家差9=×1.4', helper._enemyToPlayer(58, 49, '简单').倍率 === 1.4);
check('普通：玩家高打低差3/6/9', [1.2, 1.5, 2.5].every((v, i) => helper._playerToEnemy(58, [55,52,49][i], '普通').倍率 === v));
check('困难：玩家高打低差3/6/9', [1.1, 1.25, 2].every((v, i) => helper._playerToEnemy(58, [55,52,49][i], '困难').倍率 === v));
check('普通：玩家低打高差3/6/9', [.7, .5, .3].every((v, i) => helper._playerToEnemy([55,52,49][i], 58, '普通').倍率 === v));
check('困难：玩家低打高差3/6/9', [.4, .25, .1].every((v, i) => helper._playerToEnemy([55,52,49][i], 58, '困难').倍率 === v));
check('普通：高阶敌人打玩家差3/6/9', [1.25, 1.5, 2].every((v, i) => helper._enemyToPlayer(58, [55,52,49][i], '普通').倍率 === v));
check('困难：高阶敌人打玩家差3/6/9', [1.5, 2, 3].every((v, i) => helper._enemyToPlayer(58, [55,52,49][i], '困难').倍率 === v));
check('普通：低阶敌人打玩家差3/6/9', [.9, .7, .4].every((v, i) => helper._enemyToPlayer([55,52,49][i], 58, '普通').倍率 === v));
check('困难：低阶敌人打玩家差3/6/9', [.95, .85, .7].every((v, i) => helper._enemyToPlayer([55,52,49][i], 58, '困难').倍率 === v));
check('三难度同阶段均为×1', ['简单','普通','困难'].every(d => helper._playerToEnemy(58, 56, d).倍率 === 1 && helper._enemyToPlayer(56, 58, d).倍率 === 1));
check('差15以上沿用既有规则', helper._playerToEnemy(58, 43, '普通').倍率 === 3 && helper._playerToEnemy(43, 58, '普通').倍率 === .1 && helper._enemyToPlayer(58, 43, '困难').倍率 === 6);

// ===== 6. buff 蓄势状态机（跨轮）=====
console.log('== 6. buff 蓄势状态机 ==');
function mockBuffMachine(施放, 本轮攻击了, 本轮被攻击, prev) {
  const buffs = { 防御: prev.防御, 辅助: prev.辅助 };
  for (const sk of 施放) {
    if (sk.类型 === '防御') buffs.防御 = 3;
    else if (sk.类型 === '辅助') buffs.辅助 = 3;
  }
  if (buffs.辅助 > 0) buffs.辅助 = 本轮攻击了 ? 0 : buffs.辅助 - 1;
  if (buffs.防御 > 0) buffs.防御 = 本轮被攻击 ? 0 : buffs.防御 - 1;
  return buffs;
}
// A: 施展辅助 + 同轮攻击 → 增幅同轮生效并消耗
const a = mockBuffMachine([{ 类型: '辅助' }], true, false, { 防御: 0, 辅助: 0 });
check('A: 辅助+同轮攻击 → 增幅消耗归0', a.辅助 === 0, `实际=${a.辅助}`);
const aPanel = identify(statData, [{ 类型: '辅助' }]);
check('A: 同轮攻击票据增幅体现（攻伐50→60）', aPanel.主角?.五维?.攻伐 === 60, `实际=${aPanel.主角?.五维?.攻伐}`);
// B: 施展辅助但本轮无攻击 → 蓄势递减 3→2
const b = mockBuffMachine([{ 类型: '辅助' }], false, false, { 防御: 0, 辅助: 0 });
check('B: 辅助无攻击 → 蓄势 3→2', b.辅助 === 2, `实际=${b.辅助}`);
// C: 蓄势2轮后攻击 → 增幅生效并消耗
const c = mockBuffMachine([], true, false, { 防御: 0, 辅助: 2 });
check('C: 蓄势后攻击 → 增幅消耗归0', c.辅助 === 0, `实际=${c.辅助}`);
const cPanel = identify(statData, [{ 类型: '辅助' }]);
check('C: 蓄势攻击票据增幅体现', cPanel.主角?.五维?.攻伐 === 60);
// D: 防御蓄势 + 本轮被攻击 → 减伤生效并消耗
const d = mockBuffMachine([{ 类型: '防御' }], false, true, { 防御: 0, 辅助: 0 });
check('D: 防御+被攻击 → 减伤消耗归0', d.防御 === 0, `实际=${d.防御}`);
const dPanel = identify(statData, [{ 类型: '防御' }]);
check('D: 被攻击票据护甲×1.5（7→10）', dPanel.主角?.有效护甲 === 10, `实际=${dPanel.主角?.有效护甲}`);
// E: 辅助+防御同时施展，本轮只攻击不被打 → 辅助消耗、防御蓄势递减
const e = mockBuffMachine([{ 类型: '辅助' }, { 类型: '防御' }], true, false, { 防御: 0, 辅助: 0 });
check('E: 双施放 攻击不被打 → 辅助0/防御2', e.辅助 === 0 && e.防御 === 2, `实际=辅助${e.辅助}/防御${e.防御}`);
// F: buff 超时消散（3轮无动作）
const f1 = mockBuffMachine([{ 类型: '辅助' }], false, false, { 防御: 0, 辅助: 0 }); // 3→2
const f2 = mockBuffMachine([], false, false, { 防御: 0, 辅助: f1.辅助 }); // 2→1
const f3 = mockBuffMachine([], false, false, { 防御: 0, 辅助: f2.辅助 }); // 1→0
check('F: 3轮未攻击 → buff 消散', f3.辅助 === 0, `实际=${f3.辅助}`);

console.log(`\n结果: ${passed} 通过, ${failed} 失败`);
process.exit(failed ? 1 : 0);
