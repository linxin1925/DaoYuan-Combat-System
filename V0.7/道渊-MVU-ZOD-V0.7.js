import { registerMvuSchema } from 'https://testingcf.jsdelivr.net/gh/StageDog/tavern_resource/dist/util/mvu_zod.js';

const 战力来源Schema = z.object({
  获得依据: z.string().prefault(''),
  品阶: z.string().prefault('凡阶'),
  本源: z.string().prefault(''),
  效果类型: z.string().prefault('强攻杀伐'),
  熟练度: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
  状态: z.string().prefault('生效'),
}).catch({}).prefault({});

const 功法Schema = z.object({
  类型: z.string().prefault('未知'),
  本源: z.string().prefault(''),
  品阶: z.string().prefault('凡'),
  效果类型: z.string().prefault('强攻杀伐'),
  主维: z.string().prefault(''),
  辅维: z.array(z.coerce.string()).catch([]).prefault([]).transform(data => data.slice(0, 2)),
  特效: z.string().prefault('无'),
  境界: z.string().prefault('未入门'),
  熟练度: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
  描述: z.string().prefault(''),
  技能: z.record(
    z.string().describe('技能名'),
    z.object({
      类型: z.enum(['攻击', '防御', '辅助']).catch('攻击').prefault('攻击'),
      描述: z.string().prefault(''),
    }).catch({}).prefault({})
  ).prefault({}),
}).catch({}).prefault({});

const 器物Schema = z.object({
  等级: z.string().prefault('未知'),
  类型: z.string().prefault('未知'),
  本源: z.string().prefault(''),
  品阶: z.string().prefault('凡'),
  主维: z.string().prefault(''),
  辅维: z.array(z.coerce.string()).catch([]).prefault([]).transform(data => data.slice(0, 2)),
  特效: z.string().prefault('无'),
  祭炼度: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
  损耗度: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
  状态: z.string().prefault('正常'),
  描述: z.string().prefault(''),
}).catch({}).prefault({});

export const Schema = z.object({
  世界: z.object({
    当前时间: z.string().prefault('未知'),
    当前地点: z.string().prefault('未知'),
    游戏难度: z.enum(['简单', '普通', '困难']).catch('普通').prefault('普通'),
    危机程度: z.string().prefault('无'),
    遭遇冷却: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 15))).prefault(0),
  }).catch({}).prefault({}),

  战斗: z.object({
    当前轮次: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
  }).catch({}).prefault({ 当前轮次: 0 }),

  主角: z.object({
    姓名: z.string().prefault('未知'),
    性别: z.string().prefault('未知'),
    容貌: z.string().prefault('未知'),
    身形: z.string().prefault('未知'),
    衣着: z.string().prefault('未知'),
    境界: z.string().prefault('凡人（DC:0）'),
    宗门: z.string().prefault('无'),
    宗门贡献: z.coerce.number().catch(0).prefault(0),
    极品灵石: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
    上品灵石: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
    中品灵石: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
    下品灵石: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
    所在界: z.enum(['玄天界', '仙界']).catch('玄天界').prefault('玄天界'),
    生命: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
    精血: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
    灵力: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
    修为: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
    神识: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
    道心: z.coerce.number().catch(50).transform(v => (isNaN(v) ? 50 : _.clamp(v, 0, 100))).prefault(50),
    神念: z.string().prefault('无'),
    气运: z.record(
      z.string().describe('气运名'),
      z.object({
        类型: z.coerce.string().prefault('被动'),
        效果: z.coerce.string().prefault(''),
        使用状态: z.coerce.string().prefault('常驻'),
        压制状态: z.coerce.string().prefault('正常'),
      })
    ).prefault({}),
    灵根: z.string().prefault('未知'),
    状态: z.string().prefault('无异常'),
    炼丹: z.object({
      阶级: z.string().catch('未入门').prefault('未入门'),
      熟练度: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      成功率: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      次数: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : v)).prefault(0),
    }).catch({}).prefault({}),
    炼器: z.object({
      阶级: z.string().catch('未入门').prefault('未入门'),
      熟练度: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      成功率: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      次数: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : v)).prefault(0),
    }).catch({}).prefault({}),
    储物袋: z.record(
      z.string().describe('物品名'),
      z.object({
        描述: z.string().prefault(''),
        数量: z.coerce.number().catch(1).prefault(1),
      })
    ).prefault({})
     .transform(data => _.pickBy(data, ({ 数量 }) => 数量 > 0)),
    功法: z.record(z.string().describe('功法名'), 功法Schema).prefault({}),
    器物: z.record(z.string().describe('器物名'), 器物Schema).prefault({}),
  }).catch({}).prefault({}),

  宗门: z.object({
    来源: z.enum(['无', '世界书', '自建']).catch('无').prefault('无'),
    类型: z.enum(['无', '宗门', '仙朝', '商会', '地下组织', '妖族势力']).catch('无').prefault('无'),
    职位: z.string().prefault('无'),
    显示职位: z.string().catch('').prefault(''),
    个人声望: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
    天下声望: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
    建设资金: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
    现状: z.string().prefault('未加入宗门或势力'),
    最近建设: z.string().prefault(''),
    资金流水: z.array(z.object({
      时间: z.string().prefault('时间未载明'),
      类型: z.enum(['个人注资', '产业收益', '建设支出']).catch('个人注资').prefault('个人注资'),
      来源: z.string().prefault('未载明'),
      金额: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.trunc(v))).prefault(0),
      余额: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
    })).catch([]).prefault([]).transform(data => data.slice(-10)),
    _结算记录: z.array(z.coerce.string()).catch([]).prefault([])
      .transform(data => data.slice(-20)),
    人员架构: z.object({
      最高负责人: z.object({
        姓名: z.string().prefault(''),
        职位: z.string().prefault(''),
        状态: z.enum(['在任', '暂代', '闭关', '失踪', '被囚', '重伤']).catch('在任').prefault('在任'),
      }).catch({}).prefault({}),
      核心成员: z.record(
        z.string().describe('成员姓名'),
        z.object({
          职位: z.string().prefault(''),
          状态: z.enum(['在任', '暂代', '闭关', '失踪', '被囚', '重伤']).catch('在任').prefault('在任'),
        }),
      ).catch({}).prefault({}).transform(data => Object.fromEntries(Object.entries(data).slice(-24))),
    }).catch({}).prefault({}),
    自建档案: z.object({
      理念: z.string().prefault(''),
      所在地域: z.string().prefault(''),
      主要驻地: z.string().prefault(''),
      总人数: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
      弟子人数: z.object({
        外门: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
        内门: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, Math.floor(v)))).prefault(0),
      }).catch({}).prefault({}),
      灵脉品级: z.string().prefault(''),
      特色建筑: z.string().prefault(''),
      特色能力: z.string().prefault(''),
    }).optional(),
    建筑: z.record(
      z.string().describe('建筑名称'),
      z.object({
        等级: z.coerce.number().catch(1).transform(v => (isNaN(v) ? 1 : _.clamp(Math.floor(v), 1, 5))).prefault(1),
        状态: z.enum(['正常', '受损', '封闭', '被毁']).catch('正常').prefault('正常'),
      })
    ).catch({}).prefault({}),
  }).catch({}).prefault({}),

  宗门关系: z.record(
    z.string().describe('规范化组织对：组织A↔组织B'),
    z.object({
      数值: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, -100, 100))).prefault(0),
      原因: z.string().prefault(''),
    })
  ).catch({}).prefault({})
   .transform(data => _(data).entries().takeRight(8).fromPairs().value()),

  道侣: z.record(
    z.string().describe('道侣姓名'),
    z.object({
      性别: z.string().prefault('未知'),
      种族: z.string().prefault('人族'),
      状态: z.string().prefault('正常'),
      境界: z.string().prefault('未知'),
      亲密: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      生命: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      灵力: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      修为: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      道心: z.coerce.number().catch(50).transform(v => (isNaN(v) ? 50 : _.clamp(v, 0, 100))).prefault(50),
      性格: z.string().prefault('未知'),
      外观: z.string().prefault('未知'),
      身高: z.coerce.string().prefault('未知'),
      背景: z.string().prefault(''),
      神通: z.string().prefault('无'),
      心声: z.string().prefault('无'),
    })
  ).catch({}).prefault({}),

  灵宠: z.record(
    z.string().describe('灵宠姓名'),
    z.object({
      性别: z.string().prefault('未知'),
      种族: z.string().prefault('未知'),
      境界: z.string().prefault('未知'),
      生命: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      灵力: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      修为: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      亲密度: z.coerce.number().catch(50).transform(v => (isNaN(v) ? 50 : _.clamp(v, 0, 100))).prefault(50),
      性格: z.string().prefault('未知'),
      容貌外观: z.string().prefault('未知'),
      神通: z.string().prefault('无'),
      状态: z.string().prefault('正常'),
      心声: z.string().prefault('无'),
    })
  ).catch({}).prefault({}),

  妖兽: z.record(
    z.string().describe('妖兽名称'),
    z.object({
      本体: z.string().prefault('未知妖兽'),
      灵智: z.string().prefault('无'),
      境界: z.string().prefault('未知'),
      生命: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : Math.max(0, v))).prefault(100),
      灵力: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : Math.max(0, v))).prefault(0),
      状态: z.string().prefault('正常'),
      行为模式: z.string().prefault('领地守卫'),
      敌对状态: z.string().prefault('敌对'),
      描述: z.string().prefault(''),
      战利品: z.array(z.string()).prefault([]),
      血脉: z.record(z.string(), 战力来源Schema).prefault({}),
      体质: z.record(z.string(), 战力来源Schema).prefault({}),
      天赋: z.record(z.string(), 战力来源Schema).prefault({}),
      神通: z.record(z.string(), 战力来源Schema).prefault({}),
    }).catch({}).prefault({})
  ).catch({}).prefault({}),

  人物: z.record(
    z.string().describe('NPC姓名'),
    z.object({
      性别: z.string().prefault('未知'),
      头衔: z.string().prefault(''),
      境界: z.string().prefault('未知'),
      好感: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      关系阶段: z.string().prefault('陌生'),
      生命: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      灵力: z.coerce.number().catch(100).transform(v => (isNaN(v) ? 100 : _.clamp(v, 0, 100))).prefault(100),
      修为: z.coerce.number().catch(0).transform(v => (isNaN(v) ? 0 : _.clamp(v, 0, 100))).prefault(0),
      道心: z.coerce.number().catch(50).transform(v => (isNaN(v) ? 50 : _.clamp(v, 0, 100))).prefault(50),
      性格: z.string().prefault('未知'),
      描述: z.string().prefault(''),
      战力变更: z.object({
        新增: z.record(z.string(), 战力来源Schema).prefault({}),
        禁用: z.record(z.string(), z.object({ 状态: z.string().prefault('禁用'), 原因: z.string().prefault('') }).catch({}).prefault({})).prefault({}),
      }).catch({}).prefault({}),
    })
  ).catch({}).prefault({}),

  机遇: z.record(
    z.string().describe('任务名'),
    z.object({
      难度: z.string().prefault('未知'),
      目标: z.string().prefault(''),
      机缘: z.string().prefault(''),
      引言: z.string().prefault(''),
    })
  ).catch({}).prefault({})
   .transform(data => _(data).entries().takeRight(20).fromPairs().value()),

  $器灵台词: z.array(z.string()).prefault([]),
});

$(() => {
  registerMvuSchema(Schema);
});
