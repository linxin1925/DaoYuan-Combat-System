<template>
  <div v-if="visible" class="notice-overlay" @click.self="visible = false">
    <div class="notice-modal">
      <header class="notice-head">
        <Icon name="scroll" :size="14" />
        <span class="notice-title">状态栏公告{{ notice?.version ? ' v' + notice?.version : '' }}{{ notice?.date ? ' · ' + notice?.date : '' }}</span>
        <button class="notice-close" type="button" @click="visible = false"><Icon name="close" :size="14" /></button>
      </header>
      <div class="notice-body">
        <section v-for="(text, title) in notice?.tabs || {}" :key="title" class="notice-section">
          <h4 class="notice-sec-title">{{ title }}</h4>
          <p class="notice-sec-text">{{ text }}</p>
        </section>
        <div v-if="!hasSections" class="notice-loading">暂无公告内容</div>
      </div>
      <a v-if="notice?.wiki" class="notice-wiki" :href="notice.wiki" target="_blank" rel="noopener"><Icon name="taiji" :size="16" /><span>道渊 WIKI</span></a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import Icon from './Icon.vue';

const visible = ref(false);
const notice = ref<any>(null);
const hasSections = computed(() => notice.value?.tabs && Object.keys(notice.value.tabs).length > 0);

async function load() {
  try {
    let res = await fetch('https://cdn.jsdelivr.net/gh/linxin1925/daoyuan@main/src/%E9%81%93%E6%B8%8A%E7%8A%B6%E6%80%81%E6%A0%8F%E6%B5%8B%E8%AF%95%E7%89%88/V1.9.2/gonggao-v1.9.2.json?v=1.9.2', { cache: 'no-cache' });
    if (!res.ok) {
      res = await fetch('https://raw.githubusercontent.com/linxin1925/daoyuan/main/src/%E9%81%93%E6%B8%8A%E7%8A%B6%E6%80%81%E6%A0%8F%E6%B5%8B%E8%AF%95%E7%89%88/V1.9.2/gonggao-v1.9.2.json?v=1.9.2', { cache: 'no-cache' });
    }
    if (res.ok) {
      const data = await res.json();
      if (data?.tabs) notice.value = data;
    }
  } catch { /* 公告加载失败静默 */ }
}

defineExpose({ open() { visible.value = true; } });
onMounted(load);
</script>

<style>
.notice-overlay{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:1em}
.notice-modal{width:min(440px,100%);max-height:80vh;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(216,193,136,0.06),transparent 30%),var(--c-surface);border:1px solid var(--c-border-gold);border-radius:6px;box-shadow:0 12px 40px rgba(0,0,0,.6);overflow:hidden}
.notice-head{display:flex;align-items:center;gap:.5em;padding:.7em .9em;border-bottom:1px solid var(--c-border);background:linear-gradient(90deg,rgba(216,193,136,0.06),transparent 60%);color:var(--c-primary)}
.notice-title{flex:1;font-size:.95em;letter-spacing:.06em}
.notice-close{display:inline-flex;align-items:center;justify-content:center;padding:.25em;line-height:0;color:var(--c-text-muted);background:rgba(0,0,0,0);border:none;cursor:pointer}
.notice-close:hover{color:var(--c-primary)}
.notice-body{flex:1;overflow-y:auto;padding:.8em .9em;display:flex;flex-direction:column;gap:.9em}
.notice-section{display:flex;flex-direction:column;gap:.35em}
.notice-sec-title{margin:0;color:var(--c-primary);font-size:.88em;letter-spacing:.05em;border-left:3px solid var(--c-border-gold);padding-left:.5em}
.notice-sec-text{margin:0;white-space:pre-wrap;color:var(--c-text);font-size:.84em;line-height:1.6}
.notice-loading{display:flex;align-items:center;justify-content:center;gap:.5em;padding:1.2em;color:var(--c-text-muted);font-size:.85em}
.notice-wiki{display:flex;align-items:center;justify-content:center;gap:.4em;padding:.6em;font-size:.95em;color:var(--c-primary);background:linear-gradient(135deg,rgba(216,193,136,.08),rgba(216,193,136,.2));border:1px solid var(--c-border-gold);border-radius:4px;text-decoration:none;letter-spacing:.06em;transition:background .2s,box-shadow .2s}
.notice-wiki:hover{background:linear-gradient(135deg,rgba(216,193,136,.15),rgba(216,193,136,.3));box-shadow:0 0 12px rgba(216,193,136,.25)}
</style>
