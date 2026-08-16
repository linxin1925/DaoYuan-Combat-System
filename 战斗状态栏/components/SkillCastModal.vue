<template>
  <div class="skill-modal-mask" @mousedown.self="$emit('close')">
    <div class="skill-modal">
      <header class="sm-head">
        <Icon name="sword" :size="14" />
        <span class="sm-title">施展「{{ skillName }}」</span>
        <span v-if="skillType" class="sm-type" :data-type="skillType">{{ skillType }}</span>
        <button class="sm-close" type="button" title="关闭" @click="$emit('close')">
          <Icon name="close" :size="13" />
        </button>
      </header>

      <p class="sm-hint">选择攻击目标（单选）。攻击技能也可选择「仅施展」，视为震慑/蓄势，不结算攻击。</p>
      <p v-if="manaPreview" class="sm-mana">
        <Icon name="lotus" :size="12" />
        <span>预计耗灵：{{ manaPreview.text }}</span>
        <span v-if="manaPreview.note" class="sm-mana-note">{{ manaPreview.note }}</span>
      </p>

      <div class="sm-targets">
        <button
          class="sm-target"
          :class="{ active: selected === null }"
          type="button"
          @click="selected = null"
        >
          <Icon name="taiji" :size="13" class="sm-target-icon" />
          <span class="sm-target-name">仅施展（震慑/蓄势）</span>
          <span class="sm-target-note">不攻击</span>
        </button>
        <button
          v-for="t in targets"
          :key="t.name"
          class="sm-target"
          :class="{ active: selected === t.name }"
          type="button"
          @click="selected = t.name"
        >
          <Icon :name="t.kind === '妖兽' ? 'spirit' : 'person'" :size="13" class="sm-target-icon" />
          <span class="sm-target-name">{{ t.name }}</span>
          <span class="sm-target-meta">{{ t.kind }}·{{ t.realm }}</span>
        </button>
        <div v-if="!targets.length" class="sm-empty">暂无可攻击目标（需已建档、存活且五维完整）</div>
      </div>

      <footer class="sm-foot">
        <button class="sm-cancel" type="button" @click="$emit('close')">取消</button>
        <button class="sm-confirm" type="button" :disabled="!skillName" @click="confirm">
          生成「{{ selected ? '施展「' + skillName + '」鈾→攻击「' + selected + '」' : '施展「' + skillName + '」' }}」
        </button>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from './Icon.vue';
import { useDataStore } from '../store';

const props = defineProps<{ skillName: string; skillType?: string }>();
const emit = defineEmits<{ confirm: [text: string]; close: [] }>();

const store = useDataStore();
const selected = ref<string | null>(null);

interface TargetItem {
  name: string;
  kind: string;
  realm: string;
}

/** 目标列表不设交战/状态条件：stat_data 里的人物/妖兽（存活且五维完整）均可作为攻击目标。 */
const targets = computed<TargetItem[]>(() => {
  const d = store.data;
  if (!d) return [];
  const out: TargetItem[] = [];
  const push = (name: string, p: unknown, kind: string) => {
    if (!p || typeof p !== 'object') return;
    const item = p as Record<string, unknown>;
    const life = Number(item['生命'] ?? 0);
    if (!(life > 0) || !item['五维']) return;
    out.push({ name, kind, realm: String(item['境界'] ?? '') });
  };
  for (const [name, p] of Object.entries(d.人物 ?? {})) push(name, p, '人物');
  for (const [name, p] of Object.entries(d.妖兽 ?? {})) push(name, p, '妖兽');
  return out;
});

/** 预计耗灵预览：与战斗脚本一致（基础值×难度系数；气运无限蓝→0；功法减耗×0.5）。灵力由额外变量模型结算时扣减，此处仅为预览。 */
const manaPreview = computed<{ text: string; note: string } | null>(() => {
  const d = store.data;
  if (!d || !props.skillName) return null;
  const 功法 = d.主角?.功法;
  if (!功法 || typeof 功法 !== 'object') return null;
  const 耗灵基础: Record<string, Record<string, number>> = {
    攻击: { 凡: 3, 黄: 4, 玄: 5, 地: 6, 天: 8 },
    防御: { 凡: 2, 黄: 2, 玄: 3, 地: 3, 天: 4 },
    辅助: { 凡: 2, 黄: 2, 玄: 3, 地: 3, 天: 4 },
  };
  const 难度系数: Record<string, number> = { 简单: 0.5, 普通: 0.75, 困难: 1 };
  const 品阶映射: Record<string, string> = { 凡阶: '凡', 黄阶: '黄', 玄阶: '玄', 地阶: '地', 天阶: '天' };
  let 品阶 = '凡', 类型 = props.skillType === '防御' ? '防御' : props.skillType === '辅助' ? '辅助' : '攻击';
  let 功法文本 = '', 功法名 = '';
  for (const [gn, g] of Object.entries(功法)) {
    const g2 = g as Record<string, unknown>;
    const 技能 = g2?.['技能'] as Record<string, unknown> | undefined;
    if (技能 && typeof 技能 === 'object') {
      for (const sn of Object.keys(技能)) {
        if (sn === props.skillName || sn.includes(props.skillName) || props.skillName.includes(sn)) {
          品阶 = 品阶映射[String(g2?.['品阶'] ?? '凡')] || '凡';
          功法文本 = String(g2?.['特效'] ?? '') + String(g2?.['描述'] ?? '');
          功法名 = gn;
          break;
        }
      }
    }
    if (功法名) break;
  }
  if (!功法名) return null;
  let base = 耗灵基础[类型]?.[品阶] ?? 3;
  const 难度 = String(d.世界?.游戏难度 ?? '普通');
  base *= 难度系数[难度] ?? 0.75;
  const 气运 = d.主角?.气运 as Record<string, { 效果?: string }> | undefined;
  const 无限蓝 = 气运 && Object.values(气运).some(v => /无限蓝|灵力无限|法力无边|灵力不绝|灵力无穷/.test(`${v?.效果 ?? ''}`));
  if (无限蓝) return { text: '∞ 无限蓝豁免', note: '气运：耗灵 0' };
  const 减耗 = /减耗|省灵|灵力消耗减半|消耗减半|灵力消耗降低|耗灵减半/.test(功法文本);
  if (减耗) base *= 0.5;
  const cost = Math.max(1, Math.round(base * 10) / 10);
  return { text: `${cost}% 灵力（${品阶}阶·${难度}难度）`, note: 减耗 ? '功法减耗50%' : '' };
});


function confirm() {
  const text = selected.value
    ? `施展「${props.skillName}」鈾→攻击「${selected.value}」`
    : `施展「${props.skillName}」`;
  emit('confirm', text);
}
</script>

<style lang="scss" scoped>
.skill-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 10010;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
}

.skill-modal {
  width: min(360px, calc(100% - 1.5em));
  max-height: 78vh;
  display: flex;
  flex-direction: column;
  background: var(--c-bg-panel, #1a181d);
  border: 1px solid var(--c-border-gold, #6b5a3a);
  border-radius: 6px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}

.sm-head {
  display: flex;
  align-items: center;
  gap: 0.45em;
  padding: 0.55em 0.7em;
  background: linear-gradient(180deg, rgba(216, 193, 136, 0.12), rgba(216, 193, 136, 0.04));
  border-bottom: 1px solid var(--c-border-gold, #6b5a3a);
  color: var(--c-primary);
}

.sm-title {
  flex: 1;
  font-size: 0.92em;
  letter-spacing: 0.04em;
  color: var(--c-text);
}

.sm-type {
  font-size: 0.72em;
  padding: 0.04em 0.45em;
  border-radius: 2px;
  border: 1px solid var(--c-border);
  color: var(--c-text-muted);

  &[data-type='攻击'] {
    color: var(--c-danger, #c4665b);
    border-color: rgba(196, 102, 91, 0.5);
  }
  &[data-type='防御'] {
    color: var(--c-mind, #5fb3c4);
    border-color: rgba(95, 179, 196, 0.5);
  }
  &[data-type='辅助'] {
    color: var(--c-warn, #d9a441);
    border-color: rgba(217, 164, 65, 0.5);
  }
}

.sm-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.15em;
  background: transparent;
  border: none;
  color: var(--c-text-dim);
  cursor: pointer;

  &:hover {
    color: var(--c-danger);
  }
}

.sm-hint {
  margin: 0;
  padding: 0.5em 0.7em 0.2em;
  font-size: 0.76em;
  line-height: 1.5;
  color: var(--c-text-dim);
}

.sm-mana {
  display: flex;
  align-items: baseline;
  gap: 0.4em;
  margin: 0;
  padding: 0.2em 0.7em 0.5em;
  font-size: 0.78em;
  color: var(--c-mind);
  border-bottom: 1px dashed var(--c-border);

  .sm-mana-note {
    font-size: 0.85em;
    color: var(--c-warn);
  }
}

.sm-targets {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0.4em;
  display: flex;
  flex-direction: column;
  gap: 0.3em;
}

.sm-target {
  display: flex;
  align-items: center;
  gap: 0.5em;
  width: 100%;
  padding: 0.45em 0.55em;
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid var(--c-border);
  border-radius: 3px;
  cursor: pointer;
  text-align: left;
  color: var(--c-text);
  transition: border-color 0.15s, background 0.15s;

  &:hover {
    border-color: var(--c-primary-dim);
  }

  &.active {
    border-color: var(--c-primary);
    background: rgba(216, 193, 136, 0.1);
  }

  .sm-target-icon {
    color: var(--c-primary-dim);
    flex-shrink: 0;
  }

  .sm-target-name {
    flex: 1;
    min-width: 0;
    font-size: 0.86em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sm-target-meta {
    font-size: 0.7em;
    color: var(--c-text-dim);
    font-variant-numeric: tabular-nums;
  }

  .sm-target-note {
    font-size: 0.7em;
    color: var(--c-text-dim);
    font-style: italic;
  }
}

.sm-empty {
  padding: 1em;
  text-align: center;
  font-size: 0.78em;
  color: var(--c-text-dim);
  font-style: italic;
}

.sm-foot {
  display: flex;
  justify-content: flex-end;
  gap: 0.5em;
  padding: 0.55em 0.7em;
  border-top: 1px solid var(--c-border);
}

.sm-cancel {
  padding: 0.35em 0.9em;
  background: transparent;
  border: 1px solid var(--c-border);
  border-radius: 3px;
  color: var(--c-text-muted);
  font-size: 0.8em;
  cursor: pointer;

  &:hover {
    color: var(--c-text);
  }
}

.sm-confirm {
  padding: 0.35em 0.9em;
  background: linear-gradient(135deg, var(--c-primary, #d8c188), #b89a5a);
  border: 1px solid var(--c-primary, #d8c188);
  border-radius: 3px;
  color: #1a181d;
  font-size: 0.8em;
  cursor: pointer;

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}
</style>
