const assert = require('node:assert/strict');
const {
  _activeMessageText,
  _selectCombatContextMessages,
  _hasValidCombatRound,
  _restoreCombatState,
} = require('./helper-combat.js');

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

console.log('combat lifecycle tests passed');
