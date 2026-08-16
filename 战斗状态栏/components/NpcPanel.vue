<template>
  <PanelCard title="人物/妖兽" icon="person">
    <nav class="entity-tabs" aria-label="实体分类">
      <button
        class="entity-tab"
        :class="{ active: activeKind === '人物' }"
        type="button"
        :aria-pressed="activeKind === '人物'"
        @click="activeKind = '人物'"
      >
        人物 <span>{{ 人物数量 }}</span>
      </button>
      <button
        class="entity-tab"
        :class="{ active: activeKind === '妖兽' }"
        type="button"
        :aria-pressed="activeKind === '妖兽'"
        @click="activeKind = '妖兽'"
      >
        妖兽 <span>{{ 妖兽数量 }}</span>
      </button>
    </nav>

    <div v-if="activeKind === '人物' && 人物数量" class="npc-list">
      <article v-for="[name, n] in 人物条目" :key="name" class="npc-item">
        <button
          v-if="hasPortrait(name, n.性别)"
          class="npc-thumb"
          type="button"
          title="查看立绘"
          @click.stop="openPortrait(name, n.性别)"
        >
          <img :src="getPortraitUrl(name, n.性别)" :alt="name" class="npc-thumb-img" @error="onThumbError" />
        </button>
        <button
          v-else
          class="npc-thumb npc-thumb-empty"
          type="button"
          title="上传立绘"
          @click.stop="openPortrait(name, n.性别)"
        >
          <Icon name="plus" :size="16" />
        </button>
        <div class="npc-main">
          <div class="npc-head">
            <div class="npc-id">
              <div class="npc-name">{{ name }} <span v-if="n.头衔" class="npc-title">{{ n.头衔 }}</span></div>
              <div class="npc-realm">{{ n.境界 }}</div>
            </div>
            <span class="npc-rel" :data-stage="n.关系阶段">{{ n.关系阶段 }}</span>
            <button v-if="n.五维" class="wuxian-badge" type="button" :class="{ active: wuxianOpen === keyOf('人物', name) }" title="五维面板" @click.stop="toggleWuxian('人物', name)">
              <Icon name="lotus" :size="10" />
            </button>
          </div>
          <div class="npc-favor">
            <span class="fav-label">好感</span>
            <div class="fav-track"><div class="fav-fill" :style="{ width: favorPct(n.好感) + '%' }" /></div>
            <span class="fav-num">{{ n.好感 ?? 0 }}</span>
          </div>
          <div class="npc-stats"><span>命 {{ n.生命 ?? 0 }}</span><span>灵 {{ n.灵力 ?? 0 }}</span><span>修 {{ n.修为 ?? 0 }}</span><span>心 {{ n.道心 ?? 0 }}</span></div>
          <p v-if="n.性格 || n.描述" class="npc-desc"><span v-if="n.性格" class="npc-char">{{ n.性格 }}</span>{{ n.描述 }}</p>
          <Transition name="fade"><div v-if="wuxianOpen === keyOf('人物', name) && n.五维" class="wuxian-expand"><WuxianCard :data="n.五维" /></div></Transition>
        </div>
        <button class="del-btn" type="button" title="删除人物" @click.stop="onDelete('人物', name)"><Icon name="trash" :size="11" /></button>
      </article>
    </div>

    <div v-else-if="activeKind === '妖兽' && 妖兽数量" class="npc-list">
      <article v-for="[name, beast] in 妖兽条目" :key="name" class="npc-item beast-item">
        <div class="beast-mark" aria-hidden="true"><Icon name="spirit" :size="18" /></div>
        <div class="npc-main">
          <div class="npc-head">
            <div class="npc-id">
              <div class="npc-name">{{ name }} <span v-if="beast.本体 && beast.本体 !== name" class="npc-title">{{ beast.本体 }}</span></div>
              <div class="npc-realm">{{ beast.境界 }}</div>
            </div>
            <span class="beast-chip">{{ beast.灵智 ?? '无灵智' }}</span>
            <span v-if="beast.敌对状态" class="beast-chip hostile">{{ beast.敌对状态 }}</span>
            <button v-if="beast.五维" class="wuxian-badge" type="button" :class="{ active: wuxianOpen === keyOf('妖兽', name) }" title="五维面板" @click.stop="toggleWuxian('妖兽', name)">
              <Icon name="lotus" :size="10" />
            </button>
          </div>
          <div class="npc-stats"><span>命 {{ beast.生命 ?? 0 }}</span><span>灵 {{ beast.灵力 ?? 0 }}</span><span v-if="beast.状态">状态 {{ beast.状态 }}</span></div>
          <p v-if="beast.行为模式 || beast.描述" class="npc-desc"><span v-if="beast.行为模式" class="npc-char">{{ beast.行为模式 }}</span>{{ beast.描述 }}</p>
          <p v-if="beast.战利品?.length" class="loot-line">战利品：{{ beast.战利品.join('、') }}</p>
          <Transition name="fade"><div v-if="wuxianOpen === keyOf('妖兽', name) && beast.五维" class="wuxian-expand"><WuxianCard :data="beast.五维" /></div></Transition>
        </div>
        <button class="del-btn" type="button" title="删除妖兽" @click.stop="onDelete('妖兽', name)"><Icon name="trash" :size="11" /></button>
      </article>
    </div>

    <div v-else class="empty-hint"><Icon :name="activeKind === '人物' ? 'person' : 'spirit'" :size="14" /> {{ activeKind === '人物' ? '暂无相识之人' : '暂无野生妖兽' }}</div>

    <PortraitModal v-if="portraitName" :char-name="portraitName" :gender="portraitGender" @close="closePortrait" />
  </PanelCard>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import _ from 'lodash';
import Icon from './Icon.vue';
import PanelCard from './PanelCard.vue';
import PortraitModal from './PortraitModal.vue';
import { hasPortrait, getPortraitUrl } from '../portraitService';
import { deleteStatEntry } from '../services/deleteEntry';
import type { NPC, 妖兽 } from '../store';
import WuxianCard from './WuxianCard.vue';

const props = defineProps<{ 人物: Record<string, NPC>; 妖兽: Record<string, 妖兽> }>();
const activeKind = ref<'人物' | '妖兽'>('人物');
const 人物条目 = computed(() => Object.entries(props.人物 ?? {}));
const 妖兽条目 = computed(() => Object.entries(props.妖兽 ?? {}));
const 人物数量 = computed(() => 人物条目.value.length);
const 妖兽数量 = computed(() => 妖兽条目.value.length);
const wuxianOpen = ref<string | null>(null);
const portraitName = ref<string | null>(null);
const portraitGender = ref<string | undefined>(undefined);

function keyOf(kind: '人物' | '妖兽', name: string) { return `${kind}:${name}`; }
function toggleWuxian(kind: '人物' | '妖兽', name: string) {
  const key = keyOf(kind, name);
  wuxianOpen.value = wuxianOpen.value === key ? null : key;
}
function onThumbError(e: Event) { (e.target as HTMLImageElement).style.display = 'none'; }
function openPortrait(name: string, gender?: string) { portraitName.value = name; portraitGender.value = gender; }
function closePortrait() { portraitName.value = null; }
async function onDelete(kind: '人物' | '妖兽', name: string) {
  if (!confirm(`确定删除${kind}「${name}」？此操作同步到楼层变量。`)) return;
  await deleteStatEntry(kind, name);
}
function favorPct(v: number): number { return _.clamp(Number(v) || 0, 0, 100); }
</script>

<style lang="scss" scoped>
.entity-tabs { display: flex; gap: 0.35em; margin-bottom: 0.65em; border-bottom: 1px solid var(--c-border); }
.entity-tab { padding: 0.35em 0.65em; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--c-text-muted); cursor: pointer; font: inherit; font-size: 0.82em; }
.entity-tab span { margin-left: 0.25em; color: var(--c-text-dim); font-variant-numeric: tabular-nums; }
.entity-tab.active { color: var(--c-primary); border-bottom-color: var(--c-primary); }
.npc-list { display: flex; flex-direction: column; gap: 0.6em; }
.npc-item { display: flex; align-items: flex-start; gap: 0.5em; padding: 0.5em 2.2em 0.5em 0.65em; position: relative; background: rgba(0, 0, 0, 0.2); border: 1px solid var(--c-border); border-radius: 3px; }
.npc-thumb, .beast-mark { flex-shrink: 0; width: 2.8em; height: 3.5em; border-radius: 3px; border: 1px solid var(--c-border-gold, #6b5a3a); background: rgba(0, 0, 0, 0.3); }
.npc-thumb { overflow: hidden; cursor: pointer; padding: 0; display: flex; align-items: center; justify-content: center; transition: transform 0.15s; }
.npc-thumb:hover { transform: scale(1.05); border-color: var(--c-primary); }
.npc-thumb-img { width: 100%; height: 100%; object-fit: cover; }
.npc-thumb-empty, .beast-mark { color: var(--c-text-dim); }
.beast-mark { display: flex; align-items: center; justify-content: center; color: var(--c-warn); background: rgba(120, 54, 29, 0.18); }
.npc-main { flex: 1; min-width: 0; }
.npc-head { display: flex; align-items: center; gap: 0.5em; }
.npc-id { flex: 1; min-width: 0; }
.npc-name { color: var(--c-text); font-size: 0.94em; }
.npc-title { margin-left: 0.4em; font-size: 0.76em; color: var(--c-text-muted); }
.npc-realm { font-size: 0.76em; color: var(--c-warn); }
.npc-rel, .beast-chip { font-size: 0.72em; padding: 0.05em 0.4em; border-radius: 2px; color: var(--c-luck); border: 1px solid rgba(168, 136, 212, 0.4); background: rgba(168, 136, 212, 0.06); }
.beast-chip { color: var(--c-warn); border-color: rgba(216, 193, 136, 0.38); background: rgba(216, 193, 136, 0.06); }
.beast-chip.hostile { color: var(--c-danger); border-color: rgba(196, 102, 91, 0.55); }
.npc-favor { display: flex; align-items: center; gap: 0.5em; margin-top: 0.45em; font-size: 0.74em; color: var(--c-text-muted); }
.fav-track { flex: 1; height: 4px; background: var(--c-border); border-radius: 2px; overflow: hidden; }
.fav-fill { height: 100%; background: linear-gradient(90deg, var(--c-danger), #e08a7e); box-shadow: 0 0 5px rgba(196, 102, 91, 0.4); }
.fav-num { font-variant-numeric: tabular-nums; color: var(--c-text); }
.npc-stats { display: flex; flex-wrap: wrap; gap: 0.9em; margin-top: 0.4em; font-size: 0.72em; color: var(--c-text-dim); font-variant-numeric: tabular-nums; }
.npc-desc, .loot-line { margin: 0.35em 0 0; font-size: 0.8em; line-height: 1.5; color: var(--c-text-muted); }
.npc-char { color: var(--c-accent); margin-right: 0.3em; }
.loot-line { color: var(--c-warn); }
.wuxian-badge { display: inline-flex; align-items: center; justify-content: center; width: 1.7em; height: 1.7em; padding: 0; flex-shrink: 0; color: var(--c-text-dim); background: rgba(0, 0, 0, 0.2); border: 1px solid var(--c-border); border-radius: 50%; cursor: pointer; }
.wuxian-badge:hover, .wuxian-badge.active { color: var(--c-primary); border-color: var(--c-primary); background: rgba(216, 193, 136, 0.1); }
.wuxian-expand { margin-top: 0.5em; padding: 0.5em; border-top: 1px solid var(--c-border); background: rgba(0, 0, 0, 0.14); }
.del-btn { position: absolute; top: 0.35em; right: 0.35em; display: inline-flex; align-items: center; justify-content: center; padding: 0.25em; line-height: 0; color: var(--c-text-dim); background: rgba(0, 0, 0, 0.3); border: 1px solid var(--c-border); border-radius: 3px; cursor: pointer; }
.del-btn:hover { color: #f3e6d0; background: rgba(196, 102, 91, 0.65); border-color: rgba(196, 102, 91, 0.6); }
</style>
