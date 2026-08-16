/**
 * 固定宗门/势力视觉标识清单。
 *
 * logoUrl 来自用户提供的《宗门logo图床.xlsx》；空值时状态栏回落为组织首字印章。
 * 视觉资产不属于世界书事实，不写入 MVU。
 */
export const sectLogos = [
  { name: '广寒宫', symbol: '新月环抱冰晶桂枝', logoUrl: 'https://p.uuu.ovh/2026/07/29/V6fcbQrB.png' },
  { name: '太阳神宫', symbol: '三重日轮与向上火锋', logoUrl: 'https://p.uuu.ovh/2026/07/29/bHgGcLBN.png' },
  { name: '蜀山剑门', symbol: '一剑贯穿倒悬山峰', logoUrl: 'https://p.uuu.ovh/2026/07/29/E7xXaHEP.png' },
  { name: '血神宫', symbol: '血滴核心与十二血柱', logoUrl: 'https://p.uuu.ovh/2026/07/29/0GMu7hVx.png' },
  { name: '万魂殿', symbol: '空心引魂灯与三道魂火', logoUrl: 'https://p.uuu.ovh/2026/07/29/zXkpDyfQ.png' },
  { name: '合欢宗', symbol: '阴阳双瓣与交缠绸带', logoUrl: 'https://p.uuu.ovh/2026/07/29/2xAAM2fI.png' },
  { name: '尸魔宗', symbol: '裂骨莲与棺椁尖顶', logoUrl: 'https://p.uuu.ovh/2026/07/29/tWqFnzkT.png' },
  { name: '昆仑道门', symbol: '问道天梯通向三重神山', logoUrl: 'https://p.uuu.ovh/2026/07/29/oayP6wq3.png' },
  { name: '万法宗', symbol: '同心天仪与分化术式轨道', logoUrl: 'https://p.uuu.ovh/2026/07/29/G0fUcy5a.png' },
  { name: '星道宗', symbol: '七星罗盘托起悬岛', logoUrl: 'https://p.uuu.ovh/2026/07/29/wjz9LfBC.png' },
  { name: '大雷音寺', symbol: '金刚铃与雷霆佛光', logoUrl: 'https://p.uuu.ovh/2026/07/29/3zkzCFNl.png' },
  { name: '湮丹宗', symbol: '丹炉托起一枚火丹', logoUrl: 'https://p.uuu.ovh/2026/07/29/ku6k1Ufo.png' },
  { name: '灵墟宗', symbol: '兽瞳、双角与契约圆环', logoUrl: 'https://p.uuu.ovh/2026/07/29/ia9DXIej.png' },
  { name: '青玉宗', symbol: '玉莲、琴弦与扩散音波', logoUrl: 'https://p.uuu.ovh/2026/07/29/6aP421kb.png' },
  { name: '符韵门', symbol: '折角符纸与五雷符锋', logoUrl: 'https://p.uuu.ovh/2026/07/29/DvUpSJqf.png' },
  { name: '阵天宗', symbol: '八角阵盘与九宫石柱', logoUrl: 'https://p.uuu.ovh/2026/07/29/AOOLUZSD.png' },
  { name: '桃花宗', symbol: '三瓣桃花与同心红线结', logoUrl: 'https://p.uuu.ovh/2026/07/29/jyFz6RCd.png' },
  { name: '大周仙朝', symbol: '龙纹玉玺与九曜冠芒', logoUrl: 'https://p.uuu.ovh/2026/07/29/ffFyIT2g.png' },
  { name: '万宝楼', symbol: '九层宝塔托起多面灵晶', logoUrl: 'https://p.uuu.ovh/2026/07/29/NWNAIGH2.png' },
  { name: '黑金阁', symbol: '九席暗环与五面锋印', logoUrl: 'https://p.uuu.ovh/2026/07/29/edQx7YgB.png' },
  { name: '九尾天狐族', symbol: '九尾扇环抱狐瞳月轮', logoUrl: 'https://p.uuu.ovh/2026/07/29/fj0Q1t1v.png' },
  { name: '神猿族', symbol: '猿王怒目与裂山重拳', logoUrl: 'https://p.uuu.ovh/2026/07/29/GNDwTLNX.png' },
  { name: '蛟龙一族', symbol: '盘蛟环绕北冥寒浪', logoUrl: 'https://p.uuu.ovh/2026/07/29/vD8XSZth.png' },
  { name: '柳蛇族', symbol: '双蛇曲线环抱碧泉灵珠', logoUrl: 'https://p.uuu.ovh/2026/07/29/xwqLmCYV.png' },
  { name: '五色孔雀族', symbol: '五羽扇屏与中央灵眼', logoUrl: 'https://p.uuu.ovh/2026/07/29/EIOTEh8D.png' },
];

export const sectLogoByName = new Map(sectLogos.map(item => [item.name, item]));
