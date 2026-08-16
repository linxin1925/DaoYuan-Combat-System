import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const release = path.join(root, 'V0.7');
const jsonPath = path.join(release, '道渊-v5.3-战斗系统-V0.7-发行版.json');
const pngPath = path.join(release, '道渊-v5.3-战斗系统-V0.7-发行版.png');
const helperPath = path.join(release, '道渊-战斗计算脚本.json');
const statusbarPath = path.join(release, '道渊-战斗状态栏.json');
const worldbookPath = path.join(release, '道渊-战斗世界书 V0.7.json');
const componentDir = path.join(release, '组件');
const phonePath = path.join(componentDir, '道渊小手机V0.8测试.json');
const beautifyLoadingPath = path.join(componentDir, '美化变量更新中.json');
const beautifyCompletePath = path.join(componentDir, '美化完整变量更新.json');

const card = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
if (card.data?.extensions?.daoyuan_combat_package?.cot_injection !== undefined) {
  throw new Error('发行卡不应内嵌战斗CoT；请删除 daoyuan_combat_package.cot_injection');
}
const helper = JSON.parse(fs.readFileSync(helperPath, 'utf8'));
const statusbar = JSON.parse(fs.readFileSync(statusbarPath, 'utf8'));
const worldbook = JSON.parse(fs.readFileSync(worldbookPath, 'utf8'));
const phone = JSON.parse(fs.readFileSync(phonePath, 'utf8'));
const beautifyLoading = JSON.parse(fs.readFileSync(beautifyLoadingPath, 'utf8'));
const beautifyComplete = JSON.parse(fs.readFileSync(beautifyCompletePath, 'utf8'));

function extractPayloads(png) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!png.subarray(0, 8).equals(signature)) throw new Error('PNG 签名无效');
  const payloads = {};
  let offset = 8;
  while (offset < png.length) {
    const size = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString('ascii');
    const end = offset + 12 + size;
    if (end > png.length) throw new Error(`PNG chunk 越界: ${type}`);
    const data = png.subarray(offset + 8, offset + 8 + size);
    if (type === 'tEXt') {
      const separator = data.indexOf(0);
      const keyword = separator >= 0 ? data.subarray(0, separator).toString('utf8') : '';
      if (keyword === 'chara' || keyword === 'ccv3') {
        payloads[keyword] = JSON.parse(Buffer.from(data.subarray(separator + 1).toString('utf8'), 'base64').toString('utf8'));
      }
    }
    offset = end;
  }
  return payloads;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(card.spec === 'chara_card_v3' && card.spec_version === '3.0', '发行 JSON 不是 Character Card V3');
assert(card.data?.character_version === 'V0.7', '角色卡版本不是 V0.7');

const payloads = extractPayloads(fs.readFileSync(pngPath));
const serializedCard = JSON.stringify(card);
assert(payloads.chara && JSON.stringify(payloads.chara) === serializedCard, 'PNG chara 载荷与 JSON 不一致');
assert(payloads.ccv3 && JSON.stringify(payloads.ccv3) === serializedCard, 'PNG ccv3 载荷与 JSON 不一致');

const scripts = card.data?.extensions?.tavern_helper?.scripts ?? [];
const embeddedHelper = scripts.find(script => script.id === helper.id);
assert(embeddedHelper?.enabled && embeddedHelper.content === helper.content, '战斗脚本未按维护组件内嵌启用');
const embeddedPhone = scripts.find(script => script.id === phone.id);
assert(embeddedPhone?.enabled && JSON.stringify(embeddedPhone) === JSON.stringify({ ...phone, enabled: true }), '小手机脚本未完整内嵌并默认启用');
assert(new Set(scripts.map(script => script.id)).size === scripts.length, 'TavernHelper 脚本存在重复 ID');

const sourceEntries = Object.values(worldbook.entries ?? {}).sort((a, b) => a.uid - b.uid);
const embeddedEntries = card.data?.character_book?.entries ?? [];
assert(sourceEntries.length === 330 && embeddedEntries.length === 330, '世界书条目数不是 330');
assert(sourceEntries.every((entry, index) => embeddedEntries[index]?.id === entry.uid && embeddedEntries[index]?.content === (entry.content ?? '')), '内嵌世界书与 V0.7 世界书不一致');

const embeddedStatusbar = (card.data?.extensions?.regex_scripts ?? []).find(regex => String(regex.scriptName ?? '').startsWith('道渊状态栏'));
assert(embeddedStatusbar && !embeddedStatusbar.disabled && embeddedStatusbar.replaceString === statusbar.replaceString, '状态栏未按维护组件内嵌启用');

const regexes = card.data?.extensions?.regex_scripts ?? [];
assert(new Set(regexes.map(regex => regex.id)).size === regexes.length, '卡内正则存在重复 ID');
for (const { source, id } of [
  { source: beautifyLoading, id: 'dy-v08-beautify-variable-loading' },
  { source: beautifyComplete, id: 'dy-v08-beautify-variable-complete' },
]) {
  const original = regexes.find(regex => regex.id === source.id);
  const replacement = regexes.find(regex => regex.id === id);
  assert(original?.disabled === true, `原版变量美化正则未关闭: ${source.id}`);
  assert(replacement && JSON.stringify(replacement) === JSON.stringify({ ...source, id, disabled: false }), `新变量美化正则未完整内嵌并启用: ${id}`);
}

for (const marker of [
  "普通: [[9,2.5",
  "困难: [[9,2",
  "if (gap >= 15) return _result(3",
  "if (gap >= 15) return _result(6",
]) {
  assert(embeddedHelper.content.includes(marker), `三难度倍率缺少标记: ${marker}`);
}

for (const file of [jsonPath, pngPath]) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  console.log(`${hash}  ${path.relative(root, file)}`);
}
console.log(`V07_PACKAGE_OK entries=${embeddedEntries.length} regexes=${card.data.extensions.regex_scripts.length} scripts=${scripts.length}`);
