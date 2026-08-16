<template>
  <PanelCard title="功法" icon="scroll">
    <template #action-left>
      <button
        slot="action-left"
        class="combat-autonomy-action"
        type="button"
        title="填写「AI自主裁决·后果自负」；发送后主角可能真实死亡"
        @click="fillCombatAutonomyCommand"
      >
        <span>AI自主裁决</span>
      </button>
    </template>
    <div v-if="count" class="gongfa-list">
      <article v-for="[name, g] in entries" :key="name" class="gf-item">
        <div class="gf-head">
          <span class="gf-name">{{ name }}</span>
          <span v-if="g.类型" class="gf-tag">{{ g.类型 }}</span>
          <span v-if="g.境界" class="gf-tag gf-realm">{{ g.境界 }}</span>
        </div>
        <div v-if="g.熟练度" class="gf-prof">
          <span>熟练</span>
          <div class="prof-track"><div class="prof-fill" :style="{ width: profPct(g.熟练度) + '%' }" /></div>
          <span class="prof-num">{{ g.熟练度 }}</span>
        </div>
        <p v-if="g.描述" class="gf-desc">{{ g.描述 }}</p>
        <div v-if="skills(g).length" class="gf-skills">
          <button
            v-for="s in skills(g)"
            :key="s.name"
            class="gf-skill"
            :data-type="s.type"
            type="button"
            :title="s.desc ? s.desc : (s.type + '技能')"
            @click="onSkillClick(name, s)"
          >
            <span class="skill-name">{{ s.name }}</span>
            <span class="skill-type">{{ s.type }}</span>
          </button>
        </div>
      </article>
    </div>
    <div v-else class="empty-hint"><Icon name="scroll" :size="14" /> 尚未修习功法</div>

    <SkillCastModal
      v-if="castingSkill"
      :skill-name="castingSkill"
      @confirm="onCastConfirm"
      @close="castingSkill = null"
    />
  </PanelCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import _ from 'lodash';
import Icon from './Icon.vue';
import PanelCard from './PanelCard.vue';
import SkillCastModal from './SkillCastModal.vue';
import { insertIntoInput } from '../skillService';
import type { 功法详情 } from '../store';

const props = defineProps<{ 功法: Record<string, 功法详情> }>();
const entries = computed(() => Object.entries(props.功法 ?? {}));
const count = computed(() => entries.value.length);

function profPct(v: number): number {
  return _.clamp((Number(v) || 0) / 100 * 100, 0, 100);
}

interface SkillItem {
  name: string;
  type: string;
  desc: string;
}

function skills(g: 功法详情): SkillItem[] {
  const 技能 = g?.技能;
  if (!技能 || typeof 技能 !== 'object') return [];
  return Object.entries(技能).map(([技能名, sk]) => ({
    name: 技能名,
    type: String(sk?.类型 ?? '攻击'),
    desc: String(sk?.描述 ?? ''),
  }));
}

const castingSkill = ref<string | null>(null);

function fillCombatAutonomyCommand() {
  const ok = insertIntoInput('「AI自主裁决·后果自负」');
  if (ok && typeof toastr !== 'undefined') {
    toastr.warning('已填写AI自主裁决协议；发送即确认后果自负，主角可能真实死亡。');
  }
}

function onSkillClick(功法名: string, s: SkillItem) {
  if (s.type === '攻击') {
    castingSkill.value = s.name;
    return;
  }
  // 防御/辅助技能：直接对自己施展（buff），写入输入框
  const text = `施展${s.name}`;
  const ok = insertIntoInput(text);
  if (ok && typeof toastr !== 'undefined') {
    toastr.success(`已在输入框生成「${text}」，可补充目标或直接发送`);
  } else if (ok) {
    alert(`已在输入框生成「${text}」`);
  }
}

function onCastConfirm(text: string) {
  castingSkill.value = null;
  const ok = insertIntoInput(text);
  if (ok && typeof toastr !== 'undefined') {
    toastr.success(`已在输入框生成「${text}」，可补充其他内容后发送`);
  } else if (ok) {
    alert(`已在输入框生成「${text}」`);
  }
}
</script>

<style lang="scss" scoped>
.gongfa-list {
  display: flex;
  flex-direction: column;
  gap: 0.6em;
}

.combat-autonomy-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.05em 0.45em;
  color: var(--c-danger);
  background: rgba(196, 102, 91, 0.06);
  border: 1px solid rgba(196, 102, 91, 0.4);
  border-radius: 2px;
  font: inherit;
  font-size: 0.72em;
  line-height: 1.6;
  letter-spacing: 0.02em;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s, background 0.15s, border-color 0.15s;

  &:hover,
  &:focus-visible {
    background: rgba(196, 102, 91, 0.14);
    border-color: var(--c-danger);
    outline: none;
  }
}

.gf-item {
  padding: 0.5em 0.65em;
  background: rgba(216, 193, 136, 0.04);
  border: 1px solid var(--c-border);
  border-radius: 3px;
}

.gf-head {
  display: flex;
  align-items: center;
  gap: 0.45em;
  flex-wrap: wrap;

  .gf-name {
    color: var(--c-primary);
    font-size: 0.96em;
    letter-spacing: 0.04em;
  }
  .gf-tag {
    font-size: 0.74em;
    color: var(--c-text-muted);
    padding: 0.03em 0.4em;
    border: 1px solid var(--c-border);
    border-radius: 2px;
  }
  .gf-realm {
    color: var(--c-warn);
    border-color: rgba(217, 164, 65, 0.4);
  }
}

.gf-prof {
  display: flex;
  align-items: center;
  gap: 0.5em;
  margin-top: 0.4em;
  font-size: 0.76em;
  color: var(--c-text-muted);

  .prof-track {
    flex: 1;
    height: 4px;
    background: var(--c-border);
    border-radius: 2px;
    overflow: hidden;
  }
  .prof-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--c-primary-dim), var(--c-primary));
  }
  .prof-num {
    font-variant-numeric: tabular-nums;
    color: var(--c-text);
  }
}

.gf-desc {
  margin: 0.35em 0 0;
  font-size: 0.82em;
  line-height: 1.5;
  color: var(--c-text-muted);
}

.gf-skills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3em;
  margin-top: 0.45em;
}

/* 与状态栏标签体系统一：主题色淡底 + 主题色边框 + 主题色文字，2px 圆角，紧凑间距 */
.gf-skill {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  padding: 0.05em 0.45em;
  border-radius: 2px;
  border: 1px solid var(--c-border);
  font-family: inherit;
  font-size: 0.72em;
  line-height: 1.6;
  cursor: pointer;
  transition: color 0.15s, background 0.15s, border-color 0.15s;

  .skill-type {
    font-size: 0.9em;
    opacity: 0.85;
  }

  &[data-type='攻击'] {
    color: var(--c-danger);
    border-color: rgba(196, 102, 91, 0.4);
    background: rgba(196, 102, 91, 0.06);

    &:hover {
      background: rgba(196, 102, 91, 0.14);
      border-color: var(--c-danger);
    }
  }
  &[data-type='防御'] {
    color: var(--c-mind);
    border-color: rgba(95, 179, 196, 0.4);
    background: rgba(95, 179, 196, 0.06);

    &:hover {
      background: rgba(95, 179, 196, 0.14);
      border-color: var(--c-mind);
    }
  }
  &[data-type='辅助'] {
    color: var(--c-warn);
    border-color: rgba(217, 164, 65, 0.4);
    background: rgba(217, 164, 65, 0.06);

    &:hover {
      background: rgba(217, 164, 65, 0.14);
      border-color: var(--c-warn);
    }
  }
}
</style>
