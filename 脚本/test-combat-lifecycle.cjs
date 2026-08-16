const assert = require('node:assert/strict');
global._ = { isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b) };
const {
  _activeMessageText,
  _selectCombatContextMessages,
  _hasValidCombatRound,
  _restoreCombatState,
  _hasCombatAutonomyCommand,
  _buildCombatAutonomyTicket,
  _refreshPlayerCombatStats,
} = require('./helper-combat.js');

const stalePlayerState = {
  主角: {
    姓名: '萧暮寒', 境界: '金丹初期（DC:49）',
    五维: {
      攻伐: { 基础: 49, 加成来源: { '功法:七星剑法': 2 }, 合计: 51 },
      御守: { 基础: 49, 加成来源: {}, 合计: 49 },
      遁速: { 基础: 49, 加成来源: {}, 合计: 49 },
      神魂: { 基础: 49, 加成来源: { '功法:九阳神功': 20 }, 合计: 69 },
      灵压: { 基础: 49, 加成来源: { '功法:七星剑法': 17 }, 合计: 66 },
    },
    功法: {
      九阳神功: { 品阶: '天阶', 本源: '异种-光', 效果类型: '强攻杀伐', 熟练度: 1 },
      七星剑法: { 品阶: '天阶', 本源: '异种-星辰', 效果类型: '强攻杀伐', 熟练度: 1 },
    },
  },
};
assert.equal(_refreshPlayerCombatStats(stalePlayerState), true);
assert.equal(stalePlayerState.主角.五维.攻伐.合计, 86, '重Roll生成前必须把旧攻伐51刷新为新版攻伐86');
assert.equal(stalePlayerState.主角.五维.攻伐.加成来源['功法:九阳神功'], 20, '九阳强攻必须在当轮签票前进入攻伐');

const users = [{ message_id: 57, message: '攻击赤尾风狐' }];
const assistants = [
  { message_id: 56, message: '上一轮场景' },
  { message_id: 58, message: '待重Roll的旧结算' },
];

for (const type of ['normal', 'regenerate', 'swipe']) {
  const selected = _selectCombatContextMessages(users, assistants, type);
  assert.equal(selected.stateMessage.message_id, 57, `${type} 应读取上一用户楼变量`);
  assert.equal(selected.contextAssistant.message_id, 56, `${type} 不应把待替换助手楼当上下文`);
}
assert.equal(_selectCombatContextMessages(users, assistants, 'continue').stateMessage.message_id, 58);
assert.equal(_selectCombatContextMessages(users, assistants.slice(0, 1), 'normal').stateMessage.message_id, 57);

assert.equal(_activeMessageText({ message: '普通读取' }), '普通读取');
assert.equal(_activeMessageText({ swipe_id: 1, swipes: ['旧回复', '当前重Roll回复'] }), '当前重Roll回复');
assert.equal(_activeMessageText({ swipe_id: 9, swipes: ['回退第一页'] }), '回退第一页');
assert.equal(_activeMessageText({ swipe_id: 0, swipes: ['攻击赤尾风狐·辛'] }), '攻击赤尾风狐·辛');

assert.equal(_hasValidCombatRound('<CombatRound>\n轮数: 1\n敌情: 狐妖\n结算:\n- R1-T1-A\n轮末: 存活\n</CombatRound>'), true);
assert.equal(_hasValidCombatRound('正文中发生攻击，但没有标签'), false);
assert.equal(_hasValidCombatRound('<CombatRound>只有结算</CombatRound>'), false);

const snapshot = {
  世界: { 时间: '上午' },
  战斗: { 当前轮次: 2 },
  主角: { 姓名: '萧暮寒', 生命: 100, 灵力: 80, 境界: '金丹' },
  妖兽: {
    '赤尾风狐·辛': { 生命: 100, 敌对状态: '交战', 备注: '原备注' },
    '赤尾风狐·庚': { 生命: 100, 敌对状态: '交战', 备注: '原备注' },
  },
  人物: {},
  道侣: {},
};
const current = {
  世界: { 时间: '中午' },
  战斗: { 当前轮次: 3 },
  主角: { 姓名: '萧暮寒', 生命: 20, 灵力: 10, 境界: '金丹' },
  妖兽: {
    '赤尾风狐·庚': { 生命: 0, 敌对状态: '死亡', 备注: '本轮非战斗备注' },
  },
  人物: {},
  道侣: {},
};
assert.equal(_restoreCombatState(current, snapshot, ['萧暮寒', '赤尾风狐·辛', '赤尾风狐·庚']), true);
assert.equal(current.战斗.当前轮次, 2);
assert.equal(current.主角.生命, 100);
assert.equal(current.主角.灵力, 80);
assert.equal(current.妖兽['赤尾风狐·辛'].生命, 100, '被删除的参战实体应恢复');
assert.equal(current.妖兽['赤尾风狐·庚'].生命, 100);
assert.equal(current.妖兽['赤尾风狐·庚'].备注, '本轮非战斗备注', '现存实体的非战斗字段应保留');
assert.equal(current.世界.时间, '中午', '非战斗系统变量不得回滚');

const autonomyCommand = '「AI自主裁决·后果自负」';
assert.equal(_hasCombatAutonomyCommand(autonomyCommand), true, '精确自主裁决协议必须触发');
assert.equal(_hasCombatAutonomyCommand(`继续前文 ${autonomyCommand}`), true, '协议可像技能协议一样追加在已有输入后');
for (const invalid of ['跳过战斗', '让AI自行发挥', 'AI自主裁决·后果自负', '「AI自主裁决」', '「AI自主裁决·风险自负」']) {
  assert.equal(_hasCombatAutonomyCommand(invalid), false, `非精确协议不得触发：${invalid}`);
}

const autonomyFixture = {
  战斗: { 当前轮次: 3 },
  主角: {
    姓名: '萧暮寒', 境界: '金丹初期', 生命: 18, 灵力: 9, 精血: 40, 状态: '重伤',
    功法: { 七星剑诀: { 技能: { 天枢剑引: { 类型: '攻击', 描述: '凝剑攻敌' } } } },
    气运: { 绝处逢生: { 使用状态: '可用', 剩余次数: 1, 效果: '满足条件时提供一次逃生机会' } },
    器物: { 断岳剑: { 品阶: '玄阶', 特效: '近战攻伐' } },
  },
  道侣: { 温小暖: { 境界: '筑基后期', 状态: '在场' } },
  人物: {},
  妖兽: { 赤尾风狐: { 境界: '元婴初期', 生命: 80, 敌对状态: '交战', 状态: '完好' } },
};
const autonomyTicket = _buildCombatAutonomyTicket(autonomyFixture, 58);
for (const required of ['AI自主裁决票据', '完整<status_current_variables>', '接管当前敌对遭遇并通过战斗解决已经存在的敌人', '本轮必须优先完整演绎并结清这场战斗', '不得把协议解释为观察、尾随、交涉、绕行、避战或普通剧情推进', '严格依据当前stat_data中的敌对状态', '只对确认的敌人进行代打', '中立、友方、同伴、仅仅在场或尚未表现敌意的对象不得', '不得凭空创造敌人', '没有任何可确认敌人', '气运必须参与', '全部气运', '常驻/被动气运始终', '条件型气运一旦战况满足原文条件就必须触发', '主动型气运由AI在自主裁决中结合战术需要自行决定发动', '判断谁敌谁友', '已有气运的全部明确效果必须正常参与裁决', '生命归零并真实死亡', '只按当前预设原本的叙事格式生成', '禁止输出CombatRound', '禁止创造任何新的自主裁决标签', '不得因对象是主角而拒绝死亡写回']) {
  assert.match(autonomyTicket, new RegExp(required), `自主裁决票据缺少硬约束：${required}`);
}
for (const duplicated of ['天枢剑引', '绝处逢生', '断岳剑', '温小暖', '赤尾风狐', '票据ID:']) {
  assert.doesNotMatch(autonomyTicket, new RegExp(duplicated), `自主裁决票据不应重复拼装stat_data：${duplicated}`);
}

console.log('combat lifecycle tests passed');
