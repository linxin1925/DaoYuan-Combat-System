// ============================================================
// 道渊宗门/势力系统 · 非 UI 核心框架 V0.6.11
// ============================================================
// 职责:
//   1. 统一建筑目录、价格、权限与前置条件
//   2. 对显式 message_id 执行原子式注资、产业结算与建设写入
//   3. 解析 SectRelationEvent 并确定性结算；天下声望交由额外变量模型
//   4. 暴露 __DAOYUAN_SECT__，供后续宗门地图 UI 调用
//
// 注意:
//   - 本脚本不自动猜测当前楼层；UI 必须传入经过校验的 messageId。
//   - 天下声望由额外变量模型维护；动态关系仍由脚本确定性结算。
// ============================================================

(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.__DAOYUAN_SECT__ = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  const VERSION = '0.6.11';
  const MVU_VARIABLE_UPDATE_ENDED_EVENT = 'mag_variable_update_ended';
  const MAX_LEVEL = 5;
  const VALID_BUILDING_STATES = new Set(['正常', '受损', '封闭', '被毁']);

  const BUILDINGS = Object.freeze({
    山门: { area: '外围防线', baseCost: 1000, prerequisites: [], permissions: ['防务', '阵道'], description: '宗门入口、巡守、预警阵纹、外围护罩与护宗阵法的统一防线。', levelFacts: ['具备基础门禁、值守与预警阵纹', '形成常驻巡守和外围护罩', '可核验来客、封锁外围并抵挡低阶侵袭', '护宗阵法覆盖主要驻地，可应对大型攻势', '山域门禁、巡守与护宗大阵形成完整防御体系'] },
    宗门主殿: { area: '核心区域', baseCost: 5000, prerequisites: [], permissions: ['最高'], description: '宗门议事、典礼、任命与统筹核心。', levelFacts: ['可处理日常宗务', '可主持正式议事与任命', '可统筹多堂口和中型典礼', '可召开全宗议会与大型典礼', '可主持影响宗门根基的最高决策'] },
    弟子驻地: { area: '内外门区域', baseCost: 5000, prerequisites: [['宗门主殿', 1]], permissions: ['外门', '内门'], description: '外门居所、内门洞府与聚灵静室的统一体系；自建宗门在驻地正常运转时，按世界时间每月自动招收外门弟子。', levelFacts: ['具备基础弟子居所', '外门生活与修炼区域完善', '内门洞府和聚灵静室开放', '真传修行区与大型洞府群完备', '可承载顶尖宗门规模的分层驻地'] },
    任务堂: { area: '外门区域', baseCost: 3000, prerequisites: [['宗门主殿', 1]], permissions: ['外门'], description: '发布、领取、核验和结算组织任务。', levelFacts: ['可发布黄阶日常任务', '开放玄阶任务与跨地委托', '开放地阶任务与跨城行动', '可组织天阶任务和跨域行动', '可统筹影响玄天界的大型组织行动'] },
    传承体系: { area: '核心区域', baseCost: 10000, prerequisites: [['宗门主殿', 1]], permissions: ['传功', '藏经', '外门', '内门', '防务'], description: '传功、藏经、讲法、训练比试、战阵操演与宗门大比的统一体系。', levelFacts: ['开放基础功法、普通传功与基础训练', '开放内门传承、专门授课与小队合练', '开放高阶藏经、内门试炼与战阵操演', '拥有天阶传承、长老讲法和大型宗门大比', '可接触核心真传、祖师遗刻，并主持全宗最高规格演武'] },
    百艺诸堂: { area: '内门区域', baseCost: 10000, prerequisites: [['宗门主殿', 1]], permissions: ['丹道', '器道', '阵道', '符道'], monthlyIncome: 600, description: '丹、器、阵、符等技艺堂口的统一体系。', levelFacts: ['可完成基础炼制与修补', '可稳定处理玄阶委托', '可炼制地阶丹器符阵', '可承接天阶以下高阶委托', '具备镇宗级炼制与大型阵法能力'] },
    宗门产业: { area: '产业区域', baseCost: 8000, prerequisites: [['山门', 1]], permissions: ['灵植', '矿务', '灵兽'], monthlyIncome: 1000, description: '灵田、矿脉、药园和灵兽资源的生产体系。', levelFacts: ['形成基础资源产出', '拥有稳定灵田与采集地', '形成多类产业和专职管事', '拥有大型矿脉、药园或灵兽基地', '形成跨域资源网络与顶级产业'] },
    特色建筑: { area: '特色建筑', baseCost: 30000, prerequisites: [['宗门主殿', 2]], permissions: ['最高'], description: '由当前宗门世界书设定决定的唯一设施。', levelFacts: ['特色功能初步启用', '特色设施稳定运转', '开放核心区域与专属内容', '可承载高阶传承或大型事件', '完整发挥世界书规定的宗门独有能力'] },
  });

  // 固定宗门的建设等级是世界书规模与既有驻地的只读派生基线，不写入 MVU。
  // 玩家自建宗门仍从 0 级开始；固定宗门只有升级、受损等偏离基线的状态才落变量。
  const FIXED_SECT_SCALE = Object.freeze({
    广寒宫: '顶尖',
    太阳神宫: '顶尖',
    蜀山剑门: '顶尖',
    血神宫: '顶尖',
    万魂殿: '顶尖',
    合欢宗: '顶尖',
    尸魔宗: '顶尖',
    昆仑道门: '顶尖',
    万法宗: '顶尖',
    星道宗: '顶尖',
    大雷音寺: '顶尖',
    桃花宗: '顶尖',
    湮丹宗: '大型',
    灵墟宗: '大型',
    青玉宗: '大型',
    符韵门: '大型',
    阵天宗: '大型',
  });

  // 固定组织加入时的一次性变量基线。世界书仍是设定权威；这里仅负责把
  // “尚未初始化/旧存档缺失”的声望与具名核心席位确定性落入当前楼层。
  // marker 写入后，正式剧情造成的人事与声望变化不再被基线覆盖。
  const FIXED_ORGANIZATION_BASELINES = Object.freeze({
    广寒宫: Object.freeze({ fame: 80, leader: Object.freeze({ name: '瑶汐', role: '宗主' }), members: Object.freeze([{ name: '林雪', role: '圣女' }, { name: '苏沐雪', role: '执法长老' }]) }),
    太阳神宫: Object.freeze({ fame: 80, leader: Object.freeze({ name: '炎帝', role: '宗主' }), members: Object.freeze([{ name: '曦和', role: '神女' }, { name: '烈阳', role: '长老' }]) }),
    蜀山剑门: Object.freeze({ fame: 80, leader: Object.freeze({ name: '白薇', role: '宗主' }), members: Object.freeze([{ name: '苏清雪', role: '圣女' }, { name: '叶冰', role: '传功长老' }, { name: '姜梦', role: '无我峰峰主' }]) }),
    血神宫: Object.freeze({ fame: 80, leader: Object.freeze({ name: '绯月', role: '宫主' }), members: Object.freeze([{ name: '秦心', role: '圣女' }, { name: '构军', role: '长老' }]) }),
    万魂殿: Object.freeze({ fame: 80, leader: Object.freeze({ name: '秦浅月', role: '魂主' }), members: Object.freeze([{ name: '幽梦', role: '圣魂女' }, { name: '噬魂', role: '长老' }]) }),
    合欢宗: Object.freeze({ fame: 80, leader: Object.freeze({ name: '天妤', role: '宗主' }), members: Object.freeze([{ name: '红绡', role: '圣女' }, { name: '林欣', role: '长老' }, { name: '璃宫花火', role: '长老' }]) }),
    尸魔宗: Object.freeze({ fame: 80, leader: Object.freeze({ name: '幽悦', role: '宗主' }), members: Object.freeze([{ name: '凌月', role: '圣女' }, { name: '阴罗', role: '大长老' }, { name: '晚絮', role: '执法长老' }]) }),
    昆仑道门: Object.freeze({ fame: 80, leader: Object.freeze({ name: '玄虚', role: '掌教' }), members: Object.freeze([{ name: '陆雪琪', role: '圣女' }, { name: '云舒窈', role: '外交长老' }]) }),
    万法宗: Object.freeze({ fame: 80, leader: Object.freeze({ name: '许千寻', role: '宗主' }), members: Object.freeze([{ name: '玄清', role: '传法大长老' }, { name: '嫣雨烟', role: '圣女' }]) }),
    星道宗: Object.freeze({ fame: 80, leader: Object.freeze({ name: '星宿', role: '宗主' }), members: Object.freeze([{ name: '凤灵儿', role: '圣女' }]) }),
    大雷音寺: Object.freeze({ fame: 80, leader: Object.freeze({ name: '慧空', role: '方丈' }), members: Object.freeze([{ name: '般若', role: '佛女' }, { name: '广慧', role: '戒律首座' }]) }),
    湮丹宗: Object.freeze({ fame: 55, leader: Object.freeze({ name: '林寒绾', role: '宗主' }), members: Object.freeze([{ name: '朱离', role: '圣女' }, { name: '晏青', role: '宗主亲传' }]) }),
    灵墟宗: Object.freeze({ fame: 55, leader: Object.freeze({ name: '阳宇', role: '宗主' }), members: Object.freeze([]) }),
    青玉宗: Object.freeze({ fame: 55, leader: Object.freeze({ name: '玄璃', role: '宗主' }), members: Object.freeze([]) }),
    符韵门: Object.freeze({ fame: 55, leader: Object.freeze({ name: '元容', role: '宗主' }), members: Object.freeze([{ name: '黑姬结灯', role: '圣女' }]) }),
    阵天宗: Object.freeze({ fame: 55, leader: Object.freeze({ name: '乔梦玉', role: '宗主' }), members: Object.freeze([{ name: '白祈昼', role: '长老' }]) }),
    桃花宗: Object.freeze({ fame: 80, leader: Object.freeze({ name: '桃幽', role: '宗主' }), members: Object.freeze([{ name: '颜小落', role: '长老' }, { name: '桃夭诺', role: '圣女' }]) }),
    大周仙朝: Object.freeze({ fame: 80, leader: Object.freeze({ name: '姬昊天', role: '大帝' }), members: Object.freeze([{ name: '阴丽华', role: '太后' }, { name: '冰凤', role: '帝后' }, { name: '姬紫月', role: '永宁公主' }, { name: '李牧', role: '神策军大统领' }, { name: '侯景', role: '太尉' }]) }),
    万宝楼: Object.freeze({ fame: 80, leader: Object.freeze({ name: '万金柝', role: '总楼主' }), members: Object.freeze([{ name: '万璇玑', role: '大小姐' }]) }),
    黑金阁: Object.freeze({ fame: 80, leader: Object.freeze({ name: '金玉满', role: '黑金之主' }), members: Object.freeze([{ name: '百铃', role: '血面刺客' }]) }),
    九尾天狐族: Object.freeze({ fame: 80, leader: Object.freeze({ name: '苏千媚', role: '族长' }), members: Object.freeze([{ name: '苏琉璃', role: '公主' }]) }),
    神猿族: Object.freeze({ fame: 80, leader: Object.freeze({ name: '袁战天', role: '族长' }), members: Object.freeze([{ name: '袁琪', role: '少主' }]) }),
    蛟龙一族: Object.freeze({ fame: 80, leader: Object.freeze({ name: '敖凌霜', role: '族长' }), members: Object.freeze([]) }),
    柳蛇族: Object.freeze({ fame: 55, leader: Object.freeze({ name: '青衣', role: '绛鳞王' }), members: Object.freeze([{ name: '青练', role: '王女' }]) }),
    五色孔雀族: Object.freeze({ fame: 25, leader: Object.freeze({ name: '孔灵月', role: '族长' }), members: Object.freeze([]) }),
  });
  const ORGANIZATION_BASELINE_MARKER_PREFIX = 'organization:baseline:v1:';

  const FIXED_SECT_SPECIAL_BUILDINGS = Object.freeze({
    广寒宫: '广寒玉宫',
    太阳神宫: '生死斗台',
    蜀山剑门: '九层锁妖塔',
    血神宫: '十二通天血柱',
    万魂殿: '万鬼窟',
    合欢宗: '极乐宫',
    尸魔宗: '白骨大殿',
    昆仑道门: '问道天梯',
    万法宗: '万法天仪',
    星道宗: '摘星悬岛',
    大雷音寺: '雷峰塔',
    湮丹宗: '百座炼丹高塔',
    灵墟宗: '巨型斗兽场',
    青玉宗: '青音湖心岛',
    符韵门: '云符山',
    阵天宗: '迷雾石林',
    桃花宗: '结缘神木',
  });

  const FIXED_ORGANIZATION_TYPES = Object.freeze({
    ...Object.fromEntries(Object.keys(FIXED_SECT_SCALE).map(name => [name, '宗门'])),
    大周仙朝: '仙朝',
    万宝楼: '商会',
    黑金阁: '地下组织',
    九尾天狐族: '妖族势力',
    神猿族: '妖族势力',
    蛟龙一族: '妖族势力',
    柳蛇族: '妖族势力',
    五色孔雀族: '妖族势力',
  });

  const FIXED_SECT_BASELINE_PROFILES = Object.freeze({
    顶尖: Object.freeze({
      山门: 4,
      宗门主殿: 5,
      弟子驻地: 4,
      任务堂: 4,
      传承体系: 4,
      百艺诸堂: 3,
      宗门产业: 3,
      特色建筑: 5,
    }),
    大型: Object.freeze({
      山门: 3,
      宗门主殿: 4,
      弟子驻地: 3,
      任务堂: 3,
      传承体系: 3,
      百艺诸堂: 2,
      宗门产业: 2,
      特色建筑: 4,
    }),
  });

  const ORGANIZATION_BUILDINGS = Object.freeze({
    大周仙朝: Object.freeze({
      星辰铁城墙: { area: '城防体系', baseCost: 30000, prerequisites: [], permissions: ['军务'], baselineLevel: 1 },
      禁空阵纹: { area: '城防体系', baseCost: 24000, prerequisites: [], permissions: ['军务', '镇魔'], baselineLevel: 1 },
      钦天监观星塔: { area: '钦天监', baseCost: 36000, prerequisites: [], permissions: ['钦天'], baselineLevel: 1 },
      镇魔司地牢: { area: '镇魔司', baseCost: 28000, prerequisites: [], permissions: ['镇魔'], baselineLevel: 1 },
      东境要塞: { area: '边防体系', baseCost: 42000, prerequisites: [], permissions: ['军务'], baselineLevel: 1 },
    }),
    万宝楼: Object.freeze({
      九层万宝总楼: { area: '总楼', baseCost: 36000, prerequisites: [], permissions: ['最高', '内务'], baselineLevel: 1, monthlyIncome: 2000 },
      天阶分楼: { area: '分楼网络', baseCost: 28000, prerequisites: [], permissions: ['天阶楼务'], baselineLevel: 1, monthlyIncome: 1200 },
      地阶分楼: { area: '分楼网络', baseCost: 16000, prerequisites: [], permissions: ['地阶楼务'], baselineLevel: 1, monthlyIncome: 700 },
      人阶分楼: { area: '分楼网络', baseCost: 8000, prerequisites: [], permissions: ['人阶楼务'], baselineLevel: 1, monthlyIncome: 300 },
      地阶分楼暗室: { area: '隐秘交易', baseCost: 18000, prerequisites: [['地阶分楼', 1]], permissions: ['地阶楼务'], baselineLevel: 1, monthlyIncome: 900 },
      护楼大阵: { area: '总楼防务', baseCost: 40000, prerequisites: [], permissions: ['供奉', '最高'], baselineLevel: 1 },
    }),
    黑金阁: Object.freeze({
      金面交易据点: { area: '金面网络', baseCost: 12000, prerequisites: [], permissions: ['金面'], baselineLevel: 1, monthlyIncome: 650 },
      血面暗杀据点: { area: '血面网络', baseCost: 16000, prerequisites: [], permissions: ['血面'], baselineLevel: 1, monthlyIncome: 750 },
      影面情报暗桩: { area: '影面网络', baseCost: 14000, prerequisites: [], permissions: ['影面'], baselineLevel: 1, monthlyIncome: 600 },
      鬼面走私中转点: { area: '鬼面网络', baseCost: 18000, prerequisites: [], permissions: ['鬼面'], baselineLevel: 1, monthlyIncome: 800 },
      盗面遗府前哨: { area: '盗面网络', baseCost: 20000, prerequisites: [], permissions: ['盗面'], baselineLevel: 1, monthlyIncome: 850 },
    }),
    九尾天狐族: Object.freeze({
      桃花瘴: { area: '族域防护', baseCost: 18000, prerequisites: [], permissions: ['禁制', '战务'], baselineLevel: 1 },
      连环幻阵: { area: '族域防护', baseCost: 26000, prerequisites: [], permissions: ['禁制'], baselineLevel: 1 },
      青丘白玉宫阙: { area: '王庭', baseCost: 30000, prerequisites: [], permissions: ['最高', '内务'], baselineLevel: 1 },
      地脉灵泉湖: { area: '族群资源', baseCost: 16000, prerequisites: [], permissions: ['资源'], baselineLevel: 1, monthlyIncome: 500 },
      幻音竹林: { area: '族群资源', baseCost: 14000, prerequisites: [], permissions: ['资源'], baselineLevel: 1, monthlyIncome: 450 },
    }),
    神猿族: Object.freeze({
      最高斗法台: { area: '族群核心', baseCost: 24000, prerequisites: [], permissions: ['战务'], baselineLevel: 1 },
      巨石洞府群: { area: '族众居所', baseCost: 14000, prerequisites: [], permissions: ['内务'], baselineLevel: 1 },
      十座生死擂台: { area: '军权裁定', baseCost: 22000, prerequisites: [], permissions: ['战务'], baselineLevel: 1 },
      庚金赤铜矿脉: { area: '族群资源', baseCost: 0, prerequisites: [], permissions: ['资源'], baselineLevel: 1, buildable: false, monthlyIncome: 800 },
    }),
    蛟龙一族: Object.freeze({
      海沟绞杀阵法: { area: '黑渊防线', baseCost: 26000, prerequisites: [], permissions: ['禁制', '战务'], baselineLevel: 1 },
      深海漩涡防线: { area: '黑渊防线', baseCost: 20000, prerequisites: [], permissions: ['战务'], baselineLevel: 1 },
      水晶龙宫: { area: '王庭', baseCost: 36000, prerequisites: [], permissions: ['最高', '内务'], baselineLevel: 1 },
      玄冥重水产地: { area: '族群资源', baseCost: 0, prerequisites: [], permissions: ['资源'], baselineLevel: 1, buildable: false, monthlyIncome: 900 },
    }),
    柳蛇族: Object.freeze({
      碧玉温泉群: { area: '族群资源', baseCost: 0, prerequisites: [], permissions: ['资源'], baselineLevel: 1, buildable: false, monthlyIncome: 350 },
      半敞开式水阁: { area: '核心居所', baseCost: 16000, prerequisites: [], permissions: ['内务'], baselineLevel: 1 },
      求偶石台: { area: '族群习俗', baseCost: 10000, prerequisites: [], permissions: ['内务'], baselineLevel: 1 },
      毒木与化形草采集地: { area: '族群资源', baseCost: 0, prerequisites: [], permissions: ['资源'], baselineLevel: 1, buildable: false, monthlyIncome: 450 },
    }),
    五色孔雀族: Object.freeze({
      五色谷: { area: '族群领地', baseCost: 0, prerequisites: [], permissions: [], baselineLevel: 1, buildable: false },
    }),
  });

  // 宗门.职位是受控枚举。变量模型必须原样写入下列标准名；
  // 脚本只做精确匹配，避免近义词、简称或临时修饰词误授建设权限。
  // @generated from 宗门系统/organization-roles.json; do not edit this block by hand.
  function freezeRoleCatalogs(raw) {
    for (const roles of Object.values(raw)) {
      for (const capabilities of Object.values(roles)) Object.freeze(capabilities);
      Object.freeze(roles);
    }
    return Object.freeze(raw);
  }

  const ROLE_CATALOGS = freezeRoleCatalogs(
  {
    "宗门": {
      "无": [],
      "宗主": [
        "*"
      ],
      "副宗主": [
        "*"
      ],
      "代宗主": [
        "*"
      ],
      "太上长老": [],
      "峰主": [
        "内门"
      ],
      "长老": [],
      "外门长老": [
        "外门"
      ],
      "内门长老": [
        "内门"
      ],
      "执法长老": [
        "防务"
      ],
      "传功长老": [
        "传功"
      ],
      "藏经长老": [
        "藏经"
      ],
      "丹堂堂主": [
        "丹道"
      ],
      "器堂堂主": [
        "器道"
      ],
      "阵堂堂主": [
        "阵道"
      ],
      "符堂堂主": [
        "符道"
      ],
      "灵植执事": [
        "灵植"
      ],
      "矿务执事": [
        "矿务"
      ],
      "灵兽执事": [
        "灵兽"
      ],
      "执事": [],
      "圣子": [],
      "圣女": [],
      "亲传弟子": [],
      "真传弟子": [],
      "核心弟子": [],
      "内门弟子": [],
      "外门弟子": [],
      "杂役弟子": [],
      "供奉": []
    },
    "仙朝": {
      "无": [],
      "大帝": [
        "*"
      ],
      "摄政王": [
        "*"
      ],
      "三公": [
        "行政"
      ],
      "九卿": [
        "行政"
      ],
      "镇魔司司主": [
        "镇魔"
      ],
      "镇魔司巡察使": [
        "镇魔"
      ],
      "钦天监监正": [
        "钦天"
      ],
      "钦天监司天官": [
        "钦天"
      ],
      "神策军大将军": [
        "军务"
      ],
      "神策军统领": [
        "军务"
      ],
      "神策军甲士": [],
      "州牧": [
        "行政"
      ],
      "郡守": [
        "行政"
      ],
      "登记修士": []
    },
    "商会": {
      "无": [],
      "总楼主": [
        "*"
      ],
      "内务堂堂主": [
        "内务"
      ],
      "外联堂堂主": [],
      "鉴宝堂堂主": [],
      "供奉堂堂主": [
        "供奉"
      ],
      "天阶楼主": [
        "天阶楼务"
      ],
      "地阶楼主": [
        "地阶楼务"
      ],
      "人阶楼主": [
        "人阶楼务"
      ],
      "供奉": [
        "供奉"
      ],
      "执事": []
    },
    "地下组织": {
      "无": [],
      "黑金之主": [
        "*"
      ],
      "黑金第一席": [
        "*"
      ],
      "黑金第二席": [
        "*"
      ],
      "黑金第三席": [
        "*"
      ],
      "黑金第四席": [
        "*"
      ],
      "黑金第五席": [
        "*"
      ],
      "黑金第六席": [
        "*"
      ],
      "黑金第七席": [
        "*"
      ],
      "黑金第八席": [
        "*"
      ],
      "黑金第九席": [
        "*"
      ],
      "金面首领": [
        "金面"
      ],
      "金面执事": [
        "金面"
      ],
      "血面首领": [
        "血面"
      ],
      "血面执事": [
        "血面"
      ],
      "影面首领": [
        "影面"
      ],
      "影面执事": [
        "影面"
      ],
      "鬼面首领": [
        "鬼面"
      ],
      "鬼面执事": [
        "鬼面"
      ],
      "盗面首领": [
        "盗面"
      ],
      "盗面执事": [
        "盗面"
      ]
    },
    "妖族势力": {
      "无": [],
      "族长": [
        "*"
      ],
      "大长老": [
        "内务"
      ],
      "内务长老": [
        "内务"
      ],
      "战务长老": [
        "战务"
      ],
      "禁制长老": [
        "禁制"
      ],
      "资源长老": [
        "资源"
      ],
      "皇女": [
        "内务"
      ],
      "王女": [
        "内务"
      ],
      "祭司": [
        "禁制"
      ],
      "阵师": [
        "禁制"
      ],
      "采集执事": [
        "资源"
      ],
      "猿帅": [
        "战务"
      ],
      "猿将": [
        "战务"
      ],
      "蛟帅": [
        "战务"
      ],
      "蛟将": [
        "战务"
      ],
      "战将": [
        "战务"
      ],
      "族卫": [],
      "族人": []
    }
  }
  );

  const FIXED_ORGANIZATION_ROLE_CATALOGS = freezeRoleCatalogs(
  {
    "广寒宫": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣子": [],
      "圣女": [],
      "长老": [],
      "执事": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": [],
      "杂役弟子": []
    },
    "太阳神宫": {
      "无": [],
      "宗主": [
        "*"
      ],
      "神女": [],
      "圣子": [],
      "长老": [],
      "执事": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": [],
      "杂役弟子": []
    },
    "蜀山剑门": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣子": [],
      "圣女": [],
      "峰主": [
        "内门"
      ],
      "长老": [],
      "执事": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": [],
      "杂役弟子": []
    },
    "血神宫": {
      "无": [],
      "宫主": [
        "*"
      ],
      "四大血魔": [
        "内门",
        "防务"
      ],
      "辅佐长老": [],
      "血魔": [
        "防务"
      ],
      "血将": [
        "防务"
      ],
      "血子": [],
      "血徒": []
    },
    "万魂殿": {
      "无": [],
      "魂主": [
        "*"
      ],
      "魂帅": [
        "内门",
        "防务"
      ],
      "长老": [],
      "魂将": [
        "防务"
      ],
      "魂士": [],
      "魂徒": []
    },
    "合欢宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣女": [],
      "长老": [],
      "执事": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "尸魔宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣女": [],
      "长老": [],
      "上层弟子": [],
      "中层弟子": [],
      "底层弟子": []
    },
    "昆仑道门": {
      "无": [],
      "掌教": [
        "*"
      ],
      "圣子": [],
      "圣女": [],
      "传法堂长老": [
        "传功",
        "藏经"
      ],
      "戒律堂长老": [
        "防务"
      ],
      "炼丹堂长老": [
        "丹道"
      ],
      "庶务堂长老": [
        "灵植",
        "矿务",
        "灵兽"
      ],
      "长老": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": [],
      "杂役弟子": []
    },
    "万法宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣子": [],
      "圣女": [],
      "长老": [],
      "执事": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "星道宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣女": [],
      "观星殿长老": [
        "藏经"
      ],
      "推演殿长老": [
        "传功"
      ],
      "阵法殿长老": [
        "阵道"
      ],
      "执剑殿长老": [
        "防务"
      ],
      "长老": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "大雷音寺": {
      "无": [],
      "方丈": [
        "*"
      ],
      "佛子": [],
      "佛女": [],
      "达摩院首座": [
        "防务"
      ],
      "般若堂首座": [
        "传功",
        "藏经"
      ],
      "罗汉堂首座": [
        "防务"
      ],
      "首座": [],
      "长老": [],
      "武僧": [],
      "比丘": [],
      "沙弥": []
    },
    "湮丹宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "草木堂堂主": [
        "灵植",
        "丹道"
      ],
      "控火堂堂主": [
        "丹道"
      ],
      "成丹堂堂主": [
        "丹道"
      ],
      "长老": [],
      "执事": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": [],
      "杂役": []
    },
    "灵墟宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "飞禽一脉长老": [
        "灵兽"
      ],
      "走兽一脉长老": [
        "灵兽"
      ],
      "鳞甲一脉长老": [
        "灵兽"
      ],
      "长老": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "青玉宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "琴阁阁主": [
        "传功"
      ],
      "瑟阁阁主": [
        "传功"
      ],
      "钟阁阁主": [
        "传功"
      ],
      "笛阁阁主": [
        "传功"
      ],
      "长老": [],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "符韵门": {
      "无": [],
      "宗主": [
        "*"
      ],
      "长老": [
        "符道"
      ],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "阵天宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "杀阵一脉长老": [
        "阵道",
        "防务"
      ],
      "幻阵一脉长老": [
        "阵道"
      ],
      "聚灵一脉长老": [
        "阵道"
      ],
      "传送一脉长老": [
        "阵道"
      ],
      "护灵一脉长老": [
        "阵道",
        "防务"
      ],
      "长老": [
        "阵道"
      ],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "桃花宗": {
      "无": [],
      "宗主": [
        "*"
      ],
      "圣女": [],
      "红线长老": [
        "内门"
      ],
      "真传弟子": [],
      "内门弟子": [],
      "外门弟子": []
    },
    "大周仙朝": {
      "无": [],
      "大帝": [
        "*"
      ],
      "皇室宗亲": [],
      "三公": [
        "行政"
      ],
      "九卿": [
        "行政"
      ],
      "镇魔司司主": [
        "镇魔"
      ],
      "镇魔司巡察使": [
        "镇魔"
      ],
      "钦天监监正": [
        "钦天"
      ],
      "钦天监司天官": [
        "钦天"
      ],
      "神策军大将军": [
        "军务"
      ],
      "神策军统领": [
        "军务"
      ],
      "神策军甲士": [],
      "州牧": [
        "行政"
      ],
      "郡守": [
        "行政"
      ],
      "登记修士": []
    },
    "万宝楼": {
      "无": [],
      "总楼主": [
        "*"
      ],
      "内务堂堂主": [
        "内务"
      ],
      "外联堂堂主": [],
      "鉴宝堂堂主": [],
      "供奉堂堂主": [
        "供奉"
      ],
      "天阶楼主": [
        "天阶楼务"
      ],
      "地阶楼主": [
        "地阶楼务"
      ],
      "人阶楼主": [
        "人阶楼务"
      ],
      "供奉": [
        "供奉"
      ],
      "执事": []
    },
    "黑金阁": {
      "无": [],
      "黑金之主": [
        "*"
      ],
      "黑金第一席": [
        "*"
      ],
      "黑金第二席": [
        "*"
      ],
      "黑金第三席": [
        "*"
      ],
      "黑金第四席": [
        "*"
      ],
      "黑金第五席": [
        "*"
      ],
      "黑金第六席": [
        "*"
      ],
      "黑金第七席": [
        "*"
      ],
      "黑金第八席": [
        "*"
      ],
      "黑金第九席": [
        "*"
      ],
      "金面首领": [
        "金面"
      ],
      "金面执事": [
        "金面"
      ],
      "血面首领": [
        "血面"
      ],
      "血面执事": [
        "血面"
      ],
      "影面首领": [
        "影面"
      ],
      "影面执事": [
        "影面"
      ],
      "鬼面首领": [
        "鬼面"
      ],
      "鬼面执事": [
        "鬼面"
      ],
      "盗面首领": [
        "盗面"
      ],
      "盗面执事": [
        "盗面"
      ]
    },
    "九尾天狐族": {
      "无": [],
      "族长": [
        "*"
      ],
      "皇女": [
        "内务"
      ],
      "族人": []
    },
    "神猿族": {
      "无": [],
      "族长": [
        "*"
      ],
      "猿帅": [
        "战务"
      ],
      "猿将": [
        "战务"
      ],
      "擂台台主": [
        "战务"
      ],
      "神猿战兵": [],
      "族人": []
    },
    "蛟龙一族": {
      "无": [],
      "族长": [
        "*"
      ],
      "蛟帅": [
        "战务"
      ],
      "蛟将": [
        "战务"
      ],
      "覆海卫": [],
      "成蛟": [],
      "幼蛟": []
    },
    "柳蛇族": {
      "无": [],
      "绛鳞王": [
        "*"
      ],
      "王女": [
        "内务"
      ],
      "长老": [
        "内务"
      ],
      "王族": [
        "内务"
      ],
      "高阶柳蛇": [],
      "中阶柳蛇": [],
      "低阶柳蛇": []
    },
    "五色孔雀族": {
      "无": [],
      "族长": [
        "*"
      ],
      "族人": []
    }
  }
  );

  const FAME_BASE = Object.freeze({
    宗门周边: 1,
    组织周边: 1,
    一地: 2,
    一城: 2,
    一域: 4,
    多域: 7,
    玄天界: 12,
  });

  const RELATION_BASE = Object.freeze({ 轻微: 2, 明显: 5, 重大: 10 });
  const MAX_INCOME_MONTHS = 12;
  const SOLAR_TERM_MONTH = Object.freeze({
    立春: 1, 雨水: 1, 惊蛰: 2, 春分: 2, 清明: 3, 谷雨: 3,
    立夏: 4, 小满: 4, 芒种: 5, 夏至: 5, 小暑: 6, 大暑: 6,
    立秋: 7, 处暑: 7, 白露: 8, 秋分: 8, 寒露: 9, 霜降: 9,
    立冬: 10, 小雪: 10, 大雪: 11, 冬至: 11, 小寒: 12, 大寒: 12,
  });
  // 对齐世界书人口阶段：小型数千、中型数万、大型数百万、顶尖数千万。
  // 驻地决定人口阶段；其余正常建筑与天下声望决定实际吸纳速度。
  const RECRUIT_CAP_BY_DORMITORY_LEVEL = Object.freeze([0, 10000, 50000, 500000, 10000000, 80000000]);
  const RECRUIT_BASE_BY_DORMITORY_LEVEL = Object.freeze([0, 200, 750, 5000, 35000, 160000]);
  const activeTransactions = new Set();

  function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, n));
  }

  function nonNegativeInt(value) {
    return Math.max(0, Math.floor(Number(value) || 0));
  }

  function deepClone(value) {
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function hashText(text) {
    let hash = 2166136261;
    const input = String(text || '');
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function formatSpiritStones(value) {
    const total = nonNegativeInt(value);
    const high = Math.floor(total / 10000);
    const middle = Math.floor((total % 10000) / 100);
    const low = total % 100;
    const parts = [];
    if (high) parts.push(`${high}上品`);
    if (middle) parts.push(`${middle}中品`);
    if (low || !parts.length) parts.push(`${low}下品`);
    return parts.join('·');
  }

  function fameTier(value) {
    const n = clamp(value, 0, 100);
    if (n >= 100) return '天下共尊';
    if (n >= 85) return '名动玄天';
    if (n >= 65) return '威名远扬';
    if (n >= 45) return '名震一域';
    if (n >= 25) return '声名鹊起';
    if (n >= 10) return '小有名气';
    return '默默无闻';
  }

  function relationTier(value) {
    const n = clamp(value, -100, 100);
    if (n <= -76) return '死敌';
    if (n <= -41) return '敌对';
    if (n <= -11) return '紧张';
    if (n <= 10) return '中立';
    if (n <= 40) return '友善';
    if (n <= 75) return '合作';
    return '盟友';
  }

  function fameGainMultiplier(current) {
    const n = clamp(current, 0, 100);
    if (n >= 95) return 0;
    if (n >= 85) return 0.25;
    if (n >= 70) return 0.5;
    if (n >= 50) return 0.75;
    return 1;
  }

  function calculateFameDelta(current, event) {
    if (!event || event.公开 !== '是' || event.归因 !== '明确') return 0;
    const base = FAME_BASE[event.范围];
    if (!base) return 0;
    const sign = event.影响 === '正面' ? 1 : event.影响 === '负面' ? -1 : 0;
    if (!sign) return 0;
    if (sign < 0) return -base;
    const multiplier = fameGainMultiplier(current);
    if (multiplier === 0) return event.范围 === '玄天界' && current < 100 ? 1 : 0;
    return Math.max(1, Math.round(base * multiplier));
  }

  function canonicalRelationKey(a, b) {
    // 使用Unicode码点顺序，避免不同浏览器/Node的Intl区域排序产生不同键名。
    const names = [String(a || '').trim(), String(b || '').trim()].filter(Boolean).sort();
    return names.length === 2 && names[0] !== names[1] ? `${names[0]}↔${names[1]}` : '';
  }

  function calculateRelationDelta(event) {
    if (!event) return 0;
    const base = RELATION_BASE[event.程度];
    if (!base) return 0;
    if (event.影响 === '改善') return base;
    if (event.影响 === '恶化') return -base;
    return 0;
  }

  function inferOrganizationType(statData) {
    const name = String(statData?.主角?.宗门 || '').trim();
    const declared = String(statData?.宗门?.类型 || '').trim();
    if (Object.prototype.hasOwnProperty.call(ROLE_CATALOGS, declared) && declared !== '无') return declared;
    return FIXED_ORGANIZATION_TYPES[name] || (statData?.宗门?.来源 === '自建' ? '宗门' : '无');
  }

  function getBuildingCatalog(statData) {
    const type = inferOrganizationType(statData);
    const name = String(statData?.主角?.宗门 || '').trim();
    if (type === '宗门') {
      const scale = statData?.宗门?.来源 === '世界书' ? FIXED_SECT_SCALE[name] : '';
      const profile = FIXED_SECT_BASELINE_PROFILES[scale];
      if (!profile) return BUILDINGS;
      return Object.freeze(Object.fromEntries(
        Object.entries(BUILDINGS).map(([buildingId, config]) => [
          buildingId,
          Object.freeze({ ...config, baselineLevel: profile[buildingId] || 0 }),
        ]),
      ));
    }
    return ORGANIZATION_BUILDINGS[name] || Object.freeze({});
  }

  function getRoleCatalog(type, organizationName = '') {
    const fixed = FIXED_ORGANIZATION_ROLE_CATALOGS[String(organizationName || '').trim()];
    return fixed || ROLE_CATALOGS[String(type || '宗门')] || Object.freeze({});
  }

  function isStandardRole(type, role, organizationName = '') {
    return Object.prototype.hasOwnProperty.call(
      getRoleCatalog(type, organizationName),
      String(role || '').trim(),
    );
  }

  // 自建组织的权限键不随组织名的文学称谓变化。这样“某某盟”的盟主、
  // “某某会”的会长都能使用同一套建设权限，而固定势力继续严格按世界书职位表。
  const SELF_BUILT_LEADER_ALIASES = new Set(['宗主', '掌门', '盟主', '阁主', '会长', '门主', '宫主', '殿主', '府主', '楼主', '堂主', '城主', '岛主', '山主', '首领']);
  const SELF_BUILT_TITLE_BY_SUFFIX = Object.freeze({
    宗: '宗主', 盟: '盟主', 阁: '阁主', 会: '会长', 门: '门主', 宫: '宫主',
    殿: '殿主', 府: '府主', 楼: '楼主', 堂: '堂主', 城: '城主', 岛: '岛主', 山: '山主',
  });

  function inferSelfBuiltLeaderTitle(organizationName) {
    const name = String(organizationName || '').trim();
    return SELF_BUILT_TITLE_BY_SUFFIX[name.slice(-1)] || '首领';
  }

  function getSystemRole(statData) {
    const rawRole = String(statData?.宗门?.职位 || '无').trim() || '无';
    if (statData?.宗门?.来源 !== '自建') return rawRole;
    const type = inferOrganizationType(statData);
    const name = String(statData?.主角?.宗门 || '').trim();
    if (isStandardRole(type, rawRole, name)) return rawRole;
    // 兼容旧存档及变量模型曾直接写入的最高称谓；只在自建组织内归一，
    // 不对任何世界书组织做“掌门→宗主”之类的越权映射。
    if (SELF_BUILT_LEADER_ALIASES.has(rawRole)) return '宗主';
    return rawRole;
  }

  function getRoleDisplayTitle(statData) {
    const rawRole = String(statData?.宗门?.职位 || '无').trim() || '无';
    if (statData?.宗门?.来源 !== '自建') return rawRole;
    const systemRole = getSystemRole(statData);
    if (systemRole !== '宗主') return rawRole;
    const customTitle = String(statData?.宗门?.显示职位 || '').trim();
    return customTitle || (SELF_BUILT_LEADER_ALIASES.has(rawRole) && rawRole !== '宗主'
      ? rawRole
      : inferSelfBuiltLeaderTitle(statData?.主角?.宗门));
  }

  // 人员架构只展示管理层、核心席位与明确继承序列。普通弟子、基层执事、
  // 普通供奉和基层军士即使是合法职位，也不进入人员架构图。
  const IMPORTANT_ROLE_PATTERN = /宗主|掌教|方丈|宫主|魂主|血神|长老|峰主|堂主|阁主|首座|圣子|圣女|神女|佛子|佛女|大帝|摄政王|三公|九卿|司主|监正|大将军|统领|州牧|郡守|总楼主|[天地人]阶楼主|黑金之主|黑金第[一二三四五六七八九]席|面首领|族长|绛鳞王|皇女|王女|少主|猿帅|蛟帅|战将|祭司|擂台台主/;
  const ORDINARY_ROLE_PATTERN = /弟子|杂役|执事$|甲士|登记修士|族人|族卫|战兵|血徒|魂徒|魂士|血将|幼蛟|成蛟|低阶柳蛇|中阶柳蛇|高阶柳蛇|供奉$/;

  function isImportantRole(type, role, organizationName = '') {
    const normalizedRole = String(role || '').trim();
    if (!normalizedRole || normalizedRole === '无') return false;
    const baselineRole = (FIXED_ORGANIZATION_BASELINES[String(organizationName || '').trim()]?.members || [])
      .some(member => member.role === normalizedRole);
    if (!baselineRole && !isStandardRole(type, normalizedRole, organizationName)) return false;
    if (ORDINARY_ROLE_PATTERN.test(normalizedRole)) return false;
    if (baselineRole) return true;
    const capabilities = getRoleCatalog(type, organizationName)[normalizedRole] || [];
    return capabilities.includes('*') ||
      capabilities.length > 0 ||
      IMPORTANT_ROLE_PATTERN.test(normalizedRole);
  }

  function roleCapabilities(statData) {
    const type = inferOrganizationType(statData);
    const organizationName = String(statData?.主角?.宗门 || '').trim();
    const role = getSystemRole(statData);
    return new Set(getRoleCatalog(type, organizationName)[role] || []);
  }

  function hasProjectPermission(statData, config) {
    const required = Array.isArray(config?.permissions) ? config.permissions : [];
    const capabilities = roleCapabilities(statData);
    if (capabilities.has('*')) return true;
    if (!required.length) return false;
    return required.some(permission => capabilities.has(permission));
  }

  function constructionFundBalance(statData) {
    return nonNegativeInt(statData?.宗门?.建设资金);
  }

  function appendFundLedger(statData, entry) {
    if (!statData.宗门 || typeof statData.宗门 !== 'object') statData.宗门 = {};
    const ledger = Array.isArray(statData.宗门.资金流水) ? statData.宗门.资金流水 : [];
    ledger.push({
      时间: String(entry.时间 || statData.世界?.当前时间 || '时间未载明'),
      类型: String(entry.类型 || '其他'),
      来源: String(entry.来源 || '未载明'),
      金额: Math.trunc(Number(entry.金额) || 0),
      余额: constructionFundBalance(statData),
    });
    statData.宗门.资金流水 = ledger.slice(-10);
  }

  function getBuildingRecord(statData, displayName, baselineLevel = 0) {
    const building = statData?.宗门?.建筑?.[displayName];
    if (!building || typeof building !== 'object') {
      const level = clamp(Math.floor(Number(baselineLevel) || 0), 0, MAX_LEVEL);
      return { 等级: level, 状态: level > 0 ? '正常' : '未建设' };
    }
    return {
      等级: clamp(Math.floor(Number(building.等级) || 0), 0, MAX_LEVEL),
      状态: VALID_BUILDING_STATES.has(building.状态) ? building.状态 : '正常',
    };
  }

  function buildFacilityPrompt(statData) {
    const sectName = String(statData?.主角?.宗门 || '').trim();
    const protocol = `
【组织裁决协议】
1. 本上下文每回合均提供，用于识别玩家身份、归属与行动后果；无关时不得主动转入组织剧情、罗列设施或写系统说明。
2. 用户只能提出加入、晋升、建设、结盟或改变名声的意图，不能单方面宣布结果。职位、规模、关系、已发生剧情与脚本状态高于用户措辞。
3. 建筑等级、状态、建设资金、资金流水、月度产业收益、弟子人数与招募只认脚本记录。天下声望由额外变量模型根据世界书规模与已公开、明确归因的组织事件维护；不得影响战斗五维。
4. 固定组织职位必须精确采用其世界书白名单；自建组织的宗门.职位只写内部标准职位，最高主事必须写“宗主”。自建组织对外称谓读取宗门.显示职位或名称规则，绝不把盟主、会长、掌门等称谓写入宗门.职位。玩家同一时间只能归属一个组织。人员架构只记录最高负责人和具名核心管理者，普通弟子、普通执事和普通供奉不得写入。
5. 已建设施不等于自动获准使用；职位、正式授权和已发生剧情优先。数字月与二十四节气冲突时，不得补写产业收益、招募人数或结算记录。
6. 正文实际涉及本宗、驻地、门人、资源、建设、任务、修炼、炼制、防守、交涉或行动后果时，必须以本上下文为准；仅自然使用必要事实。

【组织事件标签】
仅当两个具名势力已实际发生援助、冲突、背叛、结盟、割地或重大争夺时，输出一次：
<SectRelationEvent>
势力: [组织A] ↔ [组织B]
影响: [改善/恶化]
程度: [轻微/明显/重大]
事件: [已发生事实]
</SectRelationEvent>
标签不得使用代码围栏；同一事件不得重复输出。`;
    if (!sectName || /^(无|散修|暂无宗门|暂无势力)$/.test(sectName)) {
      return `<CurrentOrganizationContext>
当前角色尚未归属组织；加入、职位、建设、声望与关系仍须按脚本与已发生剧情成立。
${protocol}
</CurrentOrganizationContext>`;
    }
    const role = getSystemRole(statData);
    const displayRole = getRoleDisplayTitle(statData);
    const sect = statData?.宗门 || {};
    const profile = sect.自建档案 && typeof sect.自建档案 === 'object' ? sect.自建档案 : null;
    const recruitment = monthlyRecruitmentPreview(statData);
    const lines = [];
    for (const [buildingId, config] of Object.entries(getBuildingCatalog(statData))) {
      const resolved = resolveBuilding(statData, buildingId);
      if (!resolved) continue;
      const record = getBuildingRecord(statData, resolved.displayName, config.baselineLevel);
      if (record.等级 <= 0 || record.状态 === '被毁') continue;
      const levelFact = Array.isArray(config.levelFacts) ? config.levelFacts[record.等级 - 1] : '';
      const fact = levelFact || config.description || `${resolved.displayName}已投入使用`;
      lines.push(`- ${resolved.displayName} Lv.${record.等级}（${record.状态}）：${fact}`);
    }
    return `<CurrentOrganizationContext>
用途：以下是当前组织的脚本权威状态。仅在本回合实际提及${sectName}、宗门事务、驻地或相关设施时查证；不是本回合剧情任务。
组织：${sectName}
类型：${inferOrganizationType(statData)}｜来源：${sect.来源 || '世界书/既有组织'}
内部职位：${role}｜对外称谓：${displayRole}
天下声望：${clamp(sect.天下声望, 0, 100)}（${fameTier(clamp(sect.天下声望, 0, 100))}）
建设资金：${constructionFundBalance(statData)}下品灵石（脚本只读，AI不得修改）
${profile ? `自建档案：理念=${profile.理念 || '未载明'}；驻地=${profile.主要驻地 || profile.所在地域 || '未载明'}；总人数=${nonNegativeInt(profile.总人数)}；外门=${nonNegativeInt(profile.弟子人数?.外门)}；内门=${nonNegativeInt(profile.弟子人数?.内门)}；特色建筑=${profile.特色建筑 || '未确立'}；特色功能=${profile.特色能力 || '未录入'}` : '人员规模：沿用世界书既有组织设定'}
${recruitment.eligible ? `月度招募：弟子驻地当前承载${recruitment.capacity}人，现有人数${recruitment.total}人；按当前建筑与声望，本月预计自动招收${recruitment.recruited}名外门弟子。人数仅由脚本结算。` : ''}
当前设施：
${lines.join('\n')}
使用规则：
- 仅当本回合实际涉及组织场景、设施使用、修炼、任务、炼制、建设、防守或组织事务时，才使用相关事实；否则完全忽略。
- 不得为了展示设施而主动转场、打断当前事件、安排参观、讲解或建设剧情。
- 正文只自然使用当前行动涉及的1至2项事实，不罗列清单，不直接写Lv或系统说明。
- 已建成不等于玩家自动获准进入或使用；职位、正式授权和已发生剧情仍优先。
${protocol}
</CurrentOrganizationContext>`;
  }

  function facilityPromptRelevant(statData) {
    try {
      if (typeof getChatMessages !== 'function') return false;
      const recent = getChatMessages(-4, { include_swipes: false });
      const text = recent.map(item => item.message || '').join('\n');
      const sectName = String(statData?.主角?.宗门 || '').trim();
      const location = String(statData?.世界?.当前地点 || '');
      const keywords = /宗门|势力|山门|主殿|洞府|任务堂|演武|藏经|传功|丹堂|器堂|阵堂|符堂|灵田|矿脉|灵兽苑|护宗|建设|修炼|炼丹|炼器|委托|驻地|据点|仙朝|商会|王庭/;
      return Boolean((sectName && text.includes(sectName)) || (sectName && location.includes(sectName)) || keywords.test(text));
    } catch (_) {
      return false;
    }
  }

  function getLatestStatData() {
    try {
      if (typeof getChatMessages !== 'function') return null;
      const messages = getChatMessages('0-{{lastMessageId}}', { role: 'assistant', include_swipes: false });
      const latest = messages[messages.length - 1];
      if (!latest) return null;
      return getRuntimeMvu()?.getMvuData?.({ type: 'message', message_id: String(latest.message_id) })?.stat_data || null;
    } catch (_) {
      return null;
    }
  }

  function resolveBuilding(statData, buildingId) {
    const catalog = getBuildingCatalog(statData);
    const config = catalog[buildingId];
    if (!config) return null;
    if (buildingId !== '特色建筑') return { id: buildingId, displayName: buildingId, config };
    const organizationName = String(statData?.主角?.宗门 || '').trim();
    const isCustom = statData?.宗门?.来源 === '自建';
    const displayName = String(
      (isCustom ? statData?.宗门?.自建档案?.特色建筑 : FIXED_SECT_SPECIAL_BUILDINGS[organizationName])
      || '',
    ).trim();
    if (!displayName) return null;
    return { id: buildingId, displayName, config };
  }

  function constructionCost(baseCost, targetLevel) {
    const level = clamp(Math.floor(Number(targetLevel) || 1), 1, MAX_LEVEL);
    return nonNegativeInt(baseCost) * level * level;
  }

  function constructionLevelCap(statData) {
    if (statData?.宗门?.来源 !== '自建') return MAX_LEVEL;
    const population = nonNegativeInt(statData?.宗门?.自建档案?.总人数);
    if (population <= 10000) return 2;
    if (population <= 500000) return 3;
    if (population <= 10000000) return 4;
    return 5;
  }

  function validateConstruction(statData, buildingId) {
    if (!statData || typeof statData !== 'object') return { ok: false, code: 'NO_DATA', message: '缺少组织变量数据' };
    const sect = statData.宗门;
    const hero = statData.主角;
    if (!sect || !hero) return { ok: false, code: 'NO_SECT_STATE', message: '组织变量尚未初始化' };
    if (!hero.宗门 || /^(无|散修|暂无宗门|暂无势力)$/.test(String(hero.宗门))) {
      return { ok: false, code: 'NO_SECT', message: '当前角色尚未加入或创建组织' };
    }
    const resolved = resolveBuilding(statData, buildingId);
    if (!resolved) return { ok: false, code: 'UNKNOWN_BUILDING', message: '建筑不存在或特色建筑尚未定义' };
    if (resolved.config.buildable === false) {
      return { ok: false, code: 'READ_ONLY_FACILITY', message: '该条目属于世界书既有领地或资源，只读展示，不可直接建设' };
    }
    const organizationType = inferOrganizationType(statData);
    const systemRole = getSystemRole(statData);
    if (!isStandardRole(organizationType, systemRole, hero.宗门)) {
      return {
        ok: false,
        code: 'NON_STANDARD_ROLE',
        message: `当前内部职位“${String(systemRole || '无')}”不在“${String(hero.宗门)}”的标准职位白名单中，请按当前组织规则修正`,
      };
    }
    if (!hasProjectPermission(statData, resolved.config)) {
      return { ok: false, code: 'NO_PERMISSION', message: `当前职位“${String(getRoleDisplayTitle(statData) || systemRole || '无')}”无权管理该项目` };
    }
    const current = getBuildingRecord(statData, resolved.displayName, resolved.config.baselineLevel);
    if (current.等级 >= MAX_LEVEL) return { ok: false, code: 'MAX_LEVEL', message: '建筑已达到最高等级' };
    if (current.等级 > 0 && current.状态 !== '正常') {
      return { ok: false, code: 'NEEDS_REPAIR', message: `建筑当前状态为${current.状态}，需先完成修复或解封` };
    }
    const missing = [];
    for (const [requiredId, requiredLevel] of resolved.config.prerequisites) {
      const required = resolveBuilding(statData, requiredId);
      const requiredName = required?.displayName || requiredId;
      const actual = getBuildingRecord(statData, requiredName, required?.config?.baselineLevel).等级;
      if (actual < requiredLevel) missing.push(`${requiredName}${requiredLevel}级`);
    }
    if (missing.length) {
      return { ok: false, code: 'PREREQUISITE', message: `缺少前置建筑：${missing.join('、')}`, missing };
    }
    const targetLevel = current.等级 + 1;
    const levelCap = constructionLevelCap(statData);
    if (targetLevel > levelCap) {
      return { ok: false, code: 'SCALE_LIMIT', message: `当前组织人口规模仅支持${levelCap}级建筑`, levelCap };
    }
    const cost = constructionCost(resolved.config.baseCost, targetLevel);
    const balance = constructionFundBalance(statData);
    if (balance < cost) {
      return {
        ok: false,
        code: 'INSUFFICIENT_FUNDS',
        message: `建设资金不足：需要${formatSpiritStones(cost)}，当前${formatSpiritStones(balance)}；可先由个人注资`,
        cost,
        balance,
      };
    }
    return { ok: true, resolved, current, targetLevel, cost, balance };
  }

  function applyConstruction(statData, buildingId, worldTime) {
    const check = validateConstruction(statData, buildingId);
    if (!check.ok) return check;
    const next = deepClone(statData);
    if (!next.宗门.建筑 || typeof next.宗门.建筑 !== 'object' || Array.isArray(next.宗门.建筑)) next.宗门.建筑 = {};
    next.宗门.建设资金 = check.balance - check.cost;
    next.宗门.建筑[check.resolved.displayName] = { 等级: check.targetLevel, 状态: '正常' };
    const organizationType = inferOrganizationType(next);
    const verb = check.current.等级 > 0
      ? (organizationType === '地下组织' ? '扩建' : '升级')
      : (organizationType === '地下组织' ? '建立' : '建成');
    const time = String(worldTime || next.世界?.当前时间 || '时间未知');
    next.宗门.最近建设 = `${time}，消耗${check.cost}下品灵石${verb}${check.resolved.displayName}${check.targetLevel}级`;
    appendFundLedger(next, {
      时间: time,
      类型: '建设支出',
      来源: `${check.resolved.displayName} Lv.${check.targetLevel}`,
      金额: -check.cost,
    });
    return {
      ok: true,
      data: next,
      building: check.resolved.displayName,
      targetLevel: check.targetLevel,
      cost: check.cost,
      balance: next.宗门.建设资金,
      receipt: next.宗门.最近建设,
    };
  }

  function validateCustomFeature(statData, name, purpose) {
    if (statData?.宗门?.来源 !== '自建' || inferOrganizationType(statData) !== '宗门') {
      return { ok: false, code: 'READ_ONLY_FEATURE', message: '仅自建宗门可以编辑特色建筑；世界书既有特色建筑只读展示' };
    }
    const featureName = String(name || '').trim().replace(/\s+/g, ' ');
    const featurePurpose = String(purpose || '').trim().replace(/\s+/g, ' ');
    if (!featureName) return { ok: false, code: 'FEATURE_NAME_REQUIRED', message: '请填写特色建筑名称' };
    if (!featurePurpose) return { ok: false, code: 'FEATURE_PURPOSE_REQUIRED', message: '请填写特色建筑功能' };
    if (featureName.length > 30) return { ok: false, code: 'FEATURE_NAME_TOO_LONG', message: '特色建筑名称不得超过30字' };
    if (featurePurpose.length > 180) return { ok: false, code: 'FEATURE_PURPOSE_TOO_LONG', message: '特色建筑功能不得超过180字' };
    return { ok: true, name: featureName, purpose: featurePurpose };
  }

  function applyCustomFeature(statData, name, purpose) {
    const validation = validateCustomFeature(statData, name, purpose);
    if (!validation.ok) return validation;
    const next = deepClone(statData);
    const profile = next.宗门.自建档案 && typeof next.宗门.自建档案 === 'object'
      ? next.宗门.自建档案
      : (next.宗门.自建档案 = {});
    const previousName = String(profile.特色建筑 || '').trim();
    const buildings = next.宗门.建筑 && typeof next.宗门.建筑 === 'object'
      ? next.宗门.建筑
      : (next.宗门.建筑 = {});
    if (previousName && previousName !== validation.name && buildings[previousName]) {
      if (buildings[validation.name]) return { ok: false, code: 'FEATURE_NAME_CONFLICT', message: '新名称与现有建筑记录冲突，请换一个名称' };
      buildings[validation.name] = buildings[previousName];
      delete buildings[previousName];
    }
    profile.特色建筑 = validation.name;
    profile.特色能力 = validation.purpose;
    return { ok: true, data: next, feature: { name: validation.name, purpose: validation.purpose } };
  }

  function validateCustomFoundation(statData, foundation) {
    if (statData?.宗门?.来源 !== '自建' || inferOrganizationType(statData) !== '宗门') {
      return { ok: false, code: 'READ_ONLY_FOUNDATION', message: '仅自建宗门可以编辑组织根基；世界书既有组织只读展示' };
    }
    const normalize = value => String(value || '').trim().replace(/\s+/g, ' ');
    const next = {
      理念: normalize(foundation?.理念),
      所在地域: normalize(foundation?.所在地域),
      主要驻地: normalize(foundation?.主要驻地),
      灵脉品级: normalize(foundation?.灵脉品级),
    };
    if (!next.理念) return { ok: false, code: 'FOUNDATION_IDEOLOGY_REQUIRED', message: '请填写组织理念' };
    if (!next.所在地域) return { ok: false, code: 'FOUNDATION_REGION_REQUIRED', message: '请填写所在地域' };
    if (!next.主要驻地) return { ok: false, code: 'FOUNDATION_BASE_REQUIRED', message: '请填写主要驻地' };
    if (next.理念.length > 180) return { ok: false, code: 'FOUNDATION_IDEOLOGY_TOO_LONG', message: '组织理念不得超过180字' };
    if (next.所在地域.length > 80) return { ok: false, code: 'FOUNDATION_REGION_TOO_LONG', message: '所在地域不得超过80字' };
    if (next.主要驻地.length > 80) return { ok: false, code: 'FOUNDATION_BASE_TOO_LONG', message: '主要驻地不得超过80字' };
    if (next.灵脉品级.length > 30) return { ok: false, code: 'FOUNDATION_SPIRIT_VEIN_TOO_LONG', message: '灵脉品级不得超过30字' };
    return { ok: true, foundation: next };
  }

  function applyCustomFoundation(statData, foundation) {
    const validation = validateCustomFoundation(statData, foundation);
    if (!validation.ok) return validation;
    const next = deepClone(statData);
    const profile = next.宗门.自建档案 && typeof next.宗门.自建档案 === 'object'
      ? next.宗门.自建档案
      : (next.宗门.自建档案 = {});
    Object.assign(profile, validation.foundation);
    return { ok: true, data: next, foundation: validation.foundation };
  }

  function validateCustomLeaderTitle(statData, title) {
    if (statData?.宗门?.来源 !== '自建' || inferOrganizationType(statData) !== '宗门') {
      return { ok: false, code: 'READ_ONLY_TITLE', message: '仅自建宗门可以修改对外最高称谓；世界书既有势力沿用原设定' };
    }
    if (!roleCapabilities(statData).has('*')) {
      return { ok: false, code: 'NO_LEADER_TITLE_PERMISSION', message: '只有自建组织的最高主事可以设定对外称谓' };
    }
    const normalized = String(title || '').trim().replace(/\s+/g, ' ');
    if (!normalized) return { ok: true, title: '' };
    if (normalized.length > 12) return { ok: false, code: 'TITLE_TOO_LONG', message: '对外称谓不得超过12字' };
    return { ok: true, title: normalized };
  }

  function applyCustomLeaderTitle(statData, title) {
    const validation = validateCustomLeaderTitle(statData, title);
    if (!validation.ok) return validation;
    const next = deepClone(statData);
    // 将旧版“掌门/盟主”等直接写进职位字段的自建存档归一为权限键，
    // 展示仍保留原称谓；此迁移不触碰固定势力。
    next.宗门.职位 = getSystemRole(next);
    next.宗门.显示职位 = validation.title;
    return { ok: true, data: next, title: getRoleDisplayTitle(next), systemRole: next.宗门.职位 };
  }

  const SPIRIT_STONE_GRADES = Object.freeze({
    下品灵石: Object.freeze({ rate: 1 }),
    中品灵石: Object.freeze({ rate: 100 }),
    上品灵石: Object.freeze({ rate: 10000 }),
    极品灵石: Object.freeze({ rate: 1000000 }),
  });

  function normalizeSpiritStoneGrade(grade) {
    const value = String(grade || '下品灵石').trim();
    return Object.prototype.hasOwnProperty.call(SPIRIT_STONE_GRADES, value) ? value : '';
  }

  function personalStoneBalance(statData, grade) {
    const normalizedGrade = normalizeSpiritStoneGrade(grade);
    return normalizedGrade ? nonNegativeInt(statData?.主角?.[normalizedGrade]) : 0;
  }

  function personalStonePortfolio(statData) {
    return Object.fromEntries(
      Object.keys(SPIRIT_STONE_GRADES).map(grade => [grade, personalStoneBalance(statData, grade)]),
    );
  }

  function validateContribution(statData, amount, grade = '下品灵石') {
    if (!statData?.宗门 || !statData?.主角) return { ok: false, code: 'NO_SECT_STATE', message: '组织变量尚未初始化' };
    if (!statData.主角.宗门 || /^(无|散修|暂无宗门|暂无势力)$/.test(String(statData.主角.宗门))) {
      return { ok: false, code: 'NO_SECT', message: '当前角色尚未加入或创建组织' };
    }
    const normalizedGrade = normalizeSpiritStoneGrade(grade);
    if (!normalizedGrade) {
      return { ok: false, code: 'INVALID_GRADE', message: '注资品级必须为极品灵石、上品灵石、中品灵石或下品灵石' };
    }
    const value = nonNegativeInt(amount);
    if (!value) return { ok: false, code: 'INVALID_AMOUNT', message: `注资金额必须是正整数${normalizedGrade}` };
    const rate = SPIRIT_STONE_GRADES[normalizedGrade].rate;
    const lowGradeAmount = value * rate;
    if (!Number.isSafeInteger(lowGradeAmount)) {
      return { ok: false, code: 'AMOUNT_OVERFLOW', message: '注资折算结果超出安全范围' };
    }
    const personalBalance = personalStoneBalance(statData, normalizedGrade);
    if (personalBalance < value) {
      return {
        ok: false,
        code: 'INSUFFICIENT_PERSONAL_FUNDS',
        message: `个人${normalizedGrade}不足：需要${value}，当前${personalBalance}`,
      };
    }
    return {
      ok: true,
      amount: value,
      grade: normalizedGrade,
      lowGradeAmount,
      personalBalance,
      fundBalance: constructionFundBalance(statData),
    };
  }

  function applyContribution(statData, amount, grade = '下品灵石') {
    const check = validateContribution(statData, amount, grade);
    if (!check.ok) return check;
    const next = deepClone(statData);
    next.主角[check.grade] = check.personalBalance - check.amount;
    next.宗门.建设资金 = check.fundBalance + check.lowGradeAmount;
    appendFundLedger(next, {
      类型: '个人注资',
      来源: `${String(next.主角.姓名 || '主角')}（${check.amount}${check.grade}）`,
      金额: check.lowGradeAmount,
    });
    return {
      ok: true,
      data: next,
      amount: check.amount,
      grade: check.grade,
      lowGradeAmount: check.lowGradeAmount,
      personalBalance: next.主角[check.grade],
      portfolio: personalStonePortfolio(next),
      fundBalance: next.宗门.建设资金,
      receipt: `个人注资${check.amount}${check.grade}（折合${check.lowGradeAmount}下品灵石），建设资金现为${next.宗门.建设资金}`,
    };
  }

  function monthlyIncomeBreakdown(statData) {
    const catalog = getBuildingCatalog(statData);
    const items = [];
    for (const [buildingId, config] of Object.entries(catalog)) {
      const base = nonNegativeInt(config.monthlyIncome);
      if (!base || !hasProjectPermission(statData, config)) continue;
      const resolved = resolveBuilding(statData, buildingId);
      if (!resolved) continue;
      const record = getBuildingRecord(statData, resolved.displayName, config.baselineLevel);
      if (record.等级 <= 0 || record.状态 !== '正常') continue;
      items.push({
        building: resolved.displayName,
        level: record.等级,
        amount: base * record.等级,
      });
    }
    return items;
  }

  function monthlyIncome(statData) {
    return monthlyIncomeBreakdown(statData).reduce((sum, item) => sum + item.amount, 0);
  }

  function parseWorldMonth(worldTime) {
    const text = String(worldTime || '').trim();
    const yearMatch = text.match(/(\d+)\s*年/);
    if (!yearMatch) return null;
    const year = Number(yearMatch[1]);
    const numericMatch = text.match(/(\d{1,2})\s*月/);
    const numericMonth = numericMatch ? Number(numericMatch[1]) : null;
    const solarTerm = Object.keys(SOLAR_TERM_MONTH).find(term => text.includes(term));
    const solarMonth = solarTerm ? SOLAR_TERM_MONTH[solarTerm] : null;
    if (!Number.isInteger(year) || (!numericMonth && !solarMonth)) return null;
    if (numericMonth != null && (numericMonth < 1 || numericMonth > 12)) return null;
    if (numericMonth != null && solarMonth != null && numericMonth !== solarMonth) {
      return { conflict: true, year, numericMonth, solarMonth, solarTerm };
    }
    const month = numericMonth ?? solarMonth;
    return { year, month, index: year * 12 + month - 1, token: `${year}-${String(month).padStart(2, '0')}`, solarTerm: solarTerm || '' };
  }

  function trimSettlementRecords(records) {
    const normalized = Array.from(new Set((Array.isArray(records) ? records : []).map(String)));
    const reserved = [
      ...normalized.filter(item => item.startsWith(ORGANIZATION_BASELINE_MARKER_PREFIX)).slice(-1),
    ];
    const ordinary = normalized.filter(item => (
      !item.startsWith(ORGANIZATION_BASELINE_MARKER_PREFIX)
    ));
    return [...ordinary.slice(-(20 - reserved.length)), ...reserved];
  }

  function fixedOrganizationBaseline(statData) {
    // 固定组织名称本身就是可验证事实。额外变量模型偶尔漏写“来源”时仍应
    // 修复基线；只有明确标记为自建时才禁止套用同名世界书组织。
    if (statData?.宗门?.来源 === '自建') return null;
    return FIXED_ORGANIZATION_BASELINES[String(statData?.主角?.宗门 || '').trim()] || null;
  }

  function normalizeOrganizationBaseline(statData) {
    if (!statData?.宗门 || typeof statData.宗门 !== 'object') return false;
    const organizationName = String(statData.主角?.宗门 || '').trim();
    const baseline = fixedOrganizationBaseline(statData);
    if (!baseline) return false;
    const marker = `${ORGANIZATION_BASELINE_MARKER_PREFIX}${organizationName}`;
    const records = ensureSettlementList(statData);
    let changed = false;
    if (records.includes(marker)) return changed;

    const current = statData.宗门.人员架构 && typeof statData.宗门.人员架构 === 'object'
      ? statData.宗门.人员架构
      : {};
    const currentCore = current.核心成员 && typeof current.核心成员 === 'object' ? current.核心成员 : {};
    const baselineCore = Object.fromEntries((baseline.members || []).map(member => [
      member.name,
      { 职位: member.role, 状态: currentCore[member.name]?.状态 || '在任' },
    ]));
    const type = inferOrganizationType(statData);
    const preservedCore = Object.fromEntries(Object.entries(currentCore)
      .filter(([, member]) => isImportantRole(type, member?.职位, organizationName))
      .slice(-24));
    const currentLeader = current.最高负责人 && typeof current.最高负责人 === 'object' ? current.最高负责人 : {};
    const currentLeaderCapabilities = getRoleCatalog(type, organizationName)[String(currentLeader.职位 || '').trim()] || [];
    const preserveCurrentLeader = Boolean(String(currentLeader.姓名 || '').trim() && currentLeaderCapabilities.includes('*'));
    const canonicalPersonnel = {
      最高负责人: preserveCurrentLeader ? {
        姓名: String(currentLeader.姓名).trim(),
        职位: String(currentLeader.职位).trim(),
        状态: currentLeader.状态 || '在任',
      } : {
        姓名: baseline.leader.name,
        职位: baseline.leader.role,
        状态: current.最高负责人?.姓名 === baseline.leader.name ? (current.最高负责人?.状态 || '在任') : '在任',
      },
      核心成员: { ...baselineCore, ...preservedCore },
    };
    if (JSON.stringify(current) !== JSON.stringify(canonicalPersonnel)) {
      statData.宗门.人员架构 = canonicalPersonnel;
      changed = true;
    }

    const withoutOldMarkers = records.filter(item => (
      !item.startsWith(ORGANIZATION_BASELINE_MARKER_PREFIX)
    ));
    withoutOldMarkers.push(marker);
    statData.宗门._结算记录 = trimSettlementRecords(withoutOldMarkers);
    return true;
  }

  function normalizePersonnelArchitecture(statData) {
    if (!statData?.宗门 || typeof statData.宗门 !== 'object') return false;
    const organizationName = String(statData.主角?.宗门 || '').trim();
    const type = inferOrganizationType(statData);
    const current = statData.宗门.人员架构 && typeof statData.宗门.人员架构 === 'object' ? statData.宗门.人员架构 : {};
    const core = current.核心成员 && typeof current.核心成员 === 'object' ? current.核心成员 : {};
    const normalizedCore = Object.fromEntries(Object.entries(core)
      .filter(([, member]) => isImportantRole(type, member?.职位, organizationName))
      .slice(-24));
    const role = getSystemRole(statData);
    const isLeader = roleCapabilities(statData).has('*');
    const leader = isLeader
      ? { 姓名: String(statData.主角?.姓名 || ''), 职位: getRoleDisplayTitle(statData), 状态: '在任' }
      : (current.最高负责人 || { 姓名: '', 职位: '', 状态: '在任' });
    const next = { 最高负责人: leader, 核心成员: normalizedCore };
    if (JSON.stringify(current) === JSON.stringify(next)) return false;
    statData.宗门.人员架构 = next;
    return true;
  }

  function monthlyRecruitmentPreview(statData) {
    if (statData?.宗门?.来源 !== '自建' || inferOrganizationType(statData) !== '宗门') {
      return { eligible: false, recruited: 0, capacity: 0, total: 0, reason: '仅自建宗门可自动招收弟子' };
    }
    const dormitory = getBuildingRecord(statData, '弟子驻地', 0);
    if (dormitory.状态 !== '正常' || dormitory.等级 <= 0) {
      return { eligible: false, recruited: 0, capacity: 0, total: nonNegativeInt(statData.宗门?.自建档案?.总人数), reason: '弟子驻地尚未正常运转' };
    }
    const level = clamp(dormitory.等级, 1, MAX_LEVEL);
    const capacity = RECRUIT_CAP_BY_DORMITORY_LEVEL[level];
    const total = nonNegativeInt(statData.宗门?.自建档案?.总人数);
    const normalFacilityLevels = Object.values(statData.宗门?.建筑 || {}).reduce((sum, record) => (
      sum + (record?.状态 === '正常' ? clamp(record?.等级, 0, MAX_LEVEL) : 0)
    ), 0);
    const fame = clamp(statData.宗门?.天下声望, 0, 100);
    const facilityMultiplier = clamp(0.5 + normalFacilityLevels / 12, 0.5, 2.5);
    const fameMultiplier = 0.6 + fame / 50;
    const scheduled = Math.max(0, Math.floor(RECRUIT_BASE_BY_DORMITORY_LEVEL[level] * facilityMultiplier * fameMultiplier));
    const recruited = Math.min(Math.max(0, capacity - total), scheduled);
    return { eligible: true, recruited, capacity, total, scheduled, fame, normalFacilityLevels, reason: recruited ? '' : '当前驻地承载人数已满' };
  }

  function applyMonthlyRecruitment(statData, month) {
    if (statData?.宗门?.来源 !== '自建' || inferOrganizationType(statData) !== '宗门') return { changed: false, recruited: 0 };
    const sectName = String(statData.主角?.宗门 || '').trim();
    const marker = `recruit:lastMonth:${sectName}:${month.index}`;
    const records = ensureSettlementList(statData);
    if (records.includes(marker)) return { changed: false, recruited: 0 };
    const preview = monthlyRecruitmentPreview(statData);
    if (!preview.eligible || preview.recruited <= 0) return { changed: false, recruited: 0, ...preview };
    const recruited = preview.recruited;
    const profile = statData.宗门.自建档案 && typeof statData.宗门.自建档案 === 'object'
      ? statData.宗门.自建档案
      : (statData.宗门.自建档案 = {});
    profile.总人数 = nonNegativeInt(profile.总人数) + recruited;
    const roster = profile.弟子人数 && typeof profile.弟子人数 === 'object' ? profile.弟子人数 : {};
    roster.外门 = nonNegativeInt(roster.外门) + recruited;
    profile.弟子人数 = roster;
    records.push(marker);
    statData.宗门._结算记录 = trimSettlementRecords(records);
    return { changed: true, recruited, ...preview };
  }

  function lastIncomeMonth(statData, sectName) {
    const prefix = `fund:lastMonth:${sectName}:`;
    const records = ensureSettlementList(statData);
    let marker = '';
    for (let index = records.length - 1; index >= 0; index -= 1) {
      if (records[index].startsWith(prefix)) {
        marker = records[index];
        break;
      }
    }
    if (!marker) return null;
    const index = Number(marker.slice(prefix.length));
    return Number.isInteger(index) ? index : null;
  }

  function applyMonthlyIncome(statData, worldTime) {
    if (!statData?.宗门 || !statData?.主角) return { ok: false, code: 'NO_SECT_STATE', message: '组织变量尚未初始化' };
    const sectName = String(statData.主角.宗门 || '').trim();
    if (!sectName || /^(无|散修|暂无宗门|暂无势力)$/.test(sectName)) {
      return { ok: false, code: 'NO_SECT', message: '当前角色尚未加入或创建组织' };
    }
    if (!isStandardRole(inferOrganizationType(statData), getSystemRole(statData), sectName)) {
      return { ok: false, code: 'NON_STANDARD_ROLE', message: '当前职位不在当前组织的标准职位白名单中，无法结算职责产业' };
    }
    const month = parseWorldMonth(worldTime || statData.世界?.当前时间);
    if (!month) return { ok: false, code: 'INVALID_WORLD_TIME', message: '当前世界时间缺少可识别的数字月份或二十四节气，无法进行月度结算' };
    if (month.conflict) return { ok: false, code: 'WORLD_TIME_CONFLICT', message: `时间历法冲突：${month.numericMonth}月与${month.solarTerm}不对应，已拒绝结算` };
    const perMonth = monthlyIncome(statData);
    if (!perMonth) return { ok: false, code: 'NO_INCOME', message: '当前职位没有可结算的正常产业' };
    const previous = lastIncomeMonth(statData, sectName);
    if (previous != null && month.index <= previous) {
      return { ok: false, code: 'ALREADY_SETTLED', message: `${month.token}及之前的产业收益已经结算` };
    }
    const months = previous == null ? 1 : Math.min(MAX_INCOME_MONTHS, month.index - previous);
    const amount = perMonth * months;
    const next = deepClone(statData);
    next.宗门.建设资金 = constructionFundBalance(next) + amount;
    const breakdown = monthlyIncomeBreakdown(statData);
    appendFundLedger(next, {
      时间: month.token,
      类型: '产业收益',
      来源: breakdown.map(item => `${item.building} Lv.${item.level} +${item.amount * months}`).join('、'),
      金额: amount,
    });
    const prefix = `fund:lastMonth:${sectName}:`;
    const records = ensureSettlementList(next).filter(item => !item.startsWith(prefix));
    records.push(`${prefix}${month.index}`);
    next.宗门._结算记录 = trimSettlementRecords(records);
    return {
      ok: true,
      data: next,
      months,
      perMonth,
      amount,
      fundBalance: next.宗门.建设资金,
      breakdown,
      receipt: `结算${months}个月产业收益${amount}下品灵石，建设资金现为${next.宗门.建设资金}`,
    };
  }

  function applyMonthlySettlement(statData, worldTime) {
    const month = parseWorldMonth(worldTime || statData?.世界?.当前时间);
    if (!month) return { ok: false, code: 'INVALID_WORLD_TIME', message: '当前世界时间缺少可识别的数字月份或二十四节气，无法进行月度结算' };
    if (month.conflict) return { ok: false, code: 'WORLD_TIME_CONFLICT', message: `时间历法冲突：${month.numericMonth}月与${month.solarTerm}不对应，已拒绝结算` };
    const next = deepClone(statData);
    const baselineChanged = normalizeOrganizationBaseline(next);
    const personnelChanged = baselineChanged ? false : normalizePersonnelArchitecture(next);
    const income = applyMonthlyIncome(next, worldTime);
    const incomeChanged = income.ok;
    const incomeData = incomeChanged ? income.data : next;
    const recruitment = applyMonthlyRecruitment(incomeData, month);
    const changed = baselineChanged || personnelChanged || incomeChanged || recruitment.changed;
    return {
      ok: changed || income.code === 'NO_INCOME' || income.code === 'ALREADY_SETTLED',
      changed,
      data: incomeData,
      months: incomeChanged ? income.months : 0,
      amount: incomeChanged ? income.amount : 0,
      recruited: recruitment.recruited,
      message: [
        incomeChanged ? income.receipt : '',
        recruitment.changed ? `弟子驻地自动招收${recruitment.recruited}名外门弟子` : '',
      ].filter(Boolean).join('；') || income.message,
    };
  }

  function parseFields(body) {
    const fields = {};
    String(body || '').split(/\r?\n/).forEach((line) => {
      const match = line.match(/^\s*([^:：]+)\s*[:：]\s*(.*?)\s*$/);
      if (match) fields[match[1].trim()] = match[2].trim();
    });
    return fields;
  }

  function parseTaggedEvents(text) {
    const source = String(text || '');
    const relations = [];
    const relationRegex = /<SectRelationEvent>([\s\S]*?)<\/SectRelationEvent>/gi;
    let match;
    while ((match = relationRegex.exec(source))) {
      const fields = parseFields(match[1]);
      const pair = String(fields.势力 || '').split(/\s*↔\s*/);
      fields.势力A = pair[0] || '';
      fields.势力B = pair[1] || '';
      relations.push(fields);
    }
    return { fame: [], relations };
  }

  function ensureSettlementList(statData) {
    if (!statData.宗门 || typeof statData.宗门 !== 'object') statData.宗门 = {};
    if (!Array.isArray(statData.宗门._结算记录)) statData.宗门._结算记录 = [];
    statData.宗门._结算记录 = trimSettlementRecords(statData.宗门._结算记录);
    return statData.宗门._结算记录;
  }

  function markSettlement(statData, id) {
    const list = ensureSettlementList(statData);
    if (list.includes(id)) return false;
    list.push(id);
    statData.宗门._结算记录 = trimSettlementRecords(list);
    return true;
  }

  function settleTaggedEvents(statData, text, messageId) {
    if (!statData || typeof statData !== 'object') return { ok: false, code: 'NO_DATA', message: '缺少变量数据' };
    const next = deepClone(statData);
    const events = parseTaggedEvents(text);
    const results = [];
    const sectName = String(next.主角?.宗门 || '').trim();
    ensureSettlementList(next);

    if (!next.宗门关系 || typeof next.宗门关系 !== 'object' || Array.isArray(next.宗门关系)) next.宗门关系 = {};
    events.relations.forEach((event, index) => {
      const key = canonicalRelationKey(event.势力A, event.势力B);
      const id = `${messageId}|relation|${index}|${hashText(JSON.stringify(event))}`;
      if (!key || next.宗门._结算记录.includes(id)) return;
      if (!event.事件) return;
      const delta = calculateRelationDelta(event);
      if (!delta) return;
      const current = clamp(next.宗门关系[key]?.数值 || 0, -100, 100);
      const value = clamp(current + delta, -100, 100);
      next.宗门关系[key] = { 数值: value, 原因: event.事件 };
      markSettlement(next, id);
      results.push({ type: 'relation', id, key, event, delta, value });
    });

    const relationEntries = Object.entries(next.宗门关系);
    if (relationEntries.length > 8) next.宗门关系 = Object.fromEntries(relationEntries.slice(-8));

    return { ok: true, data: next, changed: results.length > 0, results, events };
  }

  function getRuntimeMvu() {
    try {
      if (typeof Mvu !== 'undefined') return Mvu;
      if (typeof window !== 'undefined' && window.Mvu) return window.Mvu;
      if (typeof parent !== 'undefined' && parent.window?.Mvu) return parent.window.Mvu;
    } catch (_) {}
    return null;
  }

  async function constructAt(options) {
    const messageId = String(options?.messageId || '').trim();
    const buildingId = String(options?.buildingId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入经过最新楼层校验的messageId' };
    const transactionKey = `sect:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有宗门建设事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) {
      return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    }
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = applyConstruction(fullData.stat_data, buildingId, options?.worldTime);
      if (!result.ok) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId });
      const written = verify?.stat_data?.宗门?.建筑?.[result.building];
      if (constructionFundBalance(verify?.stat_data) !== result.balance || Number(written?.等级) !== result.targetLevel) {
        return { ok: false, code: 'VERIFY_FAILED', message: '宗门建设写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function updateCustomFeatureAt(options) {
    const messageId = String(options?.messageId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入经过最新楼层校验的messageId' };
    const transactionKey = `sect:feature:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有特色建筑编辑事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = applyCustomFeature(fullData.stat_data, options?.name, options?.purpose);
      if (!result.ok) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId })?.stat_data?.宗门?.自建档案;
      if (verify?.特色建筑 !== result.feature.name || verify?.特色能力 !== result.feature.purpose) {
        return { ok: false, code: 'VERIFY_FAILED', message: '特色建筑写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function updateCustomFoundationAt(options) {
    const messageId = String(options?.messageId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入经过最新楼层校验的messageId' };
    const transactionKey = `sect:foundation:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有组织根基编辑事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = applyCustomFoundation(fullData.stat_data, options?.foundation);
      if (!result.ok) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId })?.stat_data?.宗门?.自建档案 || {};
      if (!Object.entries(result.foundation).every(([key, value]) => verify[key] === value)) {
        return { ok: false, code: 'VERIFY_FAILED', message: '组织根基写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function updateCustomLeaderTitleAt(options) {
    const messageId = String(options?.messageId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入经过最新楼层校验的messageId' };
    const transactionKey = `sect:title:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有组织称谓编辑事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = applyCustomLeaderTitle(fullData.stat_data, options?.title);
      if (!result.ok) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId })?.stat_data?.宗门;
      if (verify?.职位 !== result.systemRole || String(verify?.显示职位 || '') !== String(options?.title || '').trim()) {
        return { ok: false, code: 'VERIFY_FAILED', message: '组织称谓写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function contributeAt(options) {
    const messageId = String(options?.messageId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入经过最新楼层校验的messageId' };
    const transactionKey = `sect:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有宗门资金事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) {
      return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    }
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = applyContribution(fullData.stat_data, options?.amount, options?.grade);
      if (!result.ok) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (
        personalStoneBalance(verify?.stat_data, result.grade) !== result.personalBalance
        || constructionFundBalance(verify?.stat_data) !== result.fundBalance
      ) {
        return { ok: false, code: 'VERIFY_FAILED', message: '个人注资写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function settleIncomeAt(options) {
    const messageId = String(options?.messageId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入经过最新楼层校验的messageId' };
    const transactionKey = `sect:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有宗门资金事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) {
      return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    }
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = applyMonthlySettlement(fullData.stat_data, options?.worldTime);
      if (!result.ok) return result;
      if (!result.changed) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (result.changed && !verify?.stat_data) {
        return { ok: false, code: 'VERIFY_FAILED', message: '月度结算写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function settleTextAt(options) {
    const messageId = String(options?.messageId || '').trim();
    const text = String(options?.text || '');
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入messageId' };
    const transactionKey = `sect:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层已有宗门事务正在执行' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) {
      return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    }
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const result = settleTaggedEvents(fullData.stat_data, text, messageId);
      if (!result.ok || !result.changed) return result;
      const nextFull = deepClone(fullData);
      nextFull.stat_data = result.data;
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId });
      const settled = new Set(verify?.stat_data?.宗门?._结算记录 || []);
      if (result.results.some(item => !settled.has(item.id))) {
        return { ok: false, code: 'VERIFY_FAILED', message: '组织事件写回后校验失败，请刷新变量后重试' };
      }
      return result;
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  function getLatestAssistantMessage() {
    try {
      if (typeof getLastMessageId !== 'function' || typeof getChatMessages !== 'function') return null;
      const messageId = Number(getLastMessageId());
      if (!Number.isFinite(messageId)) return null;
      const message = getChatMessages(messageId)?.[0];
      if (!message || message.role !== 'assistant') return null;
      return { messageId: String(messageId), text: String(message.message || '') };
    } catch (_) {
      return null;
    }
  }

  async function autoSettleLatestMessage() {
    const latest = getLatestAssistantMessage();
    if (!latest || !/<Sect(?:Fame|Relation)Event>/i.test(latest.text)) {
      return { ok: true, changed: false, skipped: true };
    }
    return settleTextAt(latest);
  }

  async function autoSettleMonthlyAtLatestMessage() {
    const latest = getLatestAssistantMessage();
    if (!latest) return { ok: true, changed: false, skipped: true };
    return settleIncomeAt({ messageId: latest.messageId });
  }

  async function normalizeBaselineAt(options) {
    const messageId = String(options?.messageId || '').trim();
    if (!messageId) return { ok: false, code: 'MESSAGE_ID_REQUIRED', message: '必须传入messageId' };
    const transactionKey = `sect:baseline:${messageId}`;
    if (activeTransactions.has(transactionKey)) return { ok: false, code: 'BUSY', message: '该楼层正在修复组织基准' };
    const runtime = getRuntimeMvu();
    if (!runtime?.getMvuData || !runtime?.replaceMvuData) {
      return { ok: false, code: 'MVU_UNAVAILABLE', message: '当前环境缺少MVU读写能力' };
    }
    activeTransactions.add(transactionKey);
    try {
      const fullData = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!fullData?.stat_data) return { ok: false, code: 'NO_STAT_DATA', message: '目标楼层没有stat_data' };
      const nextFull = deepClone(fullData);
      const changed = normalizeOrganizationBaseline(nextFull.stat_data);
      if (!changed) return { ok: true, changed: false };
      await runtime.replaceMvuData(nextFull, { type: 'message', message_id: messageId });
      const verify = runtime.getMvuData({ type: 'message', message_id: messageId });
      if (!verify?.stat_data) return { ok: false, code: 'VERIFY_FAILED', message: '组织基准写回后校验失败' };
      return { ok: true, changed: true, data: verify.stat_data };
    } finally {
      activeTransactions.delete(transactionKey);
    }
  }

  async function normalizeLatestBaseline() {
    const latest = getLatestAssistantMessage();
    if (!latest) return { ok: true, changed: false, skipped: true };
    return normalizeBaselineAt({ messageId: latest.messageId });
  }

  function installAutoSettlement() {
    const runtime = getRuntimeMvu();
    if (typeof eventOn !== 'function') return false;
    // MVU对象可能晚于本脚本加载，但其完成事件名是稳定的公开契约。
    // 直接预订阅事件，避免轮询，也不会错过首楼变量解析完成时刻。
    const updateEndedEvent = runtime?.events?.VARIABLE_UPDATE_ENDED || MVU_VARIABLE_UPDATE_ENDED_EVENT;
    try {
      root?.__DAOYUAN_SECT_EVENT_LISTENER__?.stop?.();
    } catch (_) {}
    const listener = eventOn(updateEndedEvent, () => {
      normalizeLatestBaseline()
        .catch(error => console.warn('[道渊宗门系统] 组织基准修复失败', error))
        .then(() => autoSettleLatestMessage())
        .catch(error => console.warn('[道渊宗门系统] 组织事件自动结算失败', error))
        .then(() => autoSettleMonthlyAtLatestMessage())
        .catch(error => console.warn('[道渊宗门系统] 月度结算失败', error));
    });
    if (root) root.__DAOYUAN_SECT_EVENT_LISTENER__ = listener;
    return true;
  }

  function installFacilityPromptInjection() {
    if (
      typeof injectPrompts !== 'function'
      || typeof uninjectPrompts !== 'function'
      || typeof eventOn !== 'function'
      || typeof tavern_events === 'undefined'
      || !tavern_events.GENERATION_AFTER_COMMANDS
    ) return false;
    const promptId = 'daoyuan-sect-context-v06';
    try {
      root?.__DAOYUAN_SECT_PROMPT_LISTENER__?.stop?.();
      uninjectPrompts([promptId]);
    } catch (_) {}
    const listener = eventOn(tavern_events.GENERATION_AFTER_COMMANDS, (type, _option, dryRun) => {
      try {
        uninjectPrompts([promptId]);
        if (dryRun || ['quiet', 'impersonate'].includes(String(type))) return;
        const statData = getLatestStatData();
        const content = buildFacilityPrompt(statData);
        if (!content) return;
        injectPrompts([{
          id: promptId,
          position: 'in_chat',
          depth: 1,
          role: 'system',
          content,
          should_scan: false,
        }], { once: false });
      } catch (error) {
        console.warn('[道渊宗门系统] 设施摘要注入失败', error);
      }
    });
    if (root) root.__DAOYUAN_SECT_PROMPT_LISTENER__ = listener;
    return true;
  }

  const api = Object.freeze({
    version: VERSION,
    buildings: BUILDINGS,
    organizationBuildings: ORGANIZATION_BUILDINGS,
    roleCatalogs: ROLE_CATALOGS,
    fixedOrganizationRoleCatalogs: FIXED_ORGANIZATION_ROLE_CATALOGS,
    inferOrganizationType,
    getBuildingCatalog,
    getRoleCatalog,
    isStandardRole,
    inferSelfBuiltLeaderTitle,
    getSystemRole,
    getRoleDisplayTitle,
    isImportantRole,
    roleCapabilities,
    hasProjectPermission,
    formatSpiritStones,
    fameTier,
    relationTier,
    calculateFameDelta,
    calculateRelationDelta,
    canonicalRelationKey,
    constructionCost,
    constructionFundBalance,
    personalStoneBalance,
    personalStonePortfolio,
    validateConstruction,
    applyConstruction,
    validateCustomFeature,
    applyCustomFeature,
    validateCustomFoundation,
    applyCustomFoundation,
    validateCustomLeaderTitle,
    applyCustomLeaderTitle,
    validateContribution,
    applyContribution,
    monthlyIncomeBreakdown,
    monthlyIncome,
    monthlyRecruitmentPreview,
    buildFacilityPrompt,
    facilityPromptRelevant,
    parseWorldMonth,
    applyMonthlyIncome,
    applyMonthlyRecruitment,
    applyMonthlySettlement,
    normalizeOrganizationBaseline,
    normalizePersonnelArchitecture,
    parseTaggedEvents,
    settleTaggedEvents,
    constructionLevelCap,
    constructAt,
    updateCustomFeatureAt,
    updateCustomFoundationAt,
    updateCustomLeaderTitleAt,
    contributeAt,
    settleIncomeAt,
    settleTextAt,
    autoSettleLatestMessage,
    autoSettleMonthlyAtLatestMessage,
    normalizeBaselineAt,
    normalizeLatestBaseline,
    installAutoSettlement,
  });

  try {
    if (typeof window !== 'undefined') {
      const host = window.parent || window;
      host.__DAOYUAN_SECT__ = api;
      host.__道渊宗门系统脚本_loaded__ = true;
      const autoSettlement = installAutoSettlement();
      const facilityPrompt = installFacilityPromptInjection();
      console.log(`[道渊宗门系统] 核心框架 V${VERSION} 已加载（事件结算：${autoSettlement ? '已启用' : '待运行时能力'}；宗门上下文：${facilityPrompt ? '已启用' : '待运行时能力'}）`);
    }
  } catch (_) {}

  return api;
});
