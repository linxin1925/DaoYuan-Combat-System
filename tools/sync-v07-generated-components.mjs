import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const release = path.join(root, 'V0.7');

// 原世界书 UID 122 是 DC 体系唯一权威。V0.7 只同步该条目，不维护第二套 DC 表。
const sourceWorldbookPath = path.join(root, '世界书', '道友先上我断后.json');
const sourceWorldbook = JSON.parse(fs.readFileSync(sourceWorldbookPath, 'utf8'));
const sourceDcEntry = Object.values(sourceWorldbook.entries ?? {}).find(entry => Number(entry?.uid) === 122);
if (!sourceDcEntry?.content) throw new Error('原世界书缺少 UID 122 DC点数判定');

const combatSkipPolicy = `

AI自主裁决票据（玩家主动、单次）:
  - 只有最新用户消息逐字包含状态栏生成的精确协议“「AI自主裁决·后果自负」”，且属于普通正式生成时，战斗脚本才可签发“道渊战斗AI自主裁决票据”；自然语言、简称、上下文暗示、正文AI自述、重Roll或继续生成均不能触发。
  - 票据取代本轮确定性数值票据与CombatRound门禁。正文AI直接依据当前剧情、世界书与完整stat_data判断敌友、参战者和真实结果，不重复拼装变量内容。
  - 玩家触发协议即要求AI接管当前敌对遭遇并通过战斗解决已经存在的敌人。本轮必须优先完整演绎并结清战斗，不得改成观察、尾随、交涉、绕行、避战或普通剧情推进，也不得沿用与代打目的冲突的后续剧情安排。
  - 必须依据stat_data敌对状态、现场攻击/追杀/围猎/威胁行为及既有剧情严格识别真正敌人。只对确认的敌人代打；中立、友方、同伴、仅在场或未表现敌意者不得被强行列敌。不得凭空造敌、篡改立场或让中立者无因袭击；客观上没有可确认敌人时保持非战斗，不得伪造胜负。
  - stat_data.主角.气运中的全部气运必须逐项纳入裁决：常驻/被动气运始终按原文生效；自动或条件型气运在战况满足原文条件时必须触发；主动型气运由AI结合战术需要自行决定发动，不要求玩家另行点名。不得因气运数量多、效果强或玩家未逐项声明而忽略；只能按原文范围生效，不得扩写能力。
  - 主角身份本身不额外提供命中、免伤、幸存或胜利加成，但已有气运的全部明确效果必须正常参与裁决。综合气运后仍可合理落败、重伤、被俘、逃亡失败、生命归零或真实死亡。禁止敌人为了维持剧情降智放水或同伴凭空救场，也禁止为了证明风险而无因处死主角。
  - 自主裁决票据只存在于脚本注入层，正文只按当前预设原本的叙事格式生成；禁止输出CombatRound、票据ID、敌情/结算/NPC行动等机器分段、DC/公式/血条数据或任何新的自主裁决标签，不生成可供战斗正则渲染的票据。
  - 额外变量模型只按本轮正文已经明确发生的结果如实更新，包括主角死亡；不得沿用旧票据，不得因对象是主角而拒绝死亡写回。
  - 票据不延续到下一轮、继续生成、重Roll、删除楼层后的重建或其他楼层。`;

const oldEnemyOutput = '敌情: [实际参战敌人的姓名、境界与简短状态；伤势只能按HP比例：>70%=受创/轻伤，31%~70%=重伤，1%~30%=濒死，≤0=死亡；未知HP不写伤势，暴击不等于重伤]';
const exactEnemyOutput = '敌情:\n[逐字复制脚本注入“=== 敌情 ===”内的每一条敌人数据行；禁止摘要、改写或合并；多个敌人逐行填写]';

for (const filename of ['道渊-战斗世界书.json', '道渊-战斗世界书 V0.7.json']) {
  const targetPath = path.join(release, filename);
  const targetWorldbook = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  const targetDcEntry = Object.values(targetWorldbook.entries ?? {}).find(entry => Number(entry?.uid) === 122);
  const targetReasonEntry = Object.values(targetWorldbook.entries ?? {}).find(entry => Number(entry?.uid) === 22);
  if (!targetDcEntry) throw new Error(`${filename} 缺少 UID 122`);
  if (!targetReasonEntry?.content) throw new Error(`${filename} 缺少 UID 22 合理性审查`);
  targetDcEntry.comment = sourceDcEntry.comment;
  targetDcEntry.content = sourceDcEntry.content;
  targetReasonEntry.content = targetReasonEntry.content.replace(/\n\n(?:战斗脚本豁免|AI自主裁决票据)（玩家主动、单次）:[\s\S]*$/, '') + combatSkipPolicy;
  for (const entry of Object.values(targetWorldbook.entries ?? {})) {
    if (typeof entry?.content === 'string' && entry.content.includes(oldEnemyOutput)) {
      entry.content = entry.content.replace(oldEnemyOutput, exactEnemyOutput);
    }
  }
  fs.writeFileSync(targetPath, `${JSON.stringify(targetWorldbook, null, 2)}\n`);
  console.log(`同步原世界书 UID 122: ${path.relative(root, targetPath)}`);
  console.log(`同步世界书 UID 22 AI自主裁决票据约束: ${path.relative(root, targetPath)}`);
}

const helperSource = fs.readFileSync(path.join(root, '脚本', 'helper-combat.js'), 'utf8').replaceAll('V0.6', 'V0.7');
const helperPath = path.join(release, '道渊-战斗计算脚本.json');
const helper = JSON.parse(fs.readFileSync(helperPath, 'utf8'));
helper.content = helperSource;
helper.info = 'V0.7: 精确技能协议（施展「技能」鈾→攻击「目标」）+ 玩家攻击唯一计算源 + 重Roll活动swipe/n-2状态 + 严格目标/CombatRound边界 + NPC自主展示票据';
fs.writeFileSync(helperPath, `${JSON.stringify(helper, null, 2)}\n`);

const statusbarPath = path.join(release, '道渊-战斗状态栏.json');
const statusbar = JSON.parse(fs.readFileSync(statusbarPath, 'utf8'));
const dist = fs.readFileSync(path.join(root, '战斗状态栏', 'dist', 'index.html'), 'utf8').trimEnd();
statusbar.replaceString = `$1\n\`\`\`html\n${dist}\n\n\`\`\``;
fs.writeFileSync(statusbarPath, `${JSON.stringify(statusbar, null, 2)}\n`);

console.log(`同步战斗脚本: ${path.relative(root, helperPath)}`);
console.log(`同步状态栏: ${path.relative(root, statusbarPath)}`);
