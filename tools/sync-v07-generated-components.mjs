import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const release = path.join(root, 'V0.7');

// 原世界书 UID 122 是 DC 体系唯一权威。V0.7 只同步该条目，不维护第二套 DC 表。
const sourceWorldbookPath = path.join(root, '世界书', '道友先上我断后.json');
const sourceWorldbook = JSON.parse(fs.readFileSync(sourceWorldbookPath, 'utf8'));
const sourceDcEntry = Object.values(sourceWorldbook.entries ?? {}).find(entry => Number(entry?.uid) === 122);
if (!sourceDcEntry?.content) throw new Error('原世界书缺少 UID 122 DC点数判定');

for (const filename of ['道渊-战斗世界书.json', '道渊-战斗世界书 V0.7.json']) {
  const targetPath = path.join(release, filename);
  const targetWorldbook = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
  const targetDcEntry = Object.values(targetWorldbook.entries ?? {}).find(entry => Number(entry?.uid) === 122);
  if (!targetDcEntry) throw new Error(`${filename} 缺少 UID 122`);
  targetDcEntry.comment = sourceDcEntry.comment;
  targetDcEntry.content = sourceDcEntry.content;
  fs.writeFileSync(targetPath, `${JSON.stringify(targetWorldbook, null, 2)}\n`);
  console.log(`同步原世界书 UID 122: ${path.relative(root, targetPath)}`);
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
