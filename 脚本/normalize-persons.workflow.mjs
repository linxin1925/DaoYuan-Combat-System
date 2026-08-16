export const meta = {
  name: 'normalize-person-entries',
  description: '规范化163个人物条目：每个agent处理1条，按模板v2.1重写，schema结构化输出',
  phases: [
    { title: 'Normalize', detail: '每个agent规范化1个人物条目，并行16个' },
  ],
}

// 163个人物条目uid（已精确过滤，不含势力/地点/物品等非人物）
const PERSON_UIDS = [2,3,6,11,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,68,69,70,71,72,80,81,82,83,84,85,86,88,94,95,97,113,116,117,118,119,120,135,139,140,141,149,150,151,152,153,154,166,167,168,169,170,171,173,174,187,190,191,192,193,194,195,196,197,198,199,200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219,220,221,222,224,232,233,235,236,237,241,251,252,253,254,255,256,257,259,260,261,262,263,264,265,266,267,268,269,271,272,276,277,278,279,280,281,282,283,284,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,303,304,305,306]

// 全是人物uid（已过滤），agent无需再判断is_person，但保留字段以防个别误判

const PERSON_SCHEMA = {
  type: 'object',
  properties: {
    uid: { type: 'number', description: '条目uid' },
    new_comment: { type: 'string', description: '去前缀的人物名（如原"详细人物:青衣"->"青衣"）' },
    is_person: { type: 'boolean', description: '该uid是否是人物条目（非人物条目填false并跳过）' },
    content: { type: 'string', description: '规范化后的完整YAML content（从"名称:"开始）' },
    uncertain: { type: 'array', items: { type: 'string' }, description: '待确认的归类列表，每项"名称->推断"，无可空数组' },
  },
  required: ['uid', 'new_comment', 'is_person', 'content', 'uncertain'],
}

const PROMPT_TEMPLATE = (uid) => `规范化道渊战斗系统世界书的人物条目 uid:${uid}。

## 步骤

1. 用python读取该uid条目：
\`\`\`python
import json
with open('/Users/zekrom/Documents/道渊项目/src/道渊战斗系统/世界书/道友先上我断后.json','r',encoding='utf-8') as f:
    d=json.load(f)
e=d['entries']['${uid}']
print('comment:', e['comment'])
print('content:', e['content'])
\`\`\`

2. 判断 comment 是否是人物条目：comment 以 "详细人物"/"人物详情"/"人物详细"/"详情人物"/"妖族人物"/"仙界人物" 开头才是人物。非人物(势力/地点/物品/秘术等) -> is_person=false，content填空，跳过。

3. 若是人物，读规范文件：
   - /Users/zekrom/Documents/道渊项目/src/道渊战斗系统/人物条目模板.md （模板v2.1）
   - /Users/zekrom/Documents/道渊项目/src/道渊战斗系统/本源归类参考表.md （战力来源归类，严格按此表）

4. 按模板v2.1规范化，产出完整YAML content。关键要求：
   - 名称=去前缀的人物名（comment里冒号/：后的部分，去掉"长老/宫主/夫人"等称谓后缀取本名；若原comment就是本名直接用）
   - 境界必带DC，按总表查：凡人0|炼气1~10|筑基初25中28后31圆34|金丹初49中52后55圆58|元婴初73中76后79圆82|化神初97中100后103圆106|炼虚初121中124后127圆130|合体初145中148后151圆154|大乘初169中172后175圆178|渡劫182|真仙初217中220后223圆226|金仙初241中244后247圆250|玄仙初265中268后271圆274|仙帝初289中292后295圆298|超脱999。原版用"修为/实力等级"字段的统一改"境界: XX（DC:N）"
   - 战力来源结构化：提取功法/体质/道体/血脉/神通/本命法宝/天赋，按参考表归类本源/品阶/主维/辅维/熟练度/特效
   - 熟练度：体质/道体/血脉/天赋填100；神通已掌握填100；功法按设定(默认50，大成80)；本命法宝用祭炼度(默认60)
   - 能力字段只放非战斗能力(炼丹/炼器/医术/阵法等)，战斗类神通放战力来源
   - 删除 关系/好感/道心数值（归MVU）
   - 剧情描写(外貌/性格/事迹等)保留原版细节不简化，只结构化归类
   - YAML格式，不用##标题/不用\`\`\`围栏
   - 必填：名称/身份/境界(带DC)/种族/外貌/性格/事迹/战力来源(至少一类)/战力定位
   - 可选：年龄/灵根/本相/核心性格/行事作风/理念/偏好/能力

5. 战力来源字段结构：
   功法: 名称/本源/品阶/效果类型(强攻杀伐|防御守护|身法遁术|神魂秘术|辅助领域)/主维(攻伐|御守|遁速|神魂|灵压)/辅维(数组)/熟练度/特效
   体质/道体/血脉/天赋: 名称/本源/品阶/主维/辅维/熟练度/特效
   神通: 名称/本源/品阶/主维/辅维/熟练度/特效/消耗(燃精血|耗灵力|无)
   本命法宝: 名称/等级(法器|法宝|古宝|通天灵宝|先天灵宝|仙器胚|仙器)/本源/品阶/类型(攻伐|防御|遁行|神魂|威压)/主维/辅维/祭炼度/特效

6. 不确定的归类（参考表未覆盖的功法/体质/血脉）按名称关键词推断，填入uncertain数组。

## 产出

按schema返回：uid、new_comment(去前缀人物名)、is_person、content(完整YAML)、uncertain(待确认列表)。

content必须是纯YAML文本（从"名称:"开始到"战力定位: ..."结束），不含markdown围栏。`

phase('Normalize')

// 每个uid一个agent，pipeline自动并行(cap=16)
const results = await pipeline(
  PERSON_UIDS,
  (uid) => agent(PROMPT_TEMPLATE(uid), {
    label: `normalize:${uid}`,
    phase: 'Normalize',
    schema: PERSON_SCHEMA,
  })
)

// 过滤掉null和is_person=false的
const normalized = results
  .filter(Boolean)
  .filter(r => r.is_person !== false)

log(`规范化完成: ${normalized.length}/${PERSON_UIDS.length} 条为人物并已处理`)

return {
  total_processed: normalized.length,
  entries: normalized,
  uncertain_items: normalized.flatMap(r => r.uncertain.map(u => ({ uid: r.uid, item: u }))),
}
