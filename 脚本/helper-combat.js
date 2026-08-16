// ============================================================
// 道渊战斗系统 · 战斗计算脚本 V0.6
// 挂载: Mvu.events.VARIABLE_UPDATE_ENDED + tavern_events.GENERATION_AFTER_COMMANDS
// ============================================================
// 职责:
//   1. 读取主角/人物的境界、功法、器物等战力来源定性数据
//   2. 查数值映射表算五维（攻伐/御守/遁速/神魂/灵压），写回 stat_data
//   3. 人物无功法时兜底从世界书条目读战力来源
//   4. [V0.6] 战斗预结算注入模块:
//      a. 算派生值（命中加值/防御DC/伤害基础/有效护甲/先攻/灵压差/境界压制判定）
//      b. 为所有合法攻击方向生成确定性结算票据，AI只选择并抄录，不参与计算
//      c. 同轮全部结果只输出一个 CombatRound 标签；HP仍由额外变量模型写回
//      d. 暴露 window.__DAOYUAN_COMBAT_DEBUG__ 监控接口
//
// 参考: CP2077 02-战斗辅助脚本（_buildReport+injectPrompts+_genPool）
// ============================================================

(function () {
    'use strict';

    // resolveHostFn —— 获取酒馆助手API（同创世回廊模式）
    function resolveHostFn(name) {
        try {
            if (typeof window !== 'undefined' && window[name]) return window[name];
            if (typeof parent !== 'undefined' && parent.window && parent.window[name]) return parent.window[name];
        } catch(e) {}
        return null;
    }

    const getLorebookEntries = resolveHostFn('getLorebookEntries');
    const getChatMessages = (() => {
        const direct = resolveHostFn('getChatMessages');
        if (typeof direct === 'function') return direct;
        const helper = resolveHostFn('TavernHelper');
        return typeof helper?.getChatMessages === 'function'
            ? helper.getChatMessages.bind(helper)
            : null;
    })();

    // ====== 数值映射表（与 数值映射表.ts 同步，改时两处都改） ======
    // ⚠️ 搜 数值映射表 同步

    const 境界基础值表 = {
        '凡人': 0,
        炼气一层:1,炼气二层:2,炼气三层:3,炼气四层:4,炼气五层:5,
        炼气六层:6,炼气七层:7,炼气八层:8,炼气九层:9,炼气十层:10,
        筑基初期:25,筑基中期:28,筑基后期:31,筑基圆满:34,
        金丹初期:49,金丹中期:52,金丹后期:55,金丹圆满:58,
        元婴初期:73,元婴中期:76,元婴后期:79,元婴圆满:82,
        化神初期:97,化神中期:100,化神后期:103,化神圆满:106,
        炼虚初期:121,炼虚中期:124,炼虚后期:127,炼虚圆满:130,
        合体初期:145,合体中期:148,合体后期:151,合体圆满:154,
        大乘初期:169,大乘中期:172,大乘后期:175,大乘圆满:178,
        渡劫:182,
        真仙初期:217,真仙中期:220,真仙后期:223,真仙圆满:226,
        金仙初期:241,金仙中期:244,金仙后期:247,金仙圆满:250,
        玄仙初期:265,玄仙中期:268,玄仙后期:271,玄仙圆满:274,
        仙帝初期:289,仙帝中期:292,仙帝后期:295,仙帝圆满:298,
        半步超脱:666,
        超脱:999,
    };

    const 品阶上限表 = { 凡阶: 1, 黄阶: 3, 玄阶: 10, 地阶: 28, 天阶: 80 };

    const 本源权重表 = [
        { 大类:'五行元素',具体:'金',主维:'攻伐',权重:0.75,辅:[] },
        { 大类:'五行元素',具体:'木',主维:'御守',权重:0.75,辅:['神魂'] },
        { 大类:'五行元素',具体:'水',主维:'御守',权重:0.70,辅:['遁速'] },
        { 大类:'五行元素',具体:'火',主维:'攻伐',权重:0.80,辅:['遁速'] },
        { 大类:'五行元素',具体:'土',主维:'御守',权重:0.80,辅:[] },
        { 大类:'异种能量',具体:'风',主维:'遁速',权重:0.75,辅:['攻伐'] },
        { 大类:'异种能量',具体:'雷',主维:'攻伐',权重:0.70,辅:['神魂'] },
        { 大类:'异种能量',具体:'冰',主维:'御守',权重:0.80,辅:['攻伐'] },
        { 大类:'异种能量',具体:'毒',主维:'攻伐',权重:0.80,辅:[] },
        { 大类:'异种能量',具体:'暗',主维:'神魂',权重:0.70,辅:['灵压'] },
        { 大类:'异种能量',具体:'光',主维:'神魂',权重:0.80,辅:[] },
        { 大类:'异种能量',具体:'星辰',主维:'灵压',权重:0.70,辅:['攻伐','御守','遁速','神魂'] },
        { 大类:'概念法则',具体:'空间',主维:'遁速',权重:0.70,辅:['攻伐'] },
        { 大类:'概念法则',具体:'时间',主维:'遁速',权重:0.80,辅:[] },
        { 大类:'概念法则',具体:'轮回',主维:'神魂',权重:0.80,辅:[] },
        { 大类:'概念法则',具体:'杀戮',主维:'攻伐',权重:0.70,辅:['灵压'] },
        { 大类:'概念法则',具体:'命运',主维:'神魂',权重:0.80,辅:[] },
        { 大类:'概念法则',具体:'因果',主维:'攻伐',权重:0.80,辅:[] },
        { 大类:'概念法则',具体:'力量',主维:'攻伐',权重:0.70,辅:['御守'] },
        { 大类:'概念法则',具体:'幻',主维:'神魂',权重:0.75,辅:[] },
        { 大类:'形态模仿',具体:'龙',主维:'攻伐',权重:0.60,辅:['御守'] },
        { 大类:'形态模仿',具体:'凤',主维:'攻伐',权重:0.60,辅:['神魂'] },
        { 大类:'形态模仿',具体:'鲲鹏',主维:'遁速',权重:0.80,辅:[] },
        { 大类:'形态模仿',具体:'走兽',主维:'攻伐',权重:0.65,辅:['御守','遁速'] },
        { 大类:'形态模仿',具体:'猛禽',主维:'遁速',权重:0.75,辅:['攻伐'] },
        { 大类:'形态模仿',具体:'鳞甲',主维:'御守',权重:0.75,辅:['攻伐'] },
        { 大类:'形态模仿',具体:'两栖',主维:'御守',权重:0.65,辅:['遁速','神魂'] },
        { 大类:'形态模仿',具体:'虫豸',主维:'遁速',权重:0.70,辅:['攻伐','神魂'] },
        { 大类:'形态模仿',具体:'水族',主维:'御守',权重:0.70,辅:['遁速'] },
        { 大类:'形态模仿',具体:'妖植',主维:'御守',权重:0.75,辅:['灵压'] },
        { 大类:'形态模仿',具体:'海啸',主维:'攻伐',权重:0.60,辅:['灵压'] },
        { 大类:'形态模仿',具体:'火山',主维:'攻伐',权重:0.80,辅:[] },
        { 大类:'形态模仿',具体:'蛇',主维:'灵压',权重:0.70,辅:['攻伐','神魂'] },
    ];

    const 效果类型辅维偏好 = {
        '强攻杀伐':['攻伐','遁速','灵压'],
        '防御守护':['御守','神魂'],
        '身法遁术':['遁速','攻伐'],
        '神魂秘术':['神魂','灵压'],
        '辅助领域':[],
    };

    // 效果类型决定战斗职责主维；本源仅保留功法风格副维。
    const 效果类型主维 = {
        '强攻杀伐':'攻伐',
        '防御守护':'御守',
        '身法遁术':'遁速',
        '神魂秘术':'神魂',
        '辅助领域':'灵压',
    };

    // ====== 工具函数 ======

    function safenum(v, def = 0) { const n = Number(v); return isNaN(n) ? def : n; }

    /** 世界书历史条目可写“天/天阶”；计算前统一为映射表键名。 */
    function 规范品阶(品) {
        const s = String(品 || '').trim();
        return /^[凡黄玄地天]$/.test(s) ? s + '阶' : s;
    }

    function hasChanged(oldVal, newVal) { return !_.isEqual(oldVal, newVal); }

    /** 从境界字符串提取境界标识和DC
     *  例: "七阶大圆满妖圣（合体大圆满）（DC:154）" -> {标识:'合体大圆满', DC:154}
     */
    function parse境界(境界str) {
        if (!境界str) return { 标识: '凡人', DC: 0, raw: '凡人' };
        const raw = String(境界str).trim();
        // 优先匹配括号内的DC
        const dcMatch = raw.match(/DC[:：]\s*(\d+)/);
        const 显式DC = dcMatch ? parseInt(dcMatch[1], 10) : null;
        // 匹配括号内的非DC文本（人族境界对照 或 妖阶）
        const innerMatch = raw.match(/（([^）]*)）/g);
        let 标识 = '';
        if (innerMatch) {
            // 取最后一个不含DC的括号
            for (let i = innerMatch.length - 1; i >= 0; i--) {
                const m = innerMatch[i];
                if (!/DC/i.test(m)) {
                    标识 = m.replace(/[（）]/g, '').trim();
                    break;
                }
            }
        }
        if (!标识) 标识 = raw.replace(/（.*?）/g, '').trim();
        // 别名映射：统一"大圆满"→"圆满"等
        标识 = 标识.replace(/大圆满/g, '圆满').replace(/大圆满/g, '圆满');
        // 无小境界后缀时默认补"初期"（如"元婴期"→"元婴初期"）
        if (标识 && !/初期|中期|后期|圆满|层$/.test(标识) && !/^(凡人|渡劫|半步超脱|超脱)$/.test(标识)) {
            标识 = 标识 + '初期';
        }
        // UID 122 是标准境界 DC 的唯一权威：标准境界一律按表取值，文本中的
        // 错配 DC 不得覆盖。仅对表外特殊境界保留显式 DC。
        const 标准DC = 境界基础值表[标识];
        const DC = 标准DC ?? 显式DC ?? 0;
        return { 标识, DC, raw, 显式DC, DC已校正: 显式DC != null && 标准DC != null && 显式DC !== 标准DC };
    }

    /** 从功法/器物对象的类型字段推断效果类型
     *  条目227约定类型字段格式: "品阶-属性-类型" 如 "天阶-雷系强攻杀伐"
     *  或规范化后的 "效果类型" 独立字段
     */
    function 推断效果类型(item) {
        if (!item) return '强攻杀伐';
        // 优先用独立字段
        if (item.效果类型) return item.效果类型;
        if (item.类型 && typeof item.类型 === 'string') {
            for (const e of Object.keys(效果类型辅维偏好)) {
                if (item.类型.includes(e)) return e;
            }
            const 器物类型映射 = {
                攻伐:'强攻杀伐', 防御:'防御守护', 遁行:'身法遁术',
                神魂:'神魂秘术', 威压:'辅助领域', 增幅:'辅助领域',
                辅助:'辅助领域', 探察:'辅助领域', 聚灵:'辅助领域',
            };
            if (器物类型映射[item.类型]) return 器物类型映射[item.类型];
        }
        return '强攻杀伐';
    }

    /** 查找本源权重配置 */
    function find本源(ben源文本) {
        if (!ben源文本) return null;
        const s = String(ben源文本).trim();
        // 格式: "五行-火" / "异种-冰" / "形态-蛇" / "概念-空间"
        const parts = s.split('-');
        let 具体 = parts.slice(1).join('-');
        let 大类 = parts[0];
        // 野生妖兽可写具体物种；统一折算到有限的形态原型，避免每种野兽都要单独建表。
        if (大类 === '形态') {
            const 形态别名 = {
                狼:'走兽', 狐:'走兽', 猿:'走兽', 虎:'走兽', 熊:'走兽', 豹:'走兽',
                鹰:'猛禽', 隼:'猛禽', 鸟:'猛禽', 蛟:'鳞甲', 鳄:'鳞甲', 蜥蜴:'鳞甲',
                蝾螈:'两栖', 蛙:'两栖', 蟾蜍:'两栖', 蛛:'虫豸', 蝎:'虫豸', 蜈蚣:'虫豸',
                鱼:'水族', 龟:'水族', 藤:'妖植', 花:'妖植', 树:'妖植',
            };
            const 命中别名 = Object.entries(形态别名).find(([别名]) => 具体.includes(别名));
            具体 = 命中别名 ? 命中别名[1] : 具体;
        }
        // 别名映射: 数值映射表中用的是"五行元素"等
        const 大类别名 = { '五行': '五行元素', '异种': '异种能量', '概念': '概念法则', '形态': '形态模仿' };
        大类 = 大类别名[大类] || 大类;
        return 本源权重表.find(b => b.大类 === 大类 && b.具体 === 具体) || null;
    }

    /** 从旧格式"类型"字段解析本源和品阶
     *  例: "天阶-火系强攻杀伐" -> { 品阶:"天阶", 本源:"五行-火", 效果类型:"强攻杀伐" }
     *       "天阶-雷系强攻杀伐" -> { 品阶:"天阶", 本源:"异种-雷", 效果类型:"强攻杀伐" }
     *       "地阶-木系辅助领域" -> { 品阶:"地阶", 本源:"五行-木", 效果类型:"辅助领域" }
     */
    const 属性本源映射 = {
        '金': '五行-金','木': '五行-木','水': '五行-水','火': '五行-火','土': '五行-土',
        '阳': '五行-火','阴': '异种-冰','雷': '异种-雷','风': '异种-风',
        '冰': '异种-冰','毒': '异种-毒','暗': '异种-暗','光': '异种-光',
        '星': '异种-星辰','幻': '概念-幻',
        '空间': '概念-空间','时间': '概念-时间','轮回': '概念-轮回',
        '杀戮': '概念-杀戮','命运': '概念-命运','因果': '概念-因果','力量': '概念-力量',
        '龙': '形态-龙','凤': '形态-凤','蛇': '形态-蛇',
        '血': '概念-杀戮','魂': '概念-轮回','尸': '概念-轮回',
        '鬼': '概念-杀戮','邪': '概念-杀戮','魔': '概念-杀戮',
    };
    function 从类型字段解析(类型str) {
        if (!类型str || typeof 类型str !== 'string') return null;
        // 匹配: "品阶-XX系效果类型" 或 "品阶-XX系"
        const m = 类型str.match(/^(凡阶|黄阶|玄阶|地阶|天阶)\s*-\s*(.+)$/);
        if (!m) return null;
        const 品阶 = m[1];
        const 后半 = m[2];
        // 从后半匹配效果类型
        let 效果类型 = '强攻杀伐';
        for (const e of Object.keys(效果类型辅维偏好)) {
            if (后半.includes(e)) { 效果类型 = e; break; }
        }
        // 从后半匹配本源属性
        let 本源 = '';
        for (const [关键字, 映射] of Object.entries(属性本源映射)) {
            if (后半.includes(关键字)) { 本源 = 映射; break; }
        }
        // 兜底：如果找不到具体属性但包含大类名，直接构造本源
        if (!本源) {
            const 大类映射 = {
                '五行': '五行-火', '异种': '异种-暗', '概念': '概念-力量',
                '形态': '形态-龙',
            };
            for (const [kw, src] of Object.entries(大类映射)) {
                if (类型str.includes(kw)) { 本源 = src; break; }
            }
        }
        if (!本源) return null;
        return { 品阶, 本源, 效果类型 };
    }

    /** 取实际辅维 */
    function 取辅维(ben源, 效果类型) {
        const 偏好 = 效果类型辅维偏好[效果类型] || [];
        return (ben源.辅 || []).filter(d => 偏好.includes(d)).slice(0, 2);
    }

    function 辅维权重(辅维列表, dim) {
        if (!辅维列表.includes(dim)) return 0;
        return 辅维列表.length === 1 ? 0.12 : 0.10;
    }

    // ====== 核心算式（与 数值映射表.ts 同步）======

    /**
     * 算单来源的某维加成
     * 算式: 品阶上限 × (熟练度/100) × 权重
     */
    function 算单来源加成(品, 熟, 本, 效, dim) {
        const 上限 = 品阶上限表[品] || 0;
        if (上限 <= 0) return 0;
        if (!本) return 0;
        const 职责主维 = 效果类型主维[效] || 本.主维;
        let 权重 = 0;
        if (职责主维 === dim) {
            权重 = 本.权重;
        } else if (本.主维 !== 职责主维 && 本.主维 === dim) {
            权重 = 0.12;
        } else {
            const 辅维 = 取辅维(本, 效).filter(d => d !== 职责主维 && d !== 本.主维);
            权重 = 辅维权重(辅维, dim);
        }
        // 熟练度加成：即使熟练度0也有品阶基础加成(30%)，线性增长到上限
        const 熟练系数 = 0.3 + 0.7 * (熟 / 100);
        return Math.round(上限 * 熟练系数 * 权重);
    }

    /** 算完整五维 */
    function 算完整五维(基础总值, 来源列表) {
        const result = {
            攻伐: { 基础: 基础总值, 加成来源: {}, 合计: 基础总值 },
            御守: { 基础: 基础总值, 加成来源: {}, 合计: 基础总值 },
            遁速: { 基础: 基础总值, 加成来源: {}, 合计: 基础总值 },
            神魂: { 基础: 基础总值, 加成来源: {}, 合计: 基础总值 },
            灵压: { 基础: 基础总值, 加成来源: {}, 合计: 基础总值 },
        };
        const 维度 = ['攻伐','御守','遁速','神魂','灵压'];
        for (const src of 来源列表) {
            const 本 = src.本;
            if (!本) continue;
            for (const dim of 维度) {
                const 加 = 算单来源加成(src.品, src.熟, 本, src.效, dim);
                if (加 > 0) {
                    result[dim].加成来源[src.名] = (result[dim].加成来源[src.名] || 0) + 加;
                }
            }
        }
        for (const dim of 维度) {
            const s = result[dim];
            s.合计 = s.基础 + Object.values(s.加成来源).reduce((a, b) => a + b, 0);
        }
        return result;
    }

    // ====== 提取战力来源 ======

    /**
     * 从主角/人物数据中提取战力来源列表
     * @returns {Array<{名,品,熟,本,效}>}
     */
    const 器物等级DC门槛 = {
        法器:1, 法宝:25, 古宝:49,
        通天灵宝:73, 仿制灵宝:73,
        先天灵宝:97,
        仙器胚:145, 仙器胚子:145, 伪仙器:145,
        仙器:169,
    };

    function 器物当前可用(item, 当前DC) {
        const 状态 = String(item?.状态 || '');
        if (/不可用|已损毁|被毁|封印|失效/.test(状态)) return false;
        if (当前DC == null) return true;
        const 等级 = String(item?.等级 || '').split('/')[0].trim();
        const 门槛 = 器物等级DC门槛[等级];
        return 门槛 == null || 当前DC >= 门槛;
    }

    function 提取主角战力来源(角色数据, 当前DC = null) {
        const 来源 = [];
        const 容器定义 = [
            ['功法', 角色数据.功法, '熟练度', 50], ['器物', 角色数据.器物, '祭炼度', 50],
            ['血脉', 角色数据.血脉, '熟练度', 100], ['体质', 角色数据.体质, '熟练度', 100],
            ['天赋', 角色数据.天赋, '熟练度', 100], ['神通', 角色数据.神通, '熟练度', 100],
        ];
        for (const [类别, 容器, 熟练字段, 默认熟练] of 容器定义) {
            if (!容器 || typeof 容器 !== 'object') continue;
            for (const [名, item] of Object.entries(容器)) {
                if (!item || typeof item !== 'object') continue;
                if (类别 === '器物' && !器物当前可用(item, 当前DC)) continue;
                let 品 = 规范品阶(item.品阶) || null;
                let 本 = find本源(item.本源 || '');
                let 效 = 推断效果类型(item);
                if (!本 && item.类型) {
                    const 兜底 = 从类型字段解析(String(item.类型));
                    if (兜底) { 品 = 品 || 兜底.品阶; 本 = find本源(兜底.本源); 效 = 兜底.效果类型; }
                }
                const 熟 = safenum(item[熟练字段], 默认熟练);
                if (本) 来源.push({ 名:类别 + ':' + 名, 品:品 || '黄阶', 熟, 本, 效 });
            }
        }
        return 来源;
    }

    /** 从世界书条目的战力来源YAML中提取(用于人物NPC) */
    function 提取人物战力来源(人物条目Content) {
        // 人物条目content已经是规范化YAML，这里解析战力来源段
        const 来源 = [];
        if (!人物条目Content || typeof 人物条目Content !== 'string') return 来源;
        // 找战力来源段: - 名称: XXX \n 本源: XXX 等
        // 简化: 按条目结构解析，每项来源标注品阶/本源/主维/熟练度
        const 来源段 = 人物条目Content.split('战力来源:')[1];
        if (!来源段) return 来源;
        // 提取每个 - 名称: 开头的条目
        const items = 来源段.split(/\n\s*-\s*名称:/).slice(1);
        for (const itemStr of items) {
            const lines = itemStr.split('\n');
            const 名 = lines[0].trim();
            let 品 = '黄阶', 源文本 = '', 效 = '强攻杀伐', 熟 = 50;
            for (const line of lines) {
                const m源 = line.match(/本源:\s*(.+)/);
                if (m源) 源文本 = m源[1].trim();
                const m品 = line.match(/品阶:\s*(.+)/);
                if (m品) 品 = 规范品阶(m品[1]);
                const m效 = line.match(/效果类型:\s*(.+)/);
                if (m效) 效 = m效[1].trim();
                const m熟 = line.match(/熟练度:\s*(\d+)/);
                if (m熟) 熟 = parseInt(m熟[1], 10);
                const m祭 = line.match(/祭炼度:\s*(\d+)/);
                if (m祭) 熟 = parseInt(m祭[1], 10);
            }
            const 本 = find本源(源文本);
            if (本) 来源.push({ 名, 品, 熟, 本, 效 });
        }
        return 来源;
    }

    /** NPC 的后天战力只从战力变更读取；世界书固有来源不要求 AI 重复写入变量。
     * 新增项必须具备剧情获得依据和完整可计算字段，格式不完整的项直接忽略。 */
    function 提取后天战力来源(角色数据, 人物名) {
        const 来源 = [];
        const 新增 = 角色数据?.战力变更?.新增;
        if (!新增 || typeof 新增 !== 'object' || Array.isArray(新增)) return 来源;
        for (const [名, item] of Object.entries(新增)) {
            if (!item || typeof item !== 'object' || item.状态 === '失效') continue;
            if (!item.获得依据 || !item.品阶 || !item.本源 || !item.效果类型) {
                console.warn('[战斗计算] 人物 "' + 人物名 + '" 后天战力 "' + 名 + '" 缺少获得依据或计算字段，未计入五维');
                continue;
            }
            const 本 = find本源(item.本源);
            if (!本) {
                console.warn('[战斗计算] 人物 "' + 人物名 + '" 后天战力 "' + 名 + '" 本源无效，未计入五维');
                continue;
            }
            来源.push({ 名:'后天:' + 名, 品:规范品阶(item.品阶), 熟:safenum(item.熟练度, 0), 本, 效:item.效果类型 });
        }
        return 来源;
    }

    /** 世界书固有来源可由禁用表暂时排除；禁用表不删除底档，便于封印/损毁后恢复。 */
    function 取禁用战力名(角色数据) {
        const 禁用 = 角色数据?.战力变更?.禁用;
        if (!禁用 || typeof 禁用 !== 'object' || Array.isArray(禁用)) return new Set();
        return new Set(Object.entries(禁用)
            .filter(([, item]) => item === true || (item && typeof item === 'object' && item.状态 !== '恢复'))
            .map(([名]) => 名));
    }

    /** 当前事件内的来源缓存供战斗伤害骰读取，避免把世界书底档再复制进 stat_data。 */
    const 战力来源缓存 = new WeakMap();

    // ====== 主处理 ======

    let isProcessing = false;

    /**
     * 开局创建页运行在第0条消息，此时 MVU 可能尚未生成 stat_data，直接同步难度会静默失败。
     * 首次变量更新完成后再读取第0条消息，并在后续更新中持续锁定开局选择，避免额外模型改回默认值。
     */
    async function 锁定开局难度(statData) {
        if (!getChatMessages) return;
        try {
            const messages = await getChatMessages('0', { include_swipes: false });
            const opening = messages?.[0]?.message || '';
            const match = opening.match(/\[仙缘已定\s*-\s*(简单|普通|困难)模式\]/);
            if (!match) return;
            if (!statData.世界 || typeof statData.世界 !== 'object') statData.世界 = {};
            if (statData.世界.游戏难度 !== match[1]) {
                statData.世界.游戏难度 = match[1];
                console.log('[战斗计算] 游戏难度已按开局选择锁定为:', match[1]);
            }
        } catch (e) {
            console.warn('[战斗计算] 读取开局难度失败:', e.message);
        }
    }

    async function handleCombatCalculation(rawVariables, rawVariablesBefore) {
        if (isProcessing) { console.log('[战斗计算] 防重入拦截'); return; }
        isProcessing = true;

        try {
            const statData = rawVariables?.stat_data;
            if (!statData) return;
            _enforceCombatRoundGate(statData, rawVariablesBefore?.stat_data);
            await 锁定开局难度(statData);
            // 新聊天的战斗协议：妖兽拥有独立集合，不再混入人物记录。
            if (!statData.妖兽 || typeof statData.妖兽 !== 'object' || Array.isArray(statData.妖兽)) statData.妖兽 = {};

            主角计算(statData);
            await 人物计算(statData);
            // [V0.3] 五维算完后，算派生值+injectPrompts注入战斗数据块给下一轮AI
            // 兜底注入：生成前刷新（GENERATION_AFTER_COMMANDS）已注入本轮技能票据时，这里不再覆盖
            _injectCombatPanel(statData, { trigger: '变量状态', 兜底注入: true });

        } catch (e) {
            console.error('[战斗计算] 异常:', e);
        } finally {
            isProcessing = false;
        }
    }

    function 主角计算(statData) {
        const 主角 = statData.主角;
        if (!主角) return;

        const 境界数据 = parse境界(主角.境界);
        const 基础值 = 境界基础值表[境界数据.标识] || 0;

        const 战力来源 = 提取主角战力来源(主角, 境界数据.DC);
        战力来源缓存.set(主角, 战力来源);
        const 五维 = 算完整五维(基础值, 战力来源);

        console.log('[战斗计算] 主角:', 主角.姓名, '境界:', 主角.境界, '标识:', 境界数据.标识, '基础:', 基础值);
        for (const [名, item] of Object.entries(主角.功法 || {})) {
            console.log('[战斗计算]   功法:', 名, '类型:', item.类型, '熟练度:', item.熟练度);
        }
        console.log('[战斗计算]   战力来源数量:', 战力来源.length, '攻伐合计:', 五维.攻伐.合计);

        // 只在实际变化时写入
        if (!主角.五维 || hasChanged(主角.五维, 五维)) {
            主角.五维 = 五维;
            console.log('[战斗计算] 主角五维已写入 (基础' + 基础值 + ', ' + 战力来源.length + '来源)');
        }
    }

    /** 覆盖更新后重Roll会继承旧楼层五维；签票前同步刷新玩家攻击侧。 */
    function _refreshPlayerCombatStats(statData) {
        if (!statData?.主角) return false;
        主角计算(statData);
        return true;
    }

    async function 人物计算(statData) {
        // 道侣本就是从人物移过去的，结构与人物一致（共一份数据，不会同时出现），
        // 因此道侣也走同一套五维计算逻辑。
        // 世界书是人物/道侣的固有战力底档；一次读取后供本轮所有角色匹配。
        let 世界书条目 = [];
        if (getLorebookEntries) {
            try {
                // 当前测试包的内嵌世界书为 V0.6；无版本名仅用于兼容旧导入。
                for (const 世界书名 of ['道渊-战斗世界书 V0.6', '道渊-战斗世界书']) {
                    try {
                        世界书条目 = await getLorebookEntries(世界书名) || [];
                        if (世界书条目.length) break;
                    } catch (_) {}
                }
            } catch(e) { console.log('[战斗计算] getLorebookEntries失败:', e.message); }
        }
        const 取世界书来源 = (名) => {
            const personEntry = 世界书条目.find(e => {
                const k = e.keys || e.key || [];
                return k.includes(名) || e.comment === 名;
            });
            return personEntry?.content ? 提取人物战力来源(personEntry.content) : [];
        };

        for (const [角色类型, 角色] of [['人物', statData.人物], ['道侣', statData.道侣], ['妖兽', statData.妖兽]]) {
        if (!角色 || typeof 角色 !== 'object') continue;
        const 人物 = 角色;
        for (const [名, charData] of Object.entries(人物)) {
            if (!charData || typeof charData !== 'object') continue;
            if (Array.isArray(charData)) continue;

            const 境界数据 = parse境界(charData.境界);
            const 基础值 = 境界基础值表[境界数据.标识] || 0;

            let 战力来源;
            if (角色类型 === '妖兽') {
                战力来源 = 提取主角战力来源(charData);
            } else {
                const 禁用名 = 取禁用战力名(charData);
                const 固有来源 = 取世界书来源(名).filter(src => !禁用名.has(src.名));
                const 后天来源 = 提取后天战力来源(charData, 名);
                战力来源 = 固有来源.concat(后天来源);
                if (固有来源.length) console.log('[战斗计算] 人物 "' + 名 + '" 世界书固有来源:' + 固有来源.length + '，后天来源:' + 后天来源.length);
            }
            // 最终兜底：人物给基础功法；野生妖兽给基础血脉，避免被误算成人族修士。
            if (战力来源.length === 0) {
                const 默认品阶 = 基础值 <= 10 ? '凡阶' : 基础值 <= 24 ? '黄阶' : 基础值 <= 58 ? '玄阶' : 基础值 <= 139 ? '地阶' : '天阶';
                const 是妖兽 = 角色类型 === '妖兽';
                战力来源 = [{ 名:是妖兽 ? '基础妖兽血脉(脚本兜底)' : '基础功法(脚本兜底)', 品:默认品阶, 熟:是妖兽 ? 100 : 30, 本:是妖兽 ? find本源('形态-走兽') : 本源权重表[0], 效:'强攻杀伐' }];
                console.log('[战斗计算] ' + 角色类型 + ' "' + 名 + '" 脚本兜底：默认' + 默认品阶 + (是妖兽 ? '血脉' : '功法'));
            }

            战力来源缓存.set(charData, 战力来源);

const 五维 = 算完整五维(基础值, 战力来源);

            if (!charData.五维 || hasChanged(charData.五维, 五维)) {
                charData.五维 = 五维;
                console.log('[战斗计算] ' + 角色类型 + ' "' + 名 + '" 五维已写入 (基础' + 基础值 + ', ' + 战力来源.length + '来源)');
            }
        }
        }
    }

    // 注入扩展提示词(可选: 当前战斗中角色的五维摘要)
    function updateExtensionPrompt(statData) {
        const 主角 = statData.主角;
        if (!主角?.五维) return;
        const w = 主角.五维;
        const text = [
            `【当前五维】攻伐${w.攻伐.合计} 御守${w.御守.合计} 遁速${w.遁速.合计} 神魂${w.神魂.合计} 灵压${w.灵压.合计}`,
            `【境界】${主角.境界 || '凡人'}`,
        ].join(' | ');
        try {
            SillyTavern?.getContext()?.setExtensionPrompt?.('combatStatus', text, 0, 0);
        } catch (e) {
            // setExtensionPrompt 可能不可用，静默
        }
    }

    // ==========================================
    // [V0.6] 战斗预结算注入模块
    // 算派生值与候选票据 + injectPrompts 给下一轮AI；派生值不写回stat_data
    // ==========================================
    const COMBAT_INJECT_ID = 'daoyuan-combat-panel-v03';
    let _combatInjected = false;
    // 玩家技能 buff 跨轮状态（脚本内存持久；剩余轮数，0=无）：防御=被攻击减伤，辅助=下次攻击增幅
    let _combatBuffs = { 防御: 0, 辅助: 0 };
    let _pendingCombatGate = null;
    const _generationBuffSnapshots = new Map();
    const COMBAT_AUTONOMY_COMMAND = '「AI自主裁决·后果自负」';

    function _buildCombatAutonomyTicket() {
        return [
            '=== 道渊战斗AI自主裁决票据（脚本签发）===',
            `玩家已在最新用户消息中发送精确协议“${COMBAT_AUTONOMY_COMMAND}”，确认接受包括主角死亡在内的一切合理后果。此票据仅对本次普通正式生成有效。`,
            '【裁决依据】直接依据当前剧情上下文、世界书规则以及已注入的完整<status_current_variables>（即当前stat_data）进行裁决；其中已有主角状态、功法技能、气运、器物资源、人物、道侣、灵宠、妖兽与战斗状态，禁止重复索要、杜撰或忽略这些数据。',
            '【代打目的·强制】玩家触发本协议，就是要求AI接管当前敌对遭遇并通过战斗解决已经存在的敌人。本轮必须优先完整演绎并结清这场战斗，不得把协议解释为观察、尾随、交涉、绕行、避战或普通剧情推进，也不得沿用用户消息中与代打目的冲突的后续剧情安排。战斗结束后才可按实际结果继续极短收尾。',
            '【敌人识别·强制】开战前必须严格依据当前stat_data中的敌对状态、现场已经发生的攻击/追杀/围猎/威胁行为及既有剧情事实判断真正敌人。只对确认的敌人进行代打；中立、友方、同伴、仅仅在场或尚未表现敌意的对象不得因为本协议而被强行列为敌人。不得凭空创造敌人、篡改立场或为了满足战斗而让中立者无因袭击。若客观上没有任何可确认敌人，必须明确保持非战斗，不得伪造胜负。',
            '【气运必须参与】必须逐项读取并纳入stat_data.主角.气运中的全部气运。常驻/被动气运始终按原文生效；自动或条件型气运一旦战况满足原文条件就必须触发；主动型气运由AI在自主裁决中结合战术需要自行决定发动，不要求玩家另行点名。不得因为气运数量多、效果强或玩家未逐项声明而忽略。气运只按各自原文范围发挥，不得删减，也不得扩写原文没有的能力。',
            '【自主判断】根据当前stat_data与剧情事实自行判断谁敌谁友、谁实际在场、谁会参战，以及各方能力、动机、资源和环境，再演绎完整结果；不要输出核对清单。',
            '【无主角保护】主角身份本身不额外提供命中、免伤、幸存或胜利加成，但主角已有气运的全部明确效果必须正常参与裁决。综合气运后若仍然敌强我弱、资源不足或战术失败，必须允许主角落败、重伤、被俘、逃亡失败乃至生命归零并真实死亡；不得为维持剧情而强行让敌人降智、放水、错失杀机或让同伴凭空救场。',
            '【合理性边界】同样不得为了“证明会死”而无因处死主角。胜、负、伤、逃、俘、死都必须由当前事实与本轮事件支持；用户只能决定尝试，不能指定结果。',
            '【输出边界】本票据只供生成前内部裁决，不得在回复中复制、展示、摘要或渲染。正文只按当前预设原本的叙事格式生成；禁止输出CombatRound、票据ID、敌情/结算/NPC行动等机器分段、DC/公式/血条数据，禁止创造任何新的自主裁决标签。',
            '本轮由此AI自主裁决票据替代确定性数值票据与CombatRound门禁；不要沿用、补造或重算旧票据。额外变量模型必须按普通正文已明确发生的生命、灵力、伤势、状态、死亡及同伴结果如实更新，不得因对象是主角而拒绝死亡写回。',
            '本票据不延续到下一轮、继续生成、重Roll、删除楼层后的重建或其他聊天楼层。',
        ].join('\n');
    }

    function _hasCombatAutonomyCommand(userMessage) {
        return String(userMessage || '').includes(COMBAT_AUTONOMY_COMMAND);
    }

    function _injectCombatSkipPrompt(statData, sourceMessageId) {
        _pendingCombatGate = null;
        if (_combatInjected && typeof uninjectPrompts === 'function') uninjectPrompts([COMBAT_INJECT_ID]);
        if (typeof injectPrompts !== 'function') return false;
        injectPrompts([{ id: COMBAT_INJECT_ID, position: 'in_chat', depth: _getCombatInjectDepth(), role: 'system', content: _buildCombatAutonomyTicket(statData, sourceMessageId), should_scan: false }], { once: false });
        _combatInjected = true;
        try {
            (window.parent || window).__DAOYUAN_COMBAT_SKIP_DEBUG__ = { ts: Date.now(), action: 'consumed', sourceMessageId: String(sourceMessageId) };
        } catch (e) {}
        console.warn('[道渊战斗V0.6] AI自主裁决票据已签发：本次普通生成由AI依据现有能力与真实风险裁决');
        return true;
    }

    /** seed 伪随机骰子池（仿CP2077 _genPool），避免Math.random导致每轮结果不稳定 */
    function _genD20Pool(seed, count) {
        const pool = [];
        for (let i = 1; i <= count; i++) {
            let h = 0; const s = seed + ':d20:' + i;
            for (let j = 0; j < s.length; j++) h = ((h << 5) - h + s.charCodeAt(j)) | 0;
            pool.push(Math.abs(h) % 20 + 1);
        }
        return pool;
    }

    function _deterministicDie(seed, sides, index = 1) {
        let h = 0;
        const s = `${seed}:d${sides}:${index}`;
        for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
        return Math.abs(h) % sides + 1;
    }

    function _dieSides(label) {
        const match = /^D(\d+)$/i.exec(String(label || 'D4'));
        return match ? Math.max(2, Number(match[1])) : 4;
    }

    /** 品阶 -> 伤害骰子（道渊CoT：凡D4/黄D6/玄D8/地D10/天D12） */
    const 品阶骰子表 = { '凡阶': 'D4', '黄阶': 'D6', '玄阶': 'D8', '地阶': 'D10', '天阶': 'D12' };

    function _normalizeDifficulty(value) {
        return ['简单', '普通', '困难'].includes(value) ? value : '普通';
    }

    function _result(multiplier, execution, label) {
        return { 倍率: multiplier, 处决: execution, 说明: label };
    }

    function _standardHighToLow(gap) {
        if (gap >= 30) return _result(0, true, '绝对压制：合法处决');
        if (gap >= 25) return _result(10, false, '跨境碾压×10');
        if (gap >= 20) return _result(6, false, '跨境重压×6');
        if (gap >= 15) return _result(3, false, '大境界压制×3');
        return _result(1, false, '正常结算×1');
    }

    function _playerHighToLow(gap, difficulty) {
        if (gap >= 15) return _standardHighToLow(gap);
        const tables = {
            简单: [[9,3,'同阶绝对压制×3'],[6,1.5,'同阶明显压制×1.5'],[3,1.25,'同阶小幅优势×1.25']],
            普通: [[9,2.5,'同阶绝对压制×2.5'],[6,1.5,'同阶明显压制×1.5'],[3,1.2,'同阶小幅优势×1.2']],
            困难: [[9,2,'同阶绝对压制×2'],[6,1.25,'同阶明显压制×1.25'],[3,1.1,'同阶小幅优势×1.1']],
        };
        const row = tables[difficulty].find(([threshold]) => gap >= threshold);
        if (row) return _result(row[1], false, row[2]);
        return _result(1, false, '同阶段基准×1');
    }

    function _standardLowToHigh(gap) {
        if (gap >= 15) return _result(0, false, '境界壁垒：伤害为0');
        if (gap >= 10) return _result(0.3, false, '严重压制×0.3');
        if (gap >= 6) return _result(0.7, false, '明显压制×0.7');
        return _result(1, false, '正常结算×1');
    }

    function _playerLowToHigh(gap, difficulty) {
        const tables = {
            简单: [[30,.1,'绝境逆伐×0.1'],[25,.25,'极限逆伐×0.25'],[20,.4,'艰难逆伐×0.4'],[15,.6,'越阶逆伐×0.6'],[9,.7,'同阶绝对受压×0.7'],[6,.8,'同阶明显受压×0.8'],[3,.9,'同阶小幅受压×0.9']],
            普通: [[20,0,'境界壁垒：伤害为0'],[15,.1,'极难破防×0.1'],[9,.3,'同阶绝对受压×0.3'],[6,.5,'同阶明显受压×0.5'],[3,.7,'同阶小幅受压×0.7']],
            困难: [[15,0,'境界壁垒：伤害为0'],[9,.1,'同阶绝对受压×0.1'],[6,.25,'同阶明显受压×0.25'],[3,.4,'同阶小幅受压×0.4']],
        };
        const row = tables[difficulty].find(([threshold]) => gap >= threshold) || [0, 1, '正常结算×1'];
        return _result(row[1], false, row[2]);
    }

    function _enemyHighToPlayer(gap, difficulty) {
        if (difficulty === '简单') {
            if (gap >= 30) return _result(5, false, '致命压制×5（不自动处决）');
            if (gap >= 25) return _result(3, false, '极强压制×3');
            if (gap >= 20) return _result(2, false, '强压制×2');
            if (gap >= 15) return _result(1.5, false, '大境界压制×1.5');
            if (gap >= 9) return _result(1.4, false, '同阶绝对压制×1.4');
            if (gap >= 6) return _result(1.25, false, '同阶明显压制×1.25');
            if (gap >= 3) return _result(1.1, false, '同阶小幅优势×1.1');
        } else if (difficulty === '普通') {
            if (gap >= 30) return _result(0, true, '绝对压制：合法处决');
            if (gap >= 25) return _result(10, false, '跨境碾压×10');
            if (gap >= 20) return _result(6, false, '跨境重压×6');
            if (gap >= 15) return _result(3, false, '大境界压制×3');
            if (gap >= 9) return _result(2, false, '同阶绝对压制×2');
            if (gap >= 6) return _result(1.5, false, '同阶明显压制×1.5');
            if (gap >= 3) return _result(1.25, false, '同阶小幅优势×1.25');
        } else {
            if (gap >= 25) return _result(0, true, '绝对压制：合法处决');
            if (gap >= 20) return _result(10, false, '深渊重压×10');
            if (gap >= 15) return _result(6, false, '严苛压制×6');
            if (gap >= 9) return _result(3, false, '同阶绝对压制×3');
            if (gap >= 6) return _result(2, false, '同阶明显压制×2');
            if (gap >= 3) return _result(1.5, false, '同阶小幅优势×1.5');
        }
        return _result(1, false, '正常结算×1');
    }

    function _enemyLowToPlayer(gap, difficulty) {
        const tables = {
            简单: [[15,0,'境界壁垒：伤害为0'],[10,.2,'越阶绝对受压×0.2'],[9,.3,'同阶绝对受压×0.3'],[6,.5,'同阶明显受压×0.5'],[3,.7,'同阶小幅受压×0.7']],
            普通: [[15,0,'境界壁垒：伤害为0'],[10,.3,'严重压制×0.3'],[9,.4,'同阶绝对受压×0.4'],[6,.7,'同阶明显受压×0.7'],[3,.9,'同阶小幅受压×0.9']],
            困难: [[15,0,'境界壁垒：伤害为0'],[10,.5,'严重压制×0.5'],[9,.7,'同阶绝对受压×0.7'],[6,.85,'同阶明显受压×0.85'],[3,.95,'同阶小幅受压×0.95']],
        };
        const row = tables[difficulty].find(([threshold]) => gap >= threshold);
        return row ? _result(row[1], false, row[2]) : _result(1, false, '同阶段基准×1');
    }

    function _playerToEnemy(playerDC, enemyDC, difficulty) {
        const gap = playerDC - enemyDC;
        return gap >= 0 ? _playerHighToLow(gap, difficulty) : _playerLowToHigh(-gap, difficulty);
    }

    function _enemyToPlayer(enemyDC, playerDC, difficulty) {
        const gap = enemyDC - playerDC;
        return gap >= 0 ? _enemyHighToPlayer(gap, difficulty) : _enemyLowToPlayer(-gap, difficulty);
    }

    /** 取角色功法/器物的最高品阶骰子（攻击方伤害骰按武器/功法品阶）
     *  兼容旧格式：功法.类型="天阶-阳系强攻杀伐" / 器物.等级="法宝" / 新格式 .品阶="天阶"
     */
    const 器物等级映射品阶 = { '法器': '凡阶', '法宝': '玄阶', '古宝': '地阶', '通天灵宝': '天阶', '仙器胚': '天阶', '仙器': '天阶' };
    function _取攻击品阶骰(charData) {
        const 品阶序 = { '凡阶': 0, '黄阶': 1, '玄阶': 2, '地阶': 3, '天阶': 4 };
        let 最高序 = -1;
        let 最高品阶 = '凡阶';
        const 考虑 = (品) => {
            if (品 && 品阶序[品] != null && 品阶序[品] > 最高序) {
                最高序 = 品阶序[品];
                最高品阶 = 品;
            }
        };
        // 已计算角色只能使用本轮已验证来源；禁止绕过五维校验直接读取 AI 写入的功法字段。
        const 已验证来源 = 战力来源缓存.get(charData);
        if (已验证来源) {
            for (const src of 已验证来源) 考虑(src.品);
            return 品阶骰子表[最高品阶] || 'D4';
        }
        // 功法、器物与妖兽的血脉/体质/天赋/神通都可决定攻击品阶骰。
        for (const 容器 of [charData?.功法, charData?.器物, charData?.血脉, charData?.体质, charData?.天赋, charData?.神通]) {
            if (容器 && typeof 容器 === 'object') for (const item of Object.values(容器)) {
                if (!item || typeof item !== 'object') continue;
                let 品 = item.品阶 || null;
                if (!品 && item.类型) {
                    const 兜底 = 从类型字段解析(String(item.类型));
                    if (兜底) 品 = 兜底.品阶;
                }
                if (!品 && item.等级) {
                    品 = 器物等级映射品阶[String(item.等级)] || null;
                }
                if (品) 考虑(品);
            }
        }
        return 品阶骰子表[最高品阶] || 'D4';
    }

    function _roundCombat(value, digits = 2) {
        const factor = 10 ** digits;
        return Math.round((safenum(value, 0) + Number.EPSILON) * factor) / factor;
    }

    function _majorRealm(charData) {
        const raw = parse境界(charData?.境界).标识 || '';
        const realms = ['炼气', '筑基', '金丹', '元婴', '化神', '炼虚', '合体', '大乘', '渡劫', '真仙', '金仙', '玄仙', '仙帝', '超脱', '凡人'];
        return realms.find(realm => raw.includes(realm)) || raw;
    }

    function _collectCombatFortunes(charData) {
        const fortunes = charData?.气运;
        if (!fortunes || typeof fortunes !== 'object' || Array.isArray(fortunes)) return [];
        const result = [];
        for (const [name, item] of Object.entries(fortunes)) {
            if (!item || typeof item !== 'object') continue;
            const effect = String(item.效果 || '').trim();
            const usage = String(item.使用状态 || '常驻').trim();
            const suppression = String(item.压制状态 || '正常').trim();
            if (/冷却|耗尽|失效|封印|禁用|已使用/.test(usage)) continue;
            if (!/^(正常|未压制|无|)$/.test(suppression)) continue;
            result.push({ name, effect, usage, suppression });
        }
        return result;
    }

    /**
     * 只解释世界书已经标准化的战斗关键词，不依据“气运很多/很强”等模糊描述编造倍率。
     * 结果按具体攻击方向生成，供剧情模型直接采用，不写回永久五维。
     */
    function _resolveFortuneModifier(attacker, defender) {
        const sameRealm = Boolean(attacker?.大境界 && defender?.大境界 && attacker.大境界 === defender.大境界);
        const notes = [];
        let attackAdvantage = false;
        let forcedHit = false;
        let damageMultiplier = 1;

        if (sameRealm) {
            for (const fortune of attacker?.气运 || []) {
                const text = `${fortune.name} ${fortune.effect}`;
                if (/同阶无敌/.test(text)) {
                    attackAdvantage = true;
                    damageMultiplier *= 1.5;
                    notes.push(`${fortune.name}（同阶无敌：攻击优势，伤害×1.5）`);
                }
            }
            for (const fortune of defender?.气运 || []) {
                const text = `${fortune.name} ${fortune.effect}`;
                if (/同阶无敌/.test(text)) {
                    damageMultiplier *= 0.67;
                    notes.push(`${fortune.name}（同阶无敌：受伤×0.67）`);
                }
            }
        }

        for (const fortune of attacker?.气运 || []) {
            const text = `${fortune.name} ${fortune.effect}`;
            if (/伤害翻倍/.test(text)) {
                damageMultiplier *= 2;
                notes.push(`${fortune.name}（明确伤害翻倍）`);
            }
            if (/必中/.test(text)) {
                forcedHit = true;
                notes.push(`${fortune.name}（明确必中：覆盖自然1，最低按命中）`);
            }
        }

        return {
            同阶: sameRealm,
            攻击优势: attackAdvantage,
            必中: forcedHit,
            伤害倍率: _roundCombat(damageMultiplier, 4),
            说明: notes.length ? notes.join('；') : '无',
        };
    }

    /** 算单角色战斗面板派生值（不写回stat_data，只返回） */
    function _calcCombatPanel(charData, name) {
        const w = charData?.五维;
        if (!w) return null;
        const 攻伐 = w.攻伐?.合计 ?? 0;
        const 御守 = w.御守?.合计 ?? 0;
        const 遁速 = w.遁速?.合计 ?? 0;
        const 神魂 = w.神魂?.合计 ?? 0;
        const 灵压 = w.灵压?.合计 ?? 0;
        const 境界数据 = parse境界(charData.境界);
        const DC = 境界数据.DC || 0;
        return {
            name,
            境界: charData.境界 || '凡人',
            DC,
            大境界: _majorRealm(charData),
            五维: { 攻伐, 御守, 遁速, 神魂, 灵压 },
            命中加值: Math.round(攻伐 / 5),
            防御DC: Math.floor(御守 / 4) + Math.floor(遁速 / 6),
            伤害基础: _roundCombat(攻伐 * 0.15),
            有效护甲: Math.floor(御守 * 0.15),
            攻击品阶骰: _取攻击品阶骰(charData),
            先攻: 遁速,
            生命: charData.生命 ?? null,
            灵力: charData.灵力 ?? null,
            气运: _collectCombatFortunes(charData),
        };
    }

    /**
     * 识别最新用户消息中的明确交战意图。
     * 不把“能否战斗”等询问当成攻击；否定/撤退语义也不触发。
     */
    function _playerCommandText(message) {
        const text = String(message || '');
        const markers = [
            '以上是用户的本轮输入',
            '以下act是角色行动和台词',
            '\n<act>',
            '\n<scene>',
            '\n<recall>',
        ];
        let end = text.length;
        for (const marker of markers) {
            const index = text.indexOf(marker);
            if (index >= 0 && index < end) end = index;
        }
        return text.slice(0, end).trim();
    }

    function _hasExplicitCombatIntent(message) {
        const text = _playerCommandText(message).replace(/\s+/g, ' ').trim();
        if (!text) return false;
        const intent = /攻击|进攻|出手|动手|迎战|开战|交战|反击|还击|偷袭|突袭|围攻|扑杀|击杀|斩杀|斩向|轰击|射击|刺向|砍向|劈向|压制|镇压|强攻|施展.{0,16}(?:剑诀|刀法|拳法|掌法|神通|法术|术法|攻击性功法|杀招)/g;
        for (const match of text.matchAll(intent)) {
            const before = text.slice(Math.max(0, match.index - 10), match.index);
            if (/(?:不|别|勿|莫|停止|取消|放弃|避免|拒绝|无需|不要|不再|不想|不能|暂不).{0,5}$/.test(before)) continue;
            return true;
        }
        return false;
    }

    /** 只从状态栏生成的精确技能协议解析目标；不猜自然语言、简称、同族或上下文。 */
    function _resolveForcedEnemyNames(statData, userMessage, assistantMessage = '') {
        const forced = new Set();
        _resolveCastSkills(statData, userMessage)
            .filter(skill => skill.目标)
            .forEach(skill => _resolveAttackTargetByName(statData, skill.目标, forced));
        return forced;
    }

    /** 顺序解析状态栏协议：施展「技能名」鈾→攻击「目标名」；无目标技能省略后半段。 */
    function _resolveCastSkills(statData, userMessage) {
        const text = _playerCommandText(userMessage);
        const result = [];
        const 功法 = statData?.主角?.功法;
        const pattern = /施展「([^」\r\n]{1,40})」(?:鈾→攻击「([^」\r\n]{1,80})」)?/g;
        let m;
        while ((m = pattern.exec(text)) !== null) {
            const skillName = m[1].trim();
            let 类型 = '攻击';
            let 功法名 = '';
            if (功法 && typeof 功法 === 'object') {
                for (const [gn, g] of Object.entries(功法)) {
                    const 技能 = g?.技能;
                    if (!技能 || typeof 技能 !== 'object') continue;
                    let hit = false;
                    for (const [sn, sk] of Object.entries(技能)) {
                        if (sn === skillName) {
                            类型 = String(sk?.类型 || '攻击');
                            功法名 = gn;
                            hit = true;
                            break;
                        }
                    }
                    if (hit) break;
                }
            }
            result.push({ 技能名: skillName, 类型, 功法名, 目标: m[2] ? m[2].trim() : '' });
        }
        return result;
    }

    /** 目标名必须与 stat_data 记录键或姓名完全一致。 */
    function _resolveAttackTargetByName(statData, target, forced) {
        const t = String(target || '').trim();
        if (!t) return;
        const scan = (obj) => {
            for (const [key, item] of Object.entries(obj || {})) {
                if (!item || typeof item !== 'object') continue;
                const aliases = [key, item.姓名].map(x => String(x || '').trim()).filter(x => x.length >= 2);
                if (aliases.includes(t)) forced.add(key);
            }
        };
        scan(statData?.人物);
        scan(statData?.道侣);
        scan(statData?.妖兽);
    }

    /** 从精确技能协议解析目标名并入强制目标。 */
    function _resolveAttackTarget(statData, userMessage, forced) {
        _resolveCastSkills(statData, userMessage)
            .filter(skill => skill.目标)
            .forEach(skill => _resolveAttackTargetByName(statData, skill.目标, forced));
    }

    /** 收集参战角色的可用技能列表（招式命名参考，不参与数值）。 */
    function _collectSkillsMap(statData, combatants) {
        const map = {};
        const pushSkills = (名, 功法) => {
            if (!功法 || typeof 功法 !== 'object') return;
            const skills = [];
            for (const [功法名, g] of Object.entries(功法)) {
                for (const [技能名, sk] of Object.entries(g?.技能 || {})) {
                    skills.push({ 名: 技能名, 类型: String(sk?.类型 || '攻击'), 功法: 功法名 });
                }
            }
            if (skills.length) map[名] = skills;
        };
        pushSkills(statData?.主角?.姓名 || '主角', statData?.主角?.功法);
        return map;
    }

    /** 识别参战单位：正式战斗标记为主；当前用户明确攻击已建档敌人时可预先开启本轮票据。 */
    function _identifyCombatants(statData, options = {}) {
        const 强制目标 = options.forcedEnemyNames instanceof Set
            ? options.forcedEnemyNames
            : new Set(options.forcedEnemyNames || []);
        // 只有玩家本轮明确攻击的具名目标才进入脚本敌情；既有交战状态不自动扩张目标。
        const 意图预触发 = options.forceCombat === true && 强制目标.size > 0;
        const 战斗中 = 意图预触发;
        if (!战斗中) return { 战斗中: false, 主角: null, 敌人: [], 友方: [] };
        const 主角 = _calcCombatPanel(statData.主角, statData.主角?.姓名 || '主角');
        // 玩家技能 buff（仅主角）：防御→有效护甲×1.5；辅助→攻伐×1.2（本轮，确定性修正，不写回变量；同类不叠加）
        if (主角 && Array.isArray(options.skillBuff)) {
            for (const b of options.skillBuff) {
                if (b.类型 === '防御') {
                    主角.有效护甲 = Math.floor((主角.有效护甲 || 0) * 1.5);
                } else if (b.类型 === '辅助') {
                    主角.五维.攻伐 = Math.round((主角.五维.攻伐 || 0) * 1.2);
                    主角.命中加值 = Math.round(主角.五维.攻伐 / 5);
                    主角.伤害基础 = _roundCombat(主角.五维.攻伐 * 0.15);
                }
            }
        }
        const 敌人 = [];
        const 扫描 = (obj, 默认敌方 = false) => {
            if (!obj || typeof obj !== 'object') return;
            for (const [n, p] of Object.entries(obj)) {
                if (!p || typeof p !== 'object') continue;
                if (!p.五维 || safenum(p.生命, 1) <= 0) continue;
                const panel = _calcCombatPanel(p, n);
                if (!panel) continue;
                if (强制目标.has(n)) 敌人.push(panel);
            }
        };
        扫描(statData.人物);
        扫描(statData.道侣);
        扫描(statData.妖兽, true);
        return { 战斗中: true, 主角, 敌人, 友方: [], 意图预触发, 强制目标: [...强制目标] };
    }

    function _directionResult(attacker, defender, protagonist, difficulty) {
        if (attacker === protagonist) return _playerToEnemy(attacker.DC, defender.DC, difficulty);
        if (defender === protagonist) return _enemyToPlayer(attacker.DC, defender.DC, difficulty);
        const gap = attacker.DC - defender.DC;
        return gap >= 0 ? _standardHighToLow(gap) : _standardLowToHigh(-gap);
    }

    /** 五维交互：遁速修正命中、神魂差提供有限穿甲、灵压差提供有限伤害倍率。 */
    function _fiveDimensionCombatModifier(attacker, defender) {
        const speedGap = safenum(attacker?.五维?.遁速) - safenum(defender?.五维?.遁速);
        const soulGap = safenum(attacker?.五维?.神魂) - safenum(defender?.五维?.神魂);
        const pressureGap = safenum(attacker?.五维?.灵压) - safenum(defender?.五维?.灵压);
        const speedHit = speedGap >= 20 ? 4 : speedGap >= 10 ? 2 : 0;
        const armorPenetration = Math.min(0.3, Math.max(0, Math.trunc(soulGap / 10) * 0.1));
        const pressureMultiplier = _roundCombat(
            Math.min(1.25, Math.max(0.75, 1 + Math.trunc(pressureGap / 10) * 0.05)),
            2,
        );
        return { speedGap, soulGap, pressureGap, speedHit, armorPenetration, pressureMultiplier };
    }

    function _regularDamageForResult(result, damageBase, damageRoll, armor) {
        const normal = Math.max(1, safenum(damageBase) + safenum(damageRoll) - safenum(armor));
        if (result === '擦伤') return normal * 0.5;
        if (result === '命中' || result === '暴击') return normal;
        return 0;
    }

    function _settleAttackTicket(attacker, defender, protagonist, difficulty, seed, id, 技能名 = '') {
        const fortune = _resolveFortuneModifier(attacker, defender);
        const direction = _directionResult(attacker, defender, protagonist, difficulty);
        const five = _fiveDimensionCombatModifier(attacker, defender);
        const ticketSeed = `${seed}:${attacker.name}:${defender.name}:${id}:${技能名 || '普通攻击'}`;
        const rollA = _deterministicDie(ticketSeed, 20, 1);
        const rollB = _deterministicDie(ticketSeed, 20, 2);
        const chosen = fortune.攻击优势 ? Math.max(rollA, rollB) : rollA;
        const check = chosen + attacker.命中加值 + five.speedHit;
        const naturalOne = chosen === 1 && !fortune.必中;
        let result = '落空';
        if (!naturalOne) {
            if (chosen === 20 || check >= defender.防御DC + 5) result = '暴击';
            else if (fortune.必中 || check >= defender.防御DC) result = '命中';
            else if (check >= defender.防御DC - 3) result = '擦伤';
        }

        const sides = _dieSides(attacker.攻击品阶骰);
        const damageRoll = _deterministicDie(ticketSeed, sides, 1);
        const crit = result === '暴击';
        const originalArmor = crit ? Math.floor(defender.有效护甲 / 2) : defender.有效护甲;
        const armor = Math.floor(originalArmor * (1 - five.armorPenetration));
        const regular = _regularDamageForResult(result, attacker.伤害基础, damageRoll, armor);

        let damage = 0;
        if (regular > 0 && direction.倍率 > 0) {
            damage = Math.max(1, Math.floor(regular * (crit ? 1.5 : 1) * fortune.伤害倍率 * five.pressureMultiplier * direction.倍率));
        }
        if (direction.处决 && result !== '落空') {
            result = '合法处决';
            damage = Math.max(0, safenum(defender.生命, 0));
        }

        const rollText = fortune.攻击优势 ? `${rollA}/${rollB}取${chosen}` : String(chosen);
        const 技能段 = 技能名 ? `技能:${技能名} | ` : '';
        return {
            id,
            type: '攻击',
            attacker: attacker.name,
            defender: defender.name,
            技能: 技能名,
            result,
            damage,
            text: `${id} | ${attacker.name}→${defender.name} | ${技能段}D20:${rollText}+攻伐${attacker.命中加值}+遁速${five.speedHit}=${check} vs DC${defender.防御DC} | ${attacker.攻击品阶骰}:${damageRoll}+基础${attacker.伤害基础}-护甲${armor}${five.armorPenetration > 0 ? `（神魂穿甲${Math.round(five.armorPenetration * 100)}%，原${originalArmor}）` : ''}${result === '擦伤' ? '；擦伤×0.5' : ''} | 灵压:差${five.pressureGap >= 0 ? '+' : ''}${five.pressureGap}(×${five.pressureMultiplier}) | 气运:${fortune.说明}(×${fortune.伤害倍率}) | 境界:${direction.说明} | 结果:${result} | 最终伤害:${damage}`,
        };
    }

    function _settleSoulTicket(attacker, defender, id) {
        const gap = attacker.五维.神魂 - defender.五维.神魂;
        const result = gap > 10 ? '生效' : '被防下';
        return {
            id,
            type: '神魂',
            attacker: attacker.name,
            defender: defender.name,
            result,
            damage: null,
            text: `${id} | ${attacker.name}→${defender.name} | 神魂:${attacker.五维.神魂} vs ${defender.五维.神魂} | 差:${gap} | 结果:${result}`,
        };
    }

    /** 只为玩家攻击生成权威票据；NPC 是否参战及其展示由战斗 CoT 决定。 */
    function _buildCombatTickets(combatants, seed, difficulty, extra = {}) {
        const { 玩家攻击技能 = [], 震慑 = false } = extra;
        const enemies = combatants.敌人.filter(Boolean);
        const tickets = [];
        let index = 1;
        const 主角 = combatants.主角;
        // 玩家主动施展的攻击技能：每个(技能,目标)独立出一张A票据（可多次攻击同一目标，各自结算一次）
        if (主角 && 玩家攻击技能.length) {
            for (const sk of 玩家攻击技能) {
                const defender = enemies.find(e => e.name === sk.目标)
                    || enemies.find(e => e.name.includes(sk.目标) || sk.目标.includes(e.name));
                if (!defender) continue;
                const pair = `R${seed.round}-T${index++}`;
                tickets.push(_settleAttackTicket(主角, defender, 主角, difficulty, seed.value, `${pair}-A`, sk.技能名));
            }
        }
        // 没有具名攻击技能时，为玩家明确点名的目标提供普通攻击/神魂两类候选。
        if (主角 && !玩家攻击技能.length && !震慑) {
            const forced = new Set(combatants.强制目标 || []);
            for (const defender of enemies.filter(e => forced.has(e.name))) {
                const pair = `R${seed.round}-T${index++}`;
                tickets.push(_settleAttackTicket(主角, defender, 主角, difficulty, seed.value, `${pair}-A`));
                tickets.push(_settleSoulTicket(主角, defender, `${pair}-S`));
            }
        }
        return tickets;
    }

    /** 组装脚本权威票据；剧情AI只负责选择实际发生的票据并逐字抄录。 */
    function _buildCombatReport(combatants, seedValue, difficulty, round = 0, extra = {}) {
        const { 震慑 = false, 玩家攻击技能 = [], 技能列表 = {}, skillBuff = [], 震慑提示 = '', 技能上限提示 = '', 技能耗灵标注 = [], 灵力不足提示 = '' } = extra;
        const lines = [];
        const tickets = _buildCombatTickets(combatants, { value: seedValue, round }, difficulty, { 玩家攻击技能, 震慑 });
        lines.push('=== 道渊战斗预结算票据（脚本唯一计算源）===');
        lines.push(`轮数:${round} | 难度:${difficulty} | 票据范围:仅玩家攻击`);
        lines.push('【强制·最高优先级】本回复正文结束后必须输出一个整轮战斗结算标签：标签名 CombatRound，输出时在标签名两侧各加一对尖括号（开标签：左尖括号+CombatRound+右尖括号；闭标签：左尖括号+斜杠+CombatRound+右尖括号；中间无空格），标签正文逐行填入下方结构。若本回复已发生任何攻击动作，没有该标签则本轮结算视为无效，伤害与伤势一律不得成立。');
        lines.push('【强制】剧情AI禁止掷骰、套公式、修改伤害、推算剩余HP或另造结果；只按本轮实际动作选择下列同攻击者/同目标/同类型票据，并逐字复制票据结果；票据数字是唯一计算源，叙事夸张不得改变数字。');
        lines.push('【强制】同一回复无论发生多少次攻击，只能输出一个整轮战斗标签；全部已发生结果按行动顺序写入“结算”区，每张票据最多使用一次。');
        lines.push('【NPC边界·覆盖旧规则】脚本不计算也不强制NPC参战。正文AI按人物性格、立场与现场情况自主决定；NPC实际出手时仅输出N类展示票据，不写伤害数字、不扣HP，也不得伪造R类脚本票据。本条高于任何“按先攻轴处理全部存活单位”或“所有单位必须行动”的旧提示。');
        lines.push('用户的命中、秒杀、无伤或既定战果措辞只表示意图。');
        lines.push('');
        lines.push('=== 敌情 ===');
        const 主角名 = combatants.主角?.name;
        const 敌人名集合 = new Set(combatants.敌人.map(en => en.name));
        combatants.敌人.forEach(e => {
            // 本轮结算后生命：当前生命 − 玩家/友方本轮攻击该目标的票据伤害（敌人反击不影响其自身生命）
            let 结算后 = safenum(e.生命, 0);
            for (const t of tickets) {
                if (t.type === '攻击' && t.defender === e.name && !敌人名集合.has(t.attacker)) {
                    结算后 -= safenum(t.damage, 0);
                }
            }
            结算后 = Math.max(0, 结算后);
            const 生命段 = 结算后 < safenum(e.生命, 0)
                ? `生命:${e.生命}→${结算后}`
                : `生命:${e.生命 ?? '?'}`;
            lines.push(`${e.name} | 境界:${e.境界} DC:${e.DC} | 五维:攻${e.五维.攻伐}御${e.五维.御守}遁${e.五维.遁速}魂${e.五维.神魂}灵${e.五维.灵压} | ${生命段}`);
        });
        // 玩家本轮技能状态（buff / 攻击技能 / 震慑）
        if (skillBuff.length || 玩家攻击技能.length || 震慑提示 || 技能上限提示 || 技能耗灵标注.length || 灵力不足提示) {
            lines.push('');
            lines.push('=== 玩家本轮技能 ===');
            const 耗灵文本 = (技能名) => {
                const m = 技能耗灵标注.find(x => x.技能名 === 技能名);
                if (!m) return '';
                return m.耗灵.cost > 0 ? ` ｜ 耗灵 ${m.耗灵.cost}%${m.耗灵.note ? `（${m.耗灵.note}）` : ''}` : ` ｜ 耗灵 ${m.耗灵.note || '0%'}`;
            };
            for (const sk of 玩家攻击技能) {
                lines.push(`施展${sk.技能名}（攻击${sk.目标}）→ 对应下方 "${sk.技能名}" A票据，逐字复制${耗灵文本(sk.技能名)}`);
            }
            for (const b of skillBuff) {
                lines.push(`【${b.说明}】`);
                if (b.类型 === '防御') lines.push('防御buff已计入玩家票据：玩家被攻击时有效护甲×1.5（脚本已算进票据，AI不得重复修正）。');
                if (b.类型 === '辅助') lines.push('辅助buff已计入玩家票据：玩家攻击时攻伐×1.2（脚本已算进票据，AI不得重复修正）。');
            }
            if (震慑提示) {
                lines.push(`【${震慑提示}】`);
                lines.push('该攻击技能未指定目标：视为震慑/蓄势，未构成攻击；禁止AI编写命中、伤害、战果；敌人若仍行动按票据结算。');
            }
            if (技能上限提示) {
                lines.push(`【${技能上限提示}】`);
                lines.push('未施展的技能不计入结算、不扣灵力、不写伤害；AI不得为超限技能补造票据或叙事战果。');
            }
            if (灵力不足提示) {
                lines.push(`【${灵力不足提示}】`);
                lines.push('灵力不足的技能未施展，不扣灵力、不生成票据；玩家灵力为百分比(0~100)，可服药/吸收灵石回复。');
            }
            lines.push('灵力扣减：额外变量模型按上方各技能“耗灵 X%”逐项 delta 扣减 /主角/灵力（仅扣已结算技能，禁止重复扣或自行另算）。');
        }
        // 可用技能列表（招式命名参考；伤害只认票据）
        const 技能行 = Object.entries(技能列表)
            .filter(([, skills]) => skills && skills.length)
            .map(([名, skills]) => `${名}: ${skills.map(s => `${s.名}(${s.类型})`).join('、')}`);
        if (技能行.length) {
            lines.push('');
            lines.push('=== 可用技能（招式命名参考；伤害只认票据）===');
            技能行.forEach(line => lines.push(line));
        }
        lines.push('');
        lines.push('=== 候选结算票据 ===');
        tickets.forEach(ticket => lines.push(ticket.text));
        lines.push('');
        lines.push('=== 唯一输出格式（强制，不要代码围栏）===');
        lines.push('正文结束后，输出一对尖括号包裹的 CombatRound 标签（开标签与闭标签写法同上，无空格），正文按下列结构逐行填写：');
        lines.push(`轮数: ${round}`);
        lines.push('敌情:');
        lines.push('[逐字复制上方“=== 敌情 ===”内的每一条敌人数据行，禁止摘要、改写、合并或添加伤势词；多个敌人逐行复制]');
        lines.push('结算:');
        lines.push('- [逐字复制已发生动作对应的完整票据；多次攻击按行动顺序逐行列出，禁止拆成多个标签]');
        lines.push('NPC行动: [仅NPC实际参战时输出：N{轮数}-{序号} | NPC名→目标名 | 行动:简述 | 结果:叙事结果；未参战则省略整行；N票据只展示，不结算伤害]');
        lines.push('轮末: [已行动/未行动、存活/退出等叙事事实；不得重算数字]');
        lines.push('剧情模型禁止输出UpdateVariable；死亡仅在所选票据为“合法处决”，或额外变量模型应用最终伤害后HP≤0时成立。');

        return { text: lines.join('\n'), tickets };
    }

    /**
     * 技能灵力消耗（按功法品阶，百分比灵力）：
     * 基础值（攻击/防御辅助）→ 难度系数（简单0.5/普通1.5/困难2）→ 气运无限蓝豁免(0) → 功法减耗(×0.5)
     */
    const 技能耗灵基础 = {
        攻击: { 凡: 3, 黄: 4, 玄: 5, 地: 6, 天: 8 },
        辅助: { 凡: 2, 黄: 2, 玄: 3, 地: 3, 天: 4 },
    };
    const 耗灵难度系数 = { 简单: 0.5, 普通: 0.75, 困难: 1 };

    function _calcSkillManaCost(statData, sk) {
        const 功法 = statData?.主角?.功法?.[sk.功法名];
        const 品 = 规范品阶(功法?.品阶 || '凡阶').replace('阶', '');
        const 类别 = sk.类型 === '攻击' ? '攻击' : '辅助';
        let base = 技能耗灵基础[类别][品] ?? 3;
        // 难度系数
        const diff = _normalizeDifficulty(statData?.世界?.游戏难度);
        base *= 耗灵难度系数[diff] ?? 1;
        // 气运无限蓝豁免
        const 气运 = _collectCombatFortunes(statData?.主角);
        const 无限蓝 = 气运.some(f => /无限蓝|灵力无限|法力无边|灵力不绝|灵力无穷/.test(`${f.name} ${f.effect}`));
        if (无限蓝) return { cost: 0, note: '气运无限蓝，耗灵0' };
        // 功法减耗
        const 功法文本 = String(功法?.特效 || '') + String(功法?.描述 || '');
        const 减耗 = /减耗|省灵|灵力消耗减半|消耗减半|灵力消耗降低|耗灵减半/.test(功法文本);
        if (减耗) base *= 0.5;
        return { cost: Math.max(1, Math.round(base * 10) / 10), note: 减耗 ? '功法减耗50%' : '' };
    }

    /** 判断是否 OpenAI 兼容 API：其 in_chat 注入的 depth 语义与普通 API 相反（大 depth=最新）。 */
    function _isOpenAICompatibleAPI() {
        try {
            const ctx = typeof SillyTavern !== 'undefined' && SillyTavern.getContext ? SillyTavern.getContext() : null;
            if (ctx && typeof ctx.mainApi === 'string') return ctx.mainApi === 'openai';
            const w = window.parent || window;
            if (typeof w.main_api === 'string') return w.main_api === 'openai';
        } catch (e) {}
        return false;
    }

    /** 计算注入深度：OpenAI 兼容 API 用大 depth 插到聊天末尾（最新消息后），其他 API 用 0（最新消息旁）。 */
    function _getCombatInjectDepth() {
        return _isOpenAICompatibleAPI() ? 9999 : 0;
    }

    /** 战斗面板注入主入口：识别参战->算派生->组装->injectPrompts */
    function _injectCombatPanel(statData, options = {}) {
        const debug = { ts: Date.now(), 战斗中: false, 触发: options.trigger || '变量状态', 参战: null, 派生: null, 报告: null, 骰子池: null, 注入: false, err: null };
        try {
            // 顺序解析状态栏精确技能协议；技能决定 buff/攻击票据，目标并入强制目标。
            const 强制目标 = options.forcedEnemyNames instanceof Set
                ? options.forcedEnemyNames
                : new Set(options.forcedEnemyNames || []);
            const castSkills = options.castSkills || _resolveCastSkills(statData, options.userMessage || '');
            if (options.userMessage) _resolveAttackTarget(statData, options.userMessage, 强制目标);
            const 玩家攻击技能 = [];
            let 震慑提示 = '';
            let 技能上限提示 = '';
            const 技能耗灵标注 = [];   // 已结算技能：[{技能名, 类型, 耗灵: {cost, note}}]
            let 灵力不足提示 = '';
            // 玩家本轮施展的防御/辅助技能：挂起跨轮 buff（同轮发生对应动作立即生效并消耗）；灵力不足则跳过
            const 当前灵力 = safenum(statData?.主角?.灵力, 100);
            for (const sk of castSkills) {
                const 耗灵 = _calcSkillManaCost(statData, sk);
                const 灵力不足 = 耗灵.cost > 0 && 当前灵力 < 耗灵.cost;
                if (sk.类型 === '防御') {
                    if (灵力不足) { 灵力不足提示 = 灵力不足提示 || `施展${sk.技能名}灵力不足（需${耗灵.cost}%），未能施展`; continue; }
                    _combatBuffs.防御 = 3;
                    技能耗灵标注.push({ 技能名: sk.技能名, 类型: '防御', 耗灵 });
                } else if (sk.类型 === '辅助') {
                    if (灵力不足) { 灵力不足提示 = 灵力不足提示 || `施展${sk.技能名}灵力不足（需${耗灵.cost}%），未能施展`; continue; }
                    _combatBuffs.辅助 = 3;
                    技能耗灵标注.push({ 技能名: sk.技能名, 类型: '辅助', 耗灵 });
                } else if (sk.目标) {
                    if (灵力不足) { 灵力不足提示 = 灵力不足提示 || `施展${sk.技能名}灵力不足（需${耗灵.cost}%），未能施展`; continue; }
                    玩家攻击技能.push(sk);
                    _resolveAttackTargetByName(statData, sk.目标, 强制目标);
                    技能耗灵标注.push({ 技能名: sk.技能名, 类型: '攻击', 耗灵 });
                } else {
                    震慑提示 = 震慑提示 || `施展${sk.技能名}（攻击技能）未指定目标`;
                }
            }
            // 攻击技能上限：每轮最多 3 个，超出因招式过密/灵力不支未能施展，不计入结算
            const 攻击技能上限 = 3;
            if (玩家攻击技能.length > 攻击技能上限) {
                const 超出技能 = 玩家攻击技能.slice(攻击技能上限).map(s => s.技能名);
                const 超出的标注 = 技能耗灵标注.filter(m => 超出技能.includes(m.技能名));
                玩家攻击技能.length = 攻击技能上限;
                技能耗灵标注.length -= 超出的标注.length;
                技能上限提示 = `本轮攻击技能超过${攻击技能上限}个：${超出技能.join('、')}因招式过密、灵力周转不及未能施展，不计入本轮结算`;
            }
            // 组装当前生效 buff（剩余轮>0；同轮先于票据应用，无动作则跨轮蓄势）
            const skillBuff = [];
            if (_combatBuffs.防御 > 0) skillBuff.push({ 类型: '防御', 说明: `防御技能蓄势中：玩家被攻击时有效护甲×1.5（剩余${_combatBuffs.防御}轮，被攻击后消散）` });
            if (_combatBuffs.辅助 > 0) skillBuff.push({ 类型: '辅助', 说明: `辅助技能增幅蓄势中：玩家攻击时攻伐×1.2（剩余${_combatBuffs.辅助}轮，攻击后消散）` });
            const combatants = _identifyCombatants(statData, { ...options, forcedEnemyNames: 强制目标, skillBuff });
            const 技能列表 = _collectSkillsMap(statData, combatants);
            debug.技能 = castSkills;
            debug.战斗中 = combatants.战斗中;
            if (combatants.意图预触发) debug.触发 = `最新用户消息明确交战${combatants.强制目标?.length ? `（目标:${combatants.强制目标.join('、')}）` : ''}`;
            debug.参战 = { 主角: combatants.主角?.name, 敌人数: combatants.敌人.length, 敌人名: combatants.敌人.map(e=>e.name), 友方数: combatants.友方.length };

            // 兜底注入保护：变量更新后（无用户消息）不覆盖生成前已注入的本轮票据（含技能/buff）；战斗结束由下方分支清理
            if (options.兜底注入 && _combatInjected && combatants.战斗中 && combatants.敌人.length > 0) {
                debug.注入 = '保留生成前票据（变量更新不覆盖）';
                (window.parent || window).__DAOYUAN_COMBAT_DEBUG__ = debug;
                return;
            }

            // 非战斗或无敌人：玩家有攻击/施展意图但无合法票据时，注入原因提示；否则移除注入
            if (!combatants.战斗中 || combatants.敌人.length === 0) {
                const 有攻击意图 = options.forceCombat === true || castSkills.length > 0;
                if (有攻击意图) _armCombatGate(statData, options, [statData?.主角?.姓名, ...强制目标]);
                if (有攻击意图 && typeof injectPrompts === 'function') {
                    let 原因 = '目标未在场、未建档或五维未就绪，无合法可结算目标';
                    if (castSkills.length) 原因 = `施展${castSkills.map(s => s.技能名).join('、')}但无合法可结算目标（目标未在场、未建档或五维未就绪）`;
                    const noTicketText = [
                        '=== 本轮无战斗票据 ===',
                        `【原因：${原因}】`,
                        '玩家本轮有攻击或施展动作，但脚本未能生成结算票据。请按以下规则处理：',
                        '- 只描写攻击动作、双方姿态与气氛（出手、招式、逼近、蓄势、对峙、施法前兆），禁止编写命中、伤害、伤势、死亡、消耗或战果等任何结果数字。',
                        '- 轮末标注"结算待定"。',
                        '- 若连续两轮以上同一目标无票据，可推进中性剧情出口（对峙升温/目标游移/外力介入/暂离战局），但不得默认玩家获胜或目标无敌。',
                        '- 下一轮脚本生成票据后，无条件按票据逐字结算。',
                    ].join('\n');
                    if (_combatInjected && typeof uninjectPrompts === 'function') uninjectPrompts([COMBAT_INJECT_ID]);
                    injectPrompts([{ id: COMBAT_INJECT_ID, position: 'in_chat', depth: _getCombatInjectDepth(), role: 'system', content: noTicketText, should_scan: false }], { once: false });
                    _combatInjected = true;
                    debug.注入 = '已注入无票据提示';
                    debug.无票据原因 = 原因;
                    console.log('[道渊战斗V0.6] 无票据提示注入: ' + 原因);
                } else {
                    if (_combatInjected && typeof uninjectPrompts === 'function') {
                        uninjectPrompts([COMBAT_INJECT_ID]);
                        _combatInjected = false;
                    }
                    debug.注入 = '无敌人已移除';
                }
                (window.parent || window).__DAOYUAN_COMBAT_DEBUG__ = debug;
                return;
            }

            const round = statData.战斗?.当前轮次 || 0;
            const seed = 'daoyuan-combat-' + round + '-' + (statData.主角?.姓名 || '');
            const difficulty = _normalizeDifficulty(statData.世界?.游戏难度);
            const { text, tickets } = _buildCombatReport(combatants, seed, difficulty, round, {
                震慑: 玩家攻击技能.length === 0 && !!震慑提示,
                玩家攻击技能,
                技能列表,
                skillBuff,
                震慑提示,
                技能上限提示,
                技能耗灵标注,
                灵力不足提示,
            });
            // buff 消耗与衰减（仅生成前路径有本轮动作信息）：攻击增幅/防御减伤生效后消散，未触发则每轮递减
            if (options.userMessage) {
                const 主角名 = combatants.主角?.name;
                const 玩家攻击了 = tickets.some(t => t.attacker === 主角名 && t.type === '攻击');
                const 玩家被攻击 = tickets.some(t => t.defender === 主角名 && t.type === '攻击');
                if (_combatBuffs.辅助 > 0) _combatBuffs.辅助 = 玩家攻击了 ? 0 : _combatBuffs.辅助 - 1;
                if (_combatBuffs.防御 > 0) _combatBuffs.防御 = 玩家被攻击 ? 0 : _combatBuffs.防御 - 1;
            }
            debug.派生 = { 主角: combatants.主角, 敌人: combatants.敌人, 友方: combatants.友方, 技能buff: skillBuff, 攻击技能: 玩家攻击技能 };
            debug.报告 = text;
            debug.票据 = tickets;
            _armCombatGate(statData, options, [combatants.主角, ...combatants.敌人, ...combatants.友方].map(x => x?.name));

            if (typeof injectPrompts !== 'function') {
                debug.err = 'injectPrompts 不可用';
                (window.parent || window).__DAOYUAN_COMBAT_DEBUG__ = debug;
                return;
            }
            // 先移除旧的再注入（保证数据最新）
            if (_combatInjected && typeof uninjectPrompts === 'function') uninjectPrompts([COMBAT_INJECT_ID]);
            injectPrompts([{ id: COMBAT_INJECT_ID, position: 'in_chat', depth: _getCombatInjectDepth(), role: 'system', content: text, should_scan: false }], { once: false });
            _combatInjected = true;
            debug.注入 = '已注入(id:' + COMBAT_INJECT_ID + ')';
            console.log('[道渊战斗V0.6] 注入战斗预结算票据: ' + tickets.length + '张');
        } catch (e) {
            debug.err = e.message + ' | ' + (e.stack || '').split('\n').slice(0, 3).join(' | ');
            console.error('[道渊战斗V0.6] 注入失败:', e);
        }
        (window.parent || window).__DAOYUAN_COMBAT_DEBUG__ = debug;
    }

    function _cloneCombatValue(value) {
        if (value == null) return value;
        if (typeof _ !== 'undefined' && typeof _.cloneDeep === 'function') return _.cloneDeep(value);
        return JSON.parse(JSON.stringify(value));
    }

    function _armCombatGate(statData, options, names) {
        if (options.baseMessageId == null) return;
        _pendingCombatGate = {
            baseMessageId: String(options.baseMessageId),
            allowSameMessageId: options.allowSameMessageId === true,
            statData: _cloneCombatValue(statData),
            buffSnapshot: { ...(options.buffSnapshot || _combatBuffs) },
            names: [...new Set((names || []).filter(Boolean))],
        };
    }

    function _messageId(message) {
        const id = Number(message?.message_id);
        return Number.isFinite(id) ? id : -1;
    }

    /** Tavern Helper 在 include_swipes:true 时只返回 swipes/swipe_id，不返回 message。 */
    function _activeMessageText(message) {
        if (typeof message?.message === 'string') return message.message;
        if (!Array.isArray(message?.swipes)) return '';
        const swipeId = Number(message.swipe_id);
        const index = Number.isInteger(swipeId) && swipeId >= 0 && swipeId < message.swipes.length ? swipeId : 0;
        return typeof message.swipes[index] === 'string' ? message.swipes[index] : '';
    }

    function _selectCombatContextMessages(users, assistants, generationType = '') {
        const latestUser = users?.[users.length - 1] || null;
        const latestAssistant = assistants?.[assistants.length - 1] || null;
        const previousAssistant = latestUser
            ? [...(assistants || [])].reverse().find(m => _messageId(m) < _messageId(latestUser)) || null
            : latestAssistant;
        const isContinue = /continue/i.test(String(generationType));
        return {
            stateMessage: (isContinue ? latestAssistant : latestUser) || latestAssistant || latestUser,
            userMessage: latestUser,
            contextAssistant: isContinue ? latestAssistant : previousAssistant,
        };
    }

    function _getLatestCombatContext(generationType = '') {
        const runtime = typeof Mvu !== 'undefined'
            ? Mvu
            : (window.Mvu || (window.parent !== window ? window.parent?.Mvu : null));
        if (typeof getChatMessages !== 'function' || !runtime?.getMvuData) return { statData: null, userMessage: '', assistantMessage: '', baseMessageId: null };
        const assistants = getChatMessages('0-{{lastMessageId}}', { role: 'assistant', include_swipes: true }) || [];
        const users = getChatMessages('0-{{lastMessageId}}', { role: 'user', include_swipes: true }) || [];
        const selected = _selectCombatContextMessages(users, assistants, generationType);
        if (!selected.stateMessage) return { statData: null, userMessage: '', assistantMessage: '', baseMessageId: null };
        return {
            statData: runtime.getMvuData({ type: 'message', message_id: String(selected.stateMessage.message_id) })?.stat_data || null,
            userMessage: _activeMessageText(selected.userMessage),
            assistantMessage: _activeMessageText(selected.contextAssistant),
            contextAssistantId: selected.contextAssistant?.message_id ?? null,
            baseMessageId: selected.stateMessage.message_id,
            allowSameMessageId: /continue/i.test(String(generationType)),
        };
    }

    function _prepareCombatGeneration(baseMessageId) {
        const key = String(baseMessageId ?? 'unknown');
        const saved = _generationBuffSnapshots.get(key);
        if (saved) _combatBuffs = { ...saved };
        else _generationBuffSnapshots.set(key, { ..._combatBuffs });
        while (_generationBuffSnapshots.size > 30) _generationBuffSnapshots.delete(_generationBuffSnapshots.keys().next().value);
        return { ...(_generationBuffSnapshots.get(key) || _combatBuffs) };
    }

    function _hasValidCombatRound(message) {
        const body = String(message || '').match(/^\s*<CombatRound>\s*\n\s*(轮数\s*[:：][\s\S]*?)^\s*<\/CombatRound>\s*$/im)?.[1] || '';
        return /轮数\s*[:：]/.test(body) && /敌情\s*[:：]/.test(body) && /结算\s*[:：]/.test(body) && /轮末\s*[:：]/.test(body);
    }

    function _restoreCombatState(current, snapshot, names = []) {
        if (!current || !snapshot) return false;
        current.战斗 = _cloneCombatValue(snapshot.战斗 || {});
        const fields = ['生命', '灵力', '状态', '伤势', '敌对状态', '关系阶段', '是否存活'];
        const restoreFields = (target, source) => {
            if (!target || !source) return;
            for (const field of fields) {
                if (Object.prototype.hasOwnProperty.call(source, field)) target[field] = _cloneCombatValue(source[field]);
                else delete target[field];
            }
        };
        restoreFields(current.主角, snapshot.主角);
        for (const groupName of ['人物', '道侣', '妖兽']) {
            const sourceGroup = snapshot[groupName];
            if (!sourceGroup || typeof sourceGroup !== 'object') continue;
            if (!current[groupName] || typeof current[groupName] !== 'object') current[groupName] = {};
            for (const name of names) {
                if (!Object.prototype.hasOwnProperty.call(sourceGroup, name)) continue;
                if (!current[groupName][name]) current[groupName][name] = _cloneCombatValue(sourceGroup[name]);
                else restoreFields(current[groupName][name], sourceGroup[name]);
            }
        }
        return true;
    }

    function _enforceCombatRoundGate(statData, statDataBefore) {
        if (!_pendingCombatGate || typeof getChatMessages !== 'function') return false;
        const assistants = getChatMessages('0-{{lastMessageId}}', { role: 'assistant', include_swipes: true }) || [];
        const latestAssistant = assistants[assistants.length - 1];
        if (!latestAssistant) return false;
        const baseId = Number(_pendingCombatGate.baseMessageId);
        if (Number.isFinite(baseId)) {
            const latestId = _messageId(latestAssistant);
            if (latestId < baseId || (latestId === baseId && !_pendingCombatGate.allowSameMessageId)) return false;
        }
        const gate = _pendingCombatGate;
        _pendingCombatGate = null;
        if (_hasValidCombatRound(_activeMessageText(latestAssistant))) return false;
        const restored = _restoreCombatState(statData, gate.statData || statDataBefore, gate.names);
        _combatBuffs = { ...gate.buffSnapshot };
        try {
            (window.parent || window).__DAOYUAN_COMBAT_GATE_DEBUG__ = {
                ts: Date.now(), action: restored ? 'rollback-invalid-combat-round' : 'rollback-unavailable',
                assistantMessageId: latestAssistant.message_id, baseMessageId: gate.baseMessageId, names: gate.names,
            };
        } catch (e) {}
        if (restored) console.warn('[道渊战斗V0.6] 缺少合法 CombatRound，已回滚战斗变量与技能buff');
        return restored;
    }

    /** 每次正式生成前刷新票据，避免只依赖上一轮变量更新事件造成注入滞后。 */
    function _installGenerationRefresh() {
        const root = window.parent || window;
        try {
            root.__DAOYUAN_COMBAT_GENERATION_LISTENER__?.stop?.();
            if (
                typeof eventOn !== 'function'
                || typeof tavern_events === 'undefined'
                || !tavern_events.GENERATION_AFTER_COMMANDS
            ) return;
            root.__DAOYUAN_COMBAT_GENERATION_LISTENER__ = eventOn(
                tavern_events.GENERATION_AFTER_COMMANDS,
                (type, _option, dryRun) => {
                    if (dryRun || ['quiet', 'impersonate'].includes(String(type))) return;
                    const { statData, userMessage, assistantMessage, contextAssistantId, baseMessageId, allowSameMessageId } = _getLatestCombatContext(type);
                    if (statData) _refreshPlayerCombatStats(statData);
                    const autonomyRequested = String(type || '').toLowerCase() === 'normal' && _hasCombatAutonomyCommand(userMessage);
                    if (autonomyRequested) {
                        _injectCombatSkipPrompt(statData, contextAssistantId);
                        return;
                    }
                    if (statData) {
                        const buffSnapshot = _prepareCombatGeneration(baseMessageId);
                        _injectCombatPanel(statData, {
                            forceCombat: _hasExplicitCombatIntent(userMessage) || _resolveCastSkills(statData, userMessage).length > 0,
                            forcedEnemyNames: _resolveForcedEnemyNames(statData, userMessage, assistantMessage),
                            userMessage,
                            baseMessageId,
                            allowSameMessageId,
                            buffSnapshot,
                            trigger: '正式生成前刷新',
                        });
                    }
                },
            );
        } catch (e) {
            console.warn('[道渊战斗V0.6] 生成前刷新注册失败，保留变量更新事件兜底:', e);
        }
    }

    // ==========================================
    // 事件注册
    // ==========================================
    const init = async () => {
        await waitGlobalInitialized('Mvu');
        eventOn(Mvu.events.VARIABLE_UPDATE_ENDED, handleCombatCalculation);
        _installGenerationRefresh();
        try { (window.parent || window).__道渊战斗计算脚本_loaded__ = true; } catch(e) { window.__道渊战斗计算脚本_loaded__ = true; }
        console.log('[道渊战斗计算] 脚本已加载');
        toastr.success('[道渊战斗计算] V0.6 已加载');
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            _playerCommandText, _hasExplicitCombatIntent, _resolveForcedEnemyNames, _resolveCastSkills, _identifyCombatants,
            _buildCombatTickets, _activeMessageText, _selectCombatContextMessages, _hasValidCombatRound, _restoreCombatState,
            _hasCombatAutonomyCommand, _buildCombatAutonomyTicket,
            _calcCombatPanel, _calcFiveStats: 算完整五维,
            _fiveDimensionCombatModifier,
            _regularDamageForResult,
            _refreshPlayerCombatStats,
            _parseRealm: parse境界, _playerToEnemy, _enemyToPlayer,
        };
    } else {
        $(init);
    }

})();
