import { defineStore } from 'pinia';
import { ref } from 'vue';
import _ from 'lodash';

/**
 * 《道渊》v5.1 的 MVU 状态栏 store。
 *
 * 该卡 `schema` 字段是占位字符串 `"没有用别管这个"`，没有 zod schema，
 * 因此**不能**使用 `defineMvuDataStore`（它要求传入 z.ZodObject）。
 *
 * 这里改为：
 * 1. 通过 `Mvu.getMvuData` 一次性拉取楼层 MVU 数据；
 * 2. 监听 `Mvu.events.VARIABLE_UPDATE_ENDED` 刷新本地副本；
 * 3. 暴露的 `data` 是 deep clone（klona-friendly）后的纯 JS 对象，
 *    Vue 模板里可直接当 reactive 用，但禁止直接改后写回（需要写回时用 `Mvu.setMvuVariable`/`Mvu.replaceMvuData`）。
 */

// stat_data 子结构类型（按 MVU变量结构.md 中观察到的字段约定）
export interface 世界 {
  当前时间: string;
  当前地点: string;
  危机程度: string;
  遭遇冷却?: number;
}

export interface 气运详情 {
  类型: string;
  效果: string;
  使用状态: string;
  剩余次数: string | number;
  压制状态: string;
}

export interface 技能子面板 {
  阶级: string;
  熟练度: number;
  成功率: number;
  次数: number;
}

export interface 功法详情 {
  类型: string;
  境界: string;
  熟练度: number;
  描述: string;
  五维?: 五维;
  技能?: Record<string, { 类型: '攻击' | '防御' | '辅助' | string; 描述?: string }>;
}

export interface 五维值 {
  基础: number;
  加成来源: Record<string, number>;
  合计: number;
}

export interface 五维 {
  攻伐: 五维值;
  御守: 五维值;
  遁速: 五维值;
  神魂: 五维值;
  灵压: 五维值;
}

export interface 主角 {
  姓名?: string;
  性别?: string;
  容貌?: string;
  身形?: string;
  衣着?: string;
  境界: string;
  宗门: string;
  宗门贡献: number;
  极品灵石: number;
  上品灵石: number;
  中品灵石: number;
  下品灵石: number;
  所在界: string;
  生命: number;
  精血: number;
  灵力: number;
  修为: number;
  神识: number;
  道心: number;
  神念: string;
  灵根: string;
  状态: string;
  气运: Record<string, 气运详情>;
  炼丹: 技能子面板;
  炼器: 技能子面板;
  储物袋: Record<string, unknown>;
  功法: Record<string, 功法详情>;
  器物: Record<string, unknown>;
  五维?: 五维;
}

export interface NPC {
  性别?: string;
  头衔: string;
  境界: string;
  好感: number;
  关系阶段: string;
  生命: number;
  灵力: number;
  修为: number;
  道心: number;
  性格: string;
  描述: string;
  五维?: 五维;
}

/** 无灵智或低灵智的野生战斗单位。它们与人物共用五维计算，
 * 但不拥有好感、关系阶段、宗门等人际字段。 */
export interface 妖兽 {
  本体?: string;
  灵智?: '无' | '低' | '开智' | string;
  境界: string;
  生命: number;
  灵力?: number;
  状态?: string;
  行为模式?: string;
  敌对状态?: string;
  描述?: string;
  战利品?: string[];
  血脉?: Record<string, unknown>;
  体质?: Record<string, unknown>;
  天赋?: Record<string, unknown>;
  神通?: Record<string, unknown>;
  五维?: 五维;
}

export interface 机遇条目 {
  难度: string;
  目标: string;
  机缘: string;
  引言: string;
}

export interface 宗门自建档案 {
  理念: string;
  所在地域: string;
  主要驻地: string;
  总人数: number;
  灵脉品级: string;
  特色建筑: string;
  特色能力: string;
}

export interface 宗门建筑 {
  等级: number;
  状态: '正常' | '受损' | '封闭' | '被毁' | string;
}

export interface 宗门资金流水 {
  时间: string;
  类型: '个人注资' | '产业收益' | '建设支出' | string;
  来源: string;
  金额: number;
  余额: number;
}

export interface 宗门人员 {
  职位: string;
  状态: '在任' | '暂代' | '闭关' | '失踪' | '被囚' | '重伤' | string;
}

export interface 宗门人员架构 {
  最高负责人: {
    姓名: string;
    职位: string;
    状态: '在任' | '暂代' | '闭关' | '失踪' | '被囚' | '重伤' | string;
  };
  核心成员: Record<string, 宗门人员>;
}

/** V0.5宗门域：固定资料留在事实索引，MVU只保存动态状态。 */
export interface 宗门Info {
  来源: '无' | '世界书' | '自建' | string;
  类型: '无' | '宗门' | '仙朝' | '商会' | '地下组织' | '妖族势力' | string;
  职位: string;
  显示职位?: string;
  个人声望: number;
  天下声望: number;
  建设资金: number;
  现状: string;
  最近建设: string;
  资金流水?: 宗门资金流水[];
  _结算记录?: string[];
  人员架构?: 宗门人员架构;
  自建档案?: 宗门自建档案;
  建筑: Record<string, 宗门建筑>;
}

export interface 宗门关系Info {
  数值: number;
  原因: string;
}

export interface StatData {
  世界: 世界;
  主角: 主角;
  宗门?: 宗门Info;
  宗门关系?: Record<string, 宗门关系Info>;
  道侣: Record<string, unknown>;
  灵宠: Record<string, unknown>;
  人物: Record<string, NPC>;
  妖兽: Record<string, 妖兽>;
  机遇: Record<string, 机遇条目>;
  $器灵台词: string[];
}

export const useDataStore = defineStore('daoyuan', () => {
  const messageId = getCurrentMessageId();
  const data = ref<StatData | null>(null);
  const lastUpdated = ref<number>(Date.now());

  /** 本楼层变量更新状态：success=vs上一层AI有变化, failed=无变化(没更新), idle=无上一层对比基准 */
  const updateStatus = ref<'success' | 'failed' | 'idle'>('idle');

  /** 强制更新项的单独对比：true=已更新, false=和上一层相同(未更新), null=无对比基准 */
  const mandatoryUpdates = ref<{ 器灵台词: boolean | null }>({
    器灵台词: null,
  });

  function refresh() {
    const mvuData = Mvu.getMvuData({ type: 'message', message_id: messageId });
    const stat = _.get(mvuData, 'stat_data');
    if (stat) {
      data.value = _.cloneDeep(stat) as StatData;
      lastUpdated.value = Date.now();
    }
  }

  /** 对比本楼层与上一层 AI 楼层(N-2)的 stat_data 判断整体和强制项更新状态 */
  function checkUpdateStatus() {
    try {
      const prevId = Number(messageId) - 2;
      if (!Number.isFinite(prevId) || prevId < 0) {
        updateStatus.value = 'idle';
        mandatoryUpdates.value = { 器灵台词: null };
        return;
      }
      const cur = _.get(Mvu.getMvuData({ type: 'message', message_id: messageId }), 'stat_data');
      const prev = _.get(Mvu.getMvuData({ type: 'message', message_id: String(prevId) }), 'stat_data');
      if (!cur || !prev) {
        updateStatus.value = 'idle';
        mandatoryUpdates.value = { 器灵台词: null };
        return;
      }
      updateStatus.value = _.isEqual(cur, prev) ? 'failed' : 'success';
      mandatoryUpdates.value = {
        器灵台词: !_.isEqual(_.get(cur, '$器灵台词'), _.get(prev, '$器灵台词')),
      };
    } catch { /* ignore */ }
  }

  refresh();
  checkUpdateStatus();

  eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, () => {
    refresh();
    checkUpdateStatus();
  });

  return { data, lastUpdated, updateStatus, mandatoryUpdates, refresh };
});
