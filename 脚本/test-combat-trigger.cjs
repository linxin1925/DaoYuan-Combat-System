const assert = require('node:assert/strict');
const { _playerCommandText, _hasExplicitCombatIntent, _resolveForcedEnemyNames, _identifyCombatants } = require('./helper-combat.js');

const unit = (extra = {}) => ({
  境界: '筑基圆满',
  生命: 80,
  五维: {
    攻伐: { 合计: 28 }, 御守: { 合计: 26 }, 遁速: { 合计: 24 },
    神魂: { 合计: 24 }, 灵压: { 合计: 24 },
  },
  ...extra,
});
const base = {
  主角: { 姓名: '测试主角', ...unit({ 境界: '金丹初期', 生命: 100 }) },
  人物: {}, 道侣: {},
  妖兽: { 火毒蝾螈: unit({ 敌对状态: '敌对' }) },
  战斗: { 是否战斗中: false, 当前轮次: 0 },
};

assert.equal(_hasExplicitCombatIntent('你还能战斗吗？不能就躲起来。'), false);
assert.equal(_hasExplicitCombatIntent('我观察两头妖兽，暂时不要攻击。'), false);
assert.equal(_hasExplicitCombatIntent('我施展七星剑诀攻击妖兽。'), true);
assert.equal(_hasExplicitCombatIntent('我用九阳灵力压制住妖兽，然后挥剑斩向它。'), true);
assert.equal(_identifyCombatants(base).战斗中, false);
const forced = _identifyCombatants(base, { forceCombat: true });
assert.equal(forced.战斗中, false, '只有攻击意图但无法定位目标时不得凭空生成玩家票据');
assert.equal(forced.意图预触发, undefined);
assert.deepEqual(forced.敌人.map(x => x.name), []);

const neutralBeast = { ...base, 妖兽: { 火毒蝾螈: unit({ 敌对状态: '中立' }) } };
const beastTargets = _resolveForcedEnemyNames(neutralBeast, '我挥剑攻击这头妖兽。', '火毒蝾螈正伏在岩壁上观察众人。');
assert.deepEqual([...beastTargets], [], '未写具体名字时不得根据上一楼自动猜目标');
assert.deepEqual(_identifyCombatants(neutralBeast, { forceCombat: true, forcedEnemyNames: beastTargets }).敌人.map(x => x.name), []);
const namedBeastTargets = _resolveForcedEnemyNames(neutralBeast, '施展「焚天剑气」鈾→攻击「火毒蝾螈」', '');
assert.deepEqual([...namedBeastTargets], ['火毒蝾螈']);

const neutralPerson = { ...base, 妖兽: {}, 人物: { 路人甲: unit({ 关系阶段: '陌生' }) } };
const personTargets = _resolveForcedEnemyNames(neutralPerson, '施展「焚天剑气」鈾→攻击「路人甲」', '路人甲站在门边。');
assert.deepEqual([...personTargets], ['路人甲']);
assert.deepEqual(_identifyCombatants(neutralPerson, { forceCombat: true, forcedEnemyNames: personTargets }).敌人.map(x => x.name), ['路人甲']);

assert.equal(_resolveForcedEnemyNames(neutralPerson, '我攻击敌人。', '路人甲站在门边。').size, 0);

const foxPack = {
  ...base,
  人物: { 温小暖: unit({ 关系阶段: '陌生' }) },
  妖兽: Object.fromEntries(['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛'].map(suffix => [
    `赤尾风狐·${suffix}`,
    unit({ 敌对状态: '交战', 本体: '赤尾风狐', 名称: '赤尾风狐' }),
  ])),
};
const augmented = '施展「天枢剑影」鈾→攻击「赤尾风狐·辛」 施展「七星连珠」鈾→攻击「赤尾风狐·庚」\n\n以上是用户的本轮输入，以下act是角色行动和台词：\n<act>\n### 温小暖\n看到八只赤尾风狐。\n</act>';
assert.equal(_playerCommandText(augmented), '施展「天枢剑影」鈾→攻击「赤尾风狐·辛」 施展「七星连珠」鈾→攻击「赤尾风狐·庚」');
assert.deepEqual([..._resolveForcedEnemyNames(foxPack, augmented, '')], ['赤尾风狐·辛', '赤尾风狐·庚']);
assert.equal(_hasExplicitCombatIntent('观察四周。\n\n以上是用户的本轮输入，以下act是角色行动和台词：\n<act>温小暖攻击赤尾风狐</act>'), false);
const mentionSpectator = '让温小暖藏好，我施展「天枢剑影」鈾→攻击「赤尾风狐·辛」。';
assert.deepEqual([..._resolveForcedEnemyNames(foxPack, mentionSpectator, '')], ['赤尾风狐·辛'], '被提到但未受攻击的名字不得进入敌情');
assert.deepEqual([..._resolveForcedEnemyNames(foxPack, '施展天枢剑影，攻击赤尾风狐·辛', '')], [], '旧自然语言格式不得触发技能票据');
assert.deepEqual(_identifyCombatants(foxPack, { forceCombat: true, forcedEnemyNames: new Set() }).敌人, [], '既有交战状态不得自动扩张敌情');

console.log('combat trigger tests passed');
