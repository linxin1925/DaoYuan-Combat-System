// 道渊战斗系统 V0.7 发行版打包脚本
// 以当前 V0.7 发行版卡 JSON/PNG 为壳进行可重复重打包，替换世界书、MVU-ZOD、
// 战斗计算脚本、宗门脚本、状态栏与战斗正则，并清理历史遗留内容。
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const outDir = path.join(root, 'V0.7');

const cardJsonPath = path.join(outDir, '道渊-v5.3-战斗系统-V0.7-发行版.json');
const cardPngPath = path.join(outDir, '道渊-v5.3-战斗系统-V0.7-发行版.png');
const worldbookPath = path.join(outDir, '道渊-战斗世界书 V0.7.json');
const zodPath = path.join(outDir, '道渊-MVU-ZOD-V0.7.js');
const helperPath = path.join(outDir, '道渊-战斗计算脚本.json');
const sectPath = path.join(outDir, '道渊-宗门系统脚本.json');
const statusbarPath = path.join(outDir, '道渊-战斗状态栏.json');
const regexPath = path.join(outDir, '道渊-战斗正则.json');
const componentDir = path.join(outDir, '组件');
const phonePath = path.join(componentDir, '道渊小手机V0.8测试.json');
const beautifyLoadingPath = path.join(componentDir, '美化变量更新中.json');
const beautifyCompletePath = path.join(componentDir, '美化完整变量更新.json');

const outJsonPath = path.join(outDir, '道渊-v5.3-战斗系统-V0.7-发行版.json');
const outPngPath = path.join(outDir, '道渊-v5.3-战斗系统-V0.7-发行版.png');

// ---------- 读取输入 ----------
const card = JSON.parse(fs.readFileSync(cardJsonPath, 'utf8'));
const worldbook = JSON.parse(fs.readFileSync(worldbookPath, 'utf8'));
const helper = JSON.parse(fs.readFileSync(helperPath, 'utf8'));
const sect = JSON.parse(fs.readFileSync(sectPath, 'utf8'));
const statusbar = JSON.parse(fs.readFileSync(statusbarPath, 'utf8'));
const combatRegexes = JSON.parse(fs.readFileSync(regexPath, 'utf8'));
const phone = JSON.parse(fs.readFileSync(phonePath, 'utf8'));
const beautifyLoading = JSON.parse(fs.readFileSync(beautifyLoadingPath, 'utf8'));
const beautifyComplete = JSON.parse(fs.readFileSync(beautifyCompletePath, 'utf8'));
const zodSource = fs.readFileSync(zodPath, 'utf8').trim();

// ---------- 校验 ----------
if (card.spec !== 'chara_card_v3' || card.spec_version !== '3.0') throw new Error('源卡不是 Character Card V3');
const worldbookEntries = Object.values(worldbook.entries).sort((a, b) => a.uid - b.uid);
if (worldbookEntries.length !== 330) throw new Error(`世界书条目数异常: ${worldbookEntries.length}，预期330`);
if (Math.max(...worldbookEntries.map(e => e.uid)) !== 329) throw new Error('世界书最大UID不是329');
if (!Array.isArray(card.data?.extensions?.regex_scripts)) throw new Error('源卡缺少 regex_scripts');
if (!Array.isArray(card.data?.extensions?.tavern_helper?.scripts)) throw new Error('源卡缺少 TavernHelper scripts');
if (phone.type !== 'script' || !phone.id || !phone.content) throw new Error('小手机不是有效的 TavernHelper 脚本');
for (const regex of [beautifyLoading, beautifyComplete]) {
  if (!regex.id || !regex.scriptName || !regex.findRegex) throw new Error('变量美化组件不是有效的卡内正则');
}

// ---------- 世界书条目转换（V3 卡格式） ----------
function toCharacterBookEntry(entry) {
  const extensions = {
    position: entry.position,
    exclude_recursion: entry.excludeRecursion,
    prevent_recursion: entry.preventRecursion,
    delay_until_recursion: entry.delayUntilRecursion,
    display_index: entry.displayIndex,
    probability: entry.probability,
    useProbability: entry.useProbability,
    depth: entry.depth,
    selectiveLogic: entry.selectiveLogic,
    outlet_name: entry.outletName,
    group: entry.group,
    group_override: entry.groupOverride,
    group_weight: entry.groupWeight,
    scan_depth: entry.scanDepth,
    case_sensitive: entry.caseSensitive,
    match_whole_words: entry.matchWholeWords,
    use_group_scoring: entry.useGroupScoring,
    automation_id: entry.automationId,
    vectorized: entry.vectorized,
    sticky: entry.sticky,
    cooldown: entry.cooldown,
    delay: entry.delay,
    match_persona_description: entry.matchPersonaDescription,
    match_character_description: entry.matchCharacterDescription,
    match_character_personality: entry.matchCharacterPersonality,
    match_character_depth_prompt: entry.matchCharacterDepthPrompt,
    match_scenario: entry.matchScenario,
    match_creator_notes: entry.matchCreatorNotes,
    triggers: entry.triggers,
    ignore_budget: entry.ignoreBudget,
  };
  if (entry.role !== null && entry.role !== undefined) extensions.role = entry.role;
  return {
    id: entry.uid,
    keys: entry.key ?? [],
    secondary_keys: entry.keysecondary ?? [],
    comment: entry.comment ?? '',
    content: entry.content ?? '',
    constant: entry.constant === true,
    selective: entry.selective === true,
    insertion_order: entry.order ?? 100,
    enabled: entry.disable !== true,
    extensions,
  };
}

// ---------- 卡名与版本 ----------
card.name = '《道渊》v5.3 · 战斗系统 V0.7 发行版';
card.data.name = '《道渊》v5.3 · 战斗系统 V0.7 发行版';
card.data.character_version = 'V0.7';
card.data.character_book = {
  name: '道渊-战斗世界书 V0.7',
  entries: worldbookEntries.map(toCharacterBookEntry),
};
card.data.extensions.world = '道渊-战斗世界书 V0.7';
const combatPackageMetadata = { ...(card.data.extensions.daoyuan_combat_package ?? {}) };
delete combatPackageMetadata.cot_injection;
card.data.extensions.daoyuan_combat_package = {
  ...combatPackageMetadata,
  version: 'V0.7',
  note: '内嵌V0.7世界书、战斗/MVU/宗门脚本及状态栏；玩家只需安装战斗CoT，宗门协议由宗门脚本在每次正式生成前统一注入。',
  checkpoint: 'V0.7：移除玉简/绝色榜/动向；灵宠面板新增心声；精确技能协议“施展「技能」鈾→攻击「目标」”；玩家攻击目标完全一致匹配；严格CombatRound渲染边界；NPC自主展示票据',
};

// ---------- TavernHelper 脚本替换 ----------
const scripts = card.data.extensions.tavern_helper.scripts;

const embeddedZod = scripts.find(s => s.name === 'ZOD');
if (!embeddedZod) throw new Error('源卡缺少 ZOD 脚本');
embeddedZod.content = zodSource;

const embeddedHelper = scripts.find(s => s.id === helper.id);
if (!embeddedHelper) throw new Error(`源卡缺少战斗计算脚本 ${helper.id}`);
helper.name = String(helper.name ?? '').replaceAll('V0.6', 'V0.7');
helper.content = String(helper.content ?? '').replaceAll('V0.6', 'V0.7');
helper.info = String(helper.info ?? '').replaceAll('V0.6', 'V0.7');
Object.assign(embeddedHelper, helper, { enabled: true });

const embeddedSect = scripts.find(s => s.id === sect.id);
if (!embeddedSect) throw new Error(`源卡缺少宗门脚本 ${sect.id}`);
sect.name = String(sect.name ?? '').replaceAll('V0.6.11', 'V0.7');
sect.content = String(sect.content ?? '').replaceAll('V0.6.11', 'V0.7');
Object.assign(embeddedSect, sect, { enabled: true });

// 小手机作为独立 TavernHelper 脚本内嵌；按稳定 ID 重复构建时就地更新。
const embeddedPhone = scripts.find(s => s.id === phone.id);
if (embeddedPhone) Object.assign(embeddedPhone, phone, { enabled: true });
else scripts.push({ ...phone, enabled: true });

// ---------- 正则处理 ----------
const embeddedRegexes = card.data.extensions.regex_scripts;

// 新美化正则沿用了原版 UUID：保留原版并关闭，新版改用独立稳定 ID 且默认开启。
const beautifySpecs = [
  { source: beautifyLoading, id: 'dy-v08-beautify-variable-loading' },
  { source: beautifyComplete, id: 'dy-v08-beautify-variable-complete' },
];
for (const { source, id } of beautifySpecs) {
  const original = embeddedRegexes.find(regex => regex.id === source.id);
  if (!original) throw new Error(`源卡缺少待关闭的原版变量美化正则: ${source.id}`);
  original.disabled = true;
  const replacement = { ...source, id, disabled: false };
  const existingIndex = embeddedRegexes.findIndex(regex => regex.id === id);
  if (existingIndex >= 0) Object.assign(embeddedRegexes[existingIndex], replacement);
  else embeddedRegexes.splice(embeddedRegexes.indexOf(original) + 1, 0, replacement);
}

// 1. 删除历史绝色榜人物注入正则；已清理过的 V0.7 壳允许零命中。
const keptRegexes = embeddedRegexes.filter(r => !String(r.scriptName ?? '').includes('绝色榜人物注入'));
const removedBeautyRegexes = embeddedRegexes.length - keptRegexes.length;
if (removedBeautyRegexes > 0) console.log(`清理绝色榜人物注入正则: ${removedBeautyRegexes} 支`);

// 2. 替换战斗正则：更新卡内已存在的（按 id），新增源文件中有而卡内没有的，删除源文件中已删除的旧战斗正则
const combatIds = new Set(combatRegexes.map(r => r.id));
// 先删卡内残留的旧战斗正则（源文件已删除的 daoyuan-*）
const keptRegexesFinal0 = keptRegexes.filter(r => !String(r.id ?? '').startsWith('daoyuan-') || combatIds.has(r.id));
if (keptRegexesFinal0.length !== keptRegexes.length) {
  console.log(`清理卡内残留战斗正则: ${keptRegexes.length} → ${keptRegexesFinal0.length}`);
}
// 再逐个更新/新增
for (const regex of combatRegexes) {
  const embedded = keptRegexesFinal0.find(item => item.id === regex.id);
  if (embedded) Object.assign(embedded, regex);
  else keptRegexesFinal0.push(JSON.parse(JSON.stringify(regex))); // 新增（克隆，避免引用）
}
const keptRegexesFinal = keptRegexesFinal0;

// 3. 替换状态栏正则：保留原 id 与 scriptName，仅更新内容
const embeddedStatusbar = keptRegexesFinal.find(item => String(item.scriptName ?? '').startsWith('道渊状态栏'));
if (!embeddedStatusbar) throw new Error('源卡缺少状态栏正则');
const statusbarId = embeddedStatusbar.id;
const statusbarName = embeddedStatusbar.scriptName;
Object.assign(embeddedStatusbar, statusbar, { disabled: false, id: statusbarId, scriptName: statusbarName });

// 4. 清理开局界面中的 玉简/绝色榜/动向 初始化（仅 enabled 的“开局创造人物2”）
function cleanupOpening(source) {
  let out = source;
  const pairs = [
    // defaults 内联格式（世界对象，2 次）
    ['危机程度: \'无\', 动向: {}', '危机程度: \'无\''],
    // defaults 对象中的 绝色榜/玉简 两行（2 次）
    ['                        \'stat_data.绝色榜\': {},\n                        \'stat_data.玉简\': {}\n', ''],
    // _.set 世界对象中的动向行（1 次，换行格式）
    ['危机程度: \'无\',\n                                动向: {}\n', '危机程度: \'无\'\n'],
    // _.set 初始化中的 绝色榜/玉简 两行（1 次）
    ['                            _.set(data, \'stat_data.绝色榜\', {});\n                            _.set(data, \'stat_data.玉简\', {});\n', ''],
  ];
  for (const [from, to] of pairs) {
    out = out.split(from).join(to);
  }
  return out;
}
for (const r of keptRegexesFinal) {
  if (String(r.scriptName ?? '').includes('开局创造人物2')) {
    r.replaceString = cleanupOpening(r.replaceString);
  }
}

card.data.extensions.regex_scripts = keptRegexesFinal;

// ---------- 输出 JSON ----------
fs.writeFileSync(outJsonPath, `${JSON.stringify(card, null, 2)}\n`);
console.log('写入卡 JSON:', path.basename(outJsonPath));

// ---------- PNG 编码（tEXt chunk） ----------
const crcTable = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value >>> 0;
});
function crc32(buffer) {
  let value = 0xffffffff;
  for (const byte of buffer) value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}
function makeChunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  const checksum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

const png = fs.readFileSync(cardPngPath);
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
if (!png.subarray(0, 8).equals(pngSignature)) throw new Error('PNG 壳签名无效');
let offset = 8;
const chunks = [];
let iend = null;
while (offset < png.length) {
  const size = png.readUInt32BE(offset);
  const type = png.subarray(offset + 4, offset + 8).toString('ascii');
  const end = offset + 12 + size;
  if (end > png.length) throw new Error(`PNG chunk 越界: ${type}`);
  const data = png.subarray(offset + 8, offset + 8 + size);
  const keywordEnd = type === 'tEXt' ? data.indexOf(0) : -1;
  const keyword = keywordEnd >= 0 ? data.subarray(0, keywordEnd).toString('utf8') : '';
  const isPayload = (type === 'tEXt' && (keyword === 'chara' || keyword === 'ccv3')) || type === 'chara' || type === 'ccv3';
  if (type === 'IEND') iend = png.subarray(offset, end);
  else if (!isPayload) chunks.push(png.subarray(offset, end));
  offset = end;
}
if (!iend) throw new Error('PNG 壳缺少 IEND');
const payload = Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
const outPng = Buffer.concat([
  pngSignature,
  ...chunks,
  makeChunk('tEXt', Buffer.from(`chara\0${payload}`, 'utf8')),
  makeChunk('tEXt', Buffer.from(`ccv3\0${payload}`, 'utf8')),
  iend,
]);
fs.writeFileSync(outPngPath, outPng);
console.log('写入卡 PNG:', path.basename(outPngPath));

console.log(`世界书条目: ${worldbookEntries.length}; 启用: ${worldbookEntries.filter(e => e.disable !== true).length}`);
console.log(`正则数量: ${keptRegexesFinal.length}（原 ${embeddedRegexes.length}，清理绝色榜 ${removedBeautyRegexes} 支及废弃战斗正则）`);
console.log('V0.7 打包完成');
