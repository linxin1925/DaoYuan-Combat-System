const assert = require('node:assert/strict');
const fs = require('node:fs');

const regexes = JSON.parse(fs.readFileSync('V0.7/道渊-战斗正则.json', 'utf8'));
const round = regexes.find(item => item.id === 'daoyuan-combat-round-wrap');
assert.ok(round && round.disabled === false, '整轮战斗面板正则必须存在并启用');
const roundLiteral = round.findRegex.match(/^\/(.*)\/([a-z]*)$/s);
assert.ok(roundLiteral, '整轮战斗面板正则必须是可解析的 /pattern/flags 格式');
const roundPattern = new RegExp(roundLiteral[1], roundLiteral[2]);
const hostileThinking = '<thinking>正文后输出 `<CombatRound>`，逐字复制票据。</thinking>\n\n正文。\n\n<CombatRound>\n轮数: 0\n敌情:\n赤尾风狐·辛 | 生命:100→0\n结算:\n- R0-T1-A | 玩家→赤尾风狐·辛\n轮末: 赤尾风狐·辛死亡\n</CombatRound>\n\n<Fav></Fav>';
const wrapped = hostileThinking.replace(roundPattern, round.replaceString);
assert.match(wrapped, /<thinking>正文后输出 `<CombatRound>`/);
assert.equal((wrapped.match(/<details class="dx-combat-round">/g) || []).length, 1, '仅允许生成一个折叠面板节点');
assert.match(wrapped, /<summary class="dx-round-head"><span>⚔ 本轮战斗结算 ⚔<\/span><span class="dx-round-toggle"/);
assert.doesNotMatch(wrapped, /<details class="dx-combat-round"\s+open>/, '战斗面板必须默认收起');
assert.ok(wrapped.indexOf('dx-combat-round') > wrapped.indexOf('</thinking>'), '思维链中的标签示例不得成为面板起点');

function compileRule(rule) {
  const parsed = rule.findRegex.match(/^\/(.*)\/([a-z]*)$/s);
  assert.ok(parsed, `${rule.id} 必须是可解析的 /pattern/flags 格式`);
  return new RegExp(parsed[1], parsed[2]);
}

function renderDisplay(input) {
  return regexes
    .filter(rule => rule.disabled === false && rule.placement?.includes(2) && rule.markdownOnly === true && rule.promptOnly === false)
    .reduce((text, rule) => text.replace(compileRule(rule), rule.replaceString), input);
}

const currentRound = `<CombatRound>
轮数: 0
敌情:
赤尾风狐·辛 | 境界:二阶后期（筑基后期）（DC:31） DC:31 | 生命:100→0
赤尾风狐·庚 | 境界:二阶后期（筑基后期）（DC:31） DC:31 | 生命:100→0
赤尾风狐·己 | 境界:二阶后期（筑基后期）（DC:31） DC:31 | 生命:100→0
结算:
- R0-T1-A | 萧暮寒→赤尾风狐·辛 | 技能:天枢剑影 | D20:12+29=41 vs DC8 | D12:7+基础21.6-护甲3 | 气运:无(×1) | 境界:跨境碾压×10 | 结果:暴击 | 最终伤害:384
- R0-T2-A | 萧暮寒→赤尾风狐·庚 | 技能:七星连珠 | D20:12+29=41 vs DC8 | D12:7+基础21.6-护甲3 | 气运:无(×1) | 境界:跨境碾压×10 | 结果:暴击 | 最终伤害:384
- R0-T3-A | 萧暮寒→赤尾风狐·己 | 技能:天枢剑影 | D20:12+29=41 vs DC8 | D12:7+基础21.6-护甲3 | 气运:无(×1) | 境界:跨境碾压×10 | 结果:暴击 | 最终伤害:384
轮末: 三只赤尾风狐被斩杀退出战斗。
</CombatRound>`;
const currentRendered = renderDisplay(currentRound);
assert.doesNotMatch(currentRendered, /dx-combat-skip|AI自主裁决/, '正文战斗正则不得渲染自主裁决控件或票据');
assert.equal((currentRendered.match(/class="dx-enemy"/g) || []).length, 3, '三个玩家目标都必须渲染为敌情血条');
assert.equal((currentRendered.match(/class="dx-hpfill" style="width:0%"/g) || []).length, 3, '归零生命必须显示为空血条');
assert.equal((currentRendered.match(/class="dx-enemy-state" data-s="死亡">死亡<\/span>/g) || []).length, 3, '归零生命必须在指定位置显示死亡状态');
for (const target of ['赤尾风狐·辛', '赤尾风狐·庚', '赤尾风狐·己']) {
  assert.ok(currentRendered.includes(target), `血条缺少目标 ${target}`);
}
assert.doesNotMatch(currentRendered, /（DC:31）\s+DC:31/, '血条不得重复显示同一个 DC');
assert.doesNotMatch(currentRendered, /^\s*(?:敌情|结算)\s*[:：]\s*$/gm, '机器分段标题不得残留在显示层');
assert.equal((currentRendered.match(/class="dx-ticket"/g) || []).length, 3, '修复血条不得破坏三张玩家票据');

const legacyEnemy = '旧敌 | 境界:筑基初期 DC:20 | 五维:体20/气18/敏16/神12/运10 | 生命:75→40';
const legacyRendered = renderDisplay(`<CombatRound>\n轮数: 1\n敌情:\n${legacyEnemy}\n结算:\n轮末: 继续战斗\n</CombatRound>`);
assert.match(legacyRendered, /class="dx-enemy"/, '仍须兼容带五维字段的旧版 V0.7 敌情行');
assert.match(legacyRendered, /style="width:40%"/, '旧版敌情行的结算后生命必须进入血条宽度');
assert.match(legacyRendered, /data-s="重伤">重伤<\/span>/, '40 点生命必须显示重伤');

const stageBoundaries = [
  [100, '完好'], [99, '轻伤'], [71, '轻伤'],
  [70, '重伤'], [31, '重伤'],
  [30, '濒死'], [1, '濒死'], [0, '死亡'],
];
for (const [hp, stage] of stageBoundaries) {
  const stageLine = `边界敌人${hp} | 境界:筑基初期 DC:20 | 生命:100→${hp}`;
  const stageRendered = renderDisplay(`<CombatRound>\n轮数: 1\n敌情:\n${stageLine}\n结算:\n轮末: 测试\n</CombatRound>`);
  assert.match(stageRendered, new RegExp(`data-s="${stage}">${stage}<\\/span>`), `${hp} 点生命必须显示${stage}`);
  assert.match(stageRendered, new RegExp(`style="width:${hp}%"`), `${hp} 点生命必须对应 ${hp}% 血条`);
}

const npc = regexes.find(item => item.id === 'daoyuan-combat-ticket-npc');
assert.ok(npc && npc.disabled === false, 'NPC 展示票据正则必须存在并启用');

const literal = npc.findRegex.match(/^\/(.*)\/([a-z]*)$/s);
assert.ok(literal, 'NPC 正则必须是可解析的 /pattern/flags 格式');
const pattern = new RegExp(literal[1], literal[2]);
const line = '- N0-1 | 温小暖→赤尾风狐·首领甲 | 行动:符箓牵制 | 结果:暂时阻滞';
const rendered = line.replace(pattern, npc.replaceString);
for (const marker of ['dx-ticket npc', '温小暖', '赤尾风狐·首领甲', '符箓牵制', '暂时阻滞']) {
  assert.ok(rendered.includes(marker), `NPC 票据渲染缺少 ${marker}`);
}

const cot = fs.readFileSync('V0.7/道渊-战斗CoT-通用版.txt', 'utf8');
assert.match(cot, /脚本只权威计算玩家攻击/);
assert.match(cot, /NPC是否参战由正文AI/);
assert.match(cot, /N\{轮数\}-\{序号\} \| NPC名→目标名 \| 行动:简述 \| 结果:叙事结果/);
assert.doesNotMatch(cot, /每轮按脚本先攻轴处理全部存活单位/);
assert.match(cot, /收到战斗脚本签发的“道渊战斗AI自主裁决票据”/);
assert.match(cot, /本轮最高优先级执行命令/);
assert.match(cot, /必须逐条、完整、实际执行票据中的全部强制要求/);
assert.match(cot, /不得只识别“进入自主裁决路由”后仍按普通剧情推进/);
assert.match(cot, /剧情规划、act、scene、then、推进节奏、互动安排/);
assert.match(cot, /正文必须实际完成该战斗/);
assert.match(cot, /确定性战斗路由与CombatRound输出/);
assert.match(cot, /开标签写“左尖括号\+CombatRound\+右尖括号”/);
assert.match(cot, /闭标签写“左尖括号\+斜杠\+CombatRound\+右尖括号”/);
assert.match(cot, /轮数:.*\n敌情:.*\n结算:\n- .*\nNPC行动:.*\n轮末:/s);
assert.doesNotMatch(cot, /<\/?CombatRound>/);
assert.match(cot, /标签名、字段名、字段顺序、冒号、换行和票据文本必须严格保持/);
assert.match(cot, /敌情行、R类票据及其ID和数字必须逐字复制脚本注入内容/);
assert.match(cot, /敌情:\n\[逐字复制脚本注入“=== 敌情 ===”内的每一条敌人数据行/);
assert.match(cot, /一个且仅一个/);

const helperSource = fs.readFileSync('脚本/helper-combat.js', 'utf8');
assert.match(helperSource, /lines\.push\('敌情:'\);\s*lines\.push\('\[逐字复制上方“=== 敌情 ===”内的每一条敌人数据行/);

const worldbook = JSON.parse(fs.readFileSync('V0.7/道渊-战斗世界书 V0.7.json', 'utf8'));
const reasonEntry = Object.values(worldbook.entries || {}).find(entry => Number(entry.uid) === 22);
assert.match(reasonEntry?.content || '', /AI自主裁决票据（玩家主动、单次）/);
assert.match(reasonEntry?.content || '', /主角身份本身不额外提供命中、免伤、幸存或胜利加成/);
assert.match(reasonEntry?.content || '', /已有气运的全部明确效果必须正常参与裁决/);
assert.match(reasonEntry?.content || '', /不延续到下一轮、继续生成、重Roll、删除楼层后的重建或其他楼层/);

console.log('combat NPC display contract tests passed');
