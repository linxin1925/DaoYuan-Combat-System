/** 宗门图集：玩家本地覆盖优先，独立于 MVU 与人物立绘。 */
const CUSTOM_KEY = 'daoyuan_custom_sect_portraits';
const INDEX_KEY = 'daoyuan_sect_portrait_index';

type PortraitRegistry = Record<string, string | string[]>;

/** 2026-08-03《宗门.xlsx》与 2026-08-16《images (3).xlsx》默认图集；玩家本地配置仍具有最高优先级。 */
const BUILT_IN_PORTRAITS: PortraitRegistry = {
  蛟龙一族: ['https://p.uuu.ovh/2026/08/11/X00WwctT.png', 'https://p.uuu.ovh/2026/08/11/1tNmHXte.png'],
  血神宫: ['https://p.uuu.ovh/2026/08/11/urcMSdjE.png'],
  万魂殿: ['https://p.uuu.ovh/2026/08/11/jWSywXMY.png', 'https://p.uuu.ovh/2026/08/11/H9vPdRuy.png'],
  万法宗: ['https://p.uuu.ovh/2026/08/11/KjWtUAH0.png', 'https://p.uuu.ovh/2026/08/11/eqrI0vkj.png'],
  合欢宗: ['https://p.uuu.ovh/2026/08/11/7qt9qryz.png'],
  星道宗: ['https://p.uuu.ovh/2026/08/11/JRxh0Mdg.png', 'https://p.uuu.ovh/2026/08/11/CCD46Jp7.png'],
  湮丹宗: ['https://p.uuu.ovh/2026/08/11/YkLGDt9T.png', 'https://p.uuu.ovh/2026/08/11/akqKe4R4.png'],
  灵墟宗: ['https://p.uuu.ovh/2026/08/11/OYaxY20m.png', 'https://p.uuu.ovh/2026/08/11/wERQsnj6.png'],
  青玉宗: ['https://p.uuu.ovh/2026/08/11/Qx6999De.png', 'https://p.uuu.ovh/2026/08/11/5IVWVpib.png'],
  符韵门: ['https://p.uuu.ovh/2026/08/11/j6LSFjp8.png', 'https://p.uuu.ovh/2026/08/11/2hneHNgT.png'],
  阵天宗: ['https://p.uuu.ovh/2026/08/11/xQURXXUv.png'],
  五色孔雀族: ['https://p.uuu.ovh/2026/08/03/a1NqLky4.png', 'https://p.uuu.ovh/2026/08/03/GbyfM394.png'],
  天机阁: ['https://p.uuu.ovh/2026/08/03/9l7MFIS4.png'],
  广寒宫: ['https://p.uuu.ovh/2026/08/03/hg7cuzZt.png', 'https://p.uuu.ovh/2026/08/03/hhd5tD8r.png'],
  桃花宗: ['https://p.uuu.ovh/2026/08/03/rJkIxsTF.png', 'https://p.uuu.ovh/2026/08/03/WfghhLTr.png'],
  太阳神宫: ['https://p.uuu.ovh/2026/08/03/bhVLUFGT.png', 'https://p.uuu.ovh/2026/08/03/rWGfkBqO.png'],
  蜀山剑门: ['https://p.uuu.ovh/2026/08/03/uPacwxoc.png', 'https://p.uuu.ovh/2026/08/03/YCZG5IHn.png'],
  尸魔宗: ['https://p.uuu.ovh/2026/08/03/pyzoHdUs.png', 'https://p.uuu.ovh/2026/08/03/zbUoOzSs.png'],
  南梁古国: ['https://p.uuu.ovh/2026/08/03/NXsoiOn1.png', 'https://p.uuu.ovh/2026/08/03/q1U5n3KL.png'],
  昆仑道门: ['https://p.uuu.ovh/2026/08/03/tyEXInS8.png'],
  大周仙朝: ['https://p.uuu.ovh/2026/08/03/dq2jNInL.png', 'https://p.uuu.ovh/2026/08/03/Kp0xZnFC.png'],
  大雷音寺: ['https://p.uuu.ovh/2026/08/03/bL0D9HSd.png', 'https://p.uuu.ovh/2026/08/03/Z43fxr52.png'],
  神猿族: ['https://p.uuu.ovh/2026/08/03/g5WuRsdy.png', 'https://p.uuu.ovh/2026/08/03/YumaXVFl.png'],
  九尾天狐族: ['https://p.uuu.ovh/2026/08/03/7N2vS4oz.png', 'https://p.uuu.ovh/2026/08/03/xdnmbp3Y.png'],
};

function parsePortraits(value: unknown): string[] {
  const values = Array.isArray(value) ? value : typeof value === 'string' ? value.split('|') : [];
  return [...new Set(values.map(item => String(item || '').trim()).filter(Boolean))];
}

function loadCustom(): PortraitRegistry {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function loadIndexes(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) || '{}');
  } catch {
    return {};
  }
}

export function getCustomSectPortraits(name: string): string[] {
  return parsePortraits(loadCustom()[name]);
}

export function addCustomSectPortrait(name: string, url: string): void {
  const clean = String(url || '').trim();
  if (!clean) return;
  const all = loadCustom();
  all[name] = [...new Set([...parsePortraits(all[name]), clean])];
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(all));
}

export function removeCustomSectPortraitAt(name: string, index: number): void {
  const all = loadCustom();
  const next = parsePortraits(all[name]);
  next.splice(index, 1);
  if (next.length) all[name] = next;
  else delete all[name];
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(all));
  setSectPortraitIndex(name, Math.min(index, Math.max(0, next.length - 1)));
}

export function removeCustomSectPortraits(name: string): void {
  const all = loadCustom();
  delete all[name];
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(all));
  setSectPortraitIndex(name, 0);
}

export function getDefaultSectPortraits(name: string, fallback: unknown = ''): string[] {
  const registry = (window as any).__DAOYUAN_SECT_PORTRAITS__ as PortraitRegistry | undefined;
  return parsePortraits(registry?.[name] ?? BUILT_IN_PORTRAITS[name] ?? fallback);
}

export function getSectPortraitIndex(name: string, count: number): number {
  if (count <= 0) return 0;
  const index = Math.floor(Number(loadIndexes()[name]) || 0);
  return Math.min(count - 1, Math.max(0, index));
}

export function setSectPortraitIndex(name: string, index: number): void {
  const all = loadIndexes();
  all[name] = Math.max(0, Math.floor(Number(index) || 0));
  localStorage.setItem(INDEX_KEY, JSON.stringify(all));
}

export function getSectPortraits(name: string, fallback: unknown = ''): string[] {
  const custom = getCustomSectPortraits(name);
  return custom.length ? custom : getDefaultSectPortraits(name, fallback);
}

export function getSectPortraitUrl(name: string, fallback: unknown = ''): string {
  const portraits = getSectPortraits(name, fallback);
  return portraits[getSectPortraitIndex(name, portraits.length)] || '';
}
