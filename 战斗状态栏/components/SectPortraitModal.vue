<template>
  <div class="sect-portrait-overlay" @click.self="$emit('close')">
    <section class="sect-portrait-modal" role="dialog" aria-modal="true" :aria-label="`${sectName}宗门图集`">
      <header>
        <div><span>宗门图集</span><strong>{{ sectName }}</strong></div>
        <button type="button" aria-label="关闭" @click="$emit('close')">×</button>
      </header>

      <div class="sect-portrait-preview">
        <img v-if="currentUrl && !imageFailed" :src="currentUrl" :alt="sectName" @error="imageFailed = true" />
        <div v-else><Icon name="mountain" :size="28" /><span>暂无宗门立绘</span></div>
      </div>

      <div v-if="portraits.length > 1" class="sect-portrait-thumbnails" aria-label="宗门立绘备选">
        <button
          v-for="(url, index) in portraits"
          :key="`${index}:${url}`"
          type="button"
          :class="{ active: index === selectedIndex }"
          :aria-label="`选择第 ${index + 1} 幅立绘`"
          :aria-pressed="index === selectedIndex"
          @click="select(index)"
        ><img :src="url" alt="" /><span>{{ index + 1 }}</span></button>
      </div>

      <div class="sect-portrait-source">
        {{ customUrls.length ? `玩家自定义图集 · ${customUrls.length} 幅` : (portraits.length ? `默认图集 · ${portraits.length} 幅` : '尚未配置') }}
      </div>

      <label class="sect-portrait-upload">
        <Icon name="plus" :size="13" />添加本地图片
        <input type="file" accept="image/*" @change="uploadFile" />
      </label>

      <div class="sect-portrait-url">
        <input v-model="urlDraft" type="url" placeholder="或添加图片 URL" @keydown.enter="applyUrl" />
        <button type="button" :disabled="!urlDraft.trim()" @click="applyUrl">添加</button>
      </div>

      <div v-if="customUrls.length" class="sect-portrait-actions">
        <button type="button" @click="removeCurrent">删除当前图片</button>
        <button type="button" @click="resetCustom">清空图集并恢复默认</button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from './Icon.vue';
import {
  addCustomSectPortrait,
  getCustomSectPortraits,
  getDefaultSectPortraits,
  getSectPortraitIndex,
  removeCustomSectPortraitAt,
  removeCustomSectPortraits,
  setSectPortraitIndex,
} from '../sectPortraitService';

const props = defineProps<{ sectName: string; defaultUrls?: unknown }>();
const emit = defineEmits<{ close: []; changed: [] }>();
const version = ref(0);
const urlDraft = ref('');
const imageFailed = ref(false);
const customUrls = computed(() => { version.value; return getCustomSectPortraits(props.sectName); });
const defaultPortraits = computed(() => getDefaultSectPortraits(props.sectName, props.defaultUrls));
const portraits = computed(() => customUrls.value.length ? customUrls.value : defaultPortraits.value);
const selectedIndex = computed(() => { version.value; return getSectPortraitIndex(props.sectName, portraits.value.length); });
const currentUrl = computed(() => portraits.value[selectedIndex.value] || '');

function refresh() {
  imageFailed.value = false;
  version.value++;
  emit('changed');
}

function add(url: string) {
  try {
    addCustomSectPortrait(props.sectName, url);
  } catch {
    alert('宗门图集存储空间不足，请删除一张已有图片后重试');
    return;
  }
  const next = getCustomSectPortraits(props.sectName);
  setSectPortraitIndex(props.sectName, Math.max(0, next.length - 1));
  refresh();
}

function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const source = new Image();
    source.onload = () => {
      const maxSide = 1440;
      const scale = Math.min(1, maxSide / Math.max(source.naturalWidth, source.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) return reject(new Error('canvas unavailable'));
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/webp', 0.84));
      URL.revokeObjectURL(source.src);
    };
    source.onerror = () => reject(new Error('image decode failed'));
    source.src = URL.createObjectURL(file);
  });
}

async function uploadFile(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) return alert('图片文件过大，请选择小于5MB的图片');
  if (!file.type.startsWith('image/')) return alert('请选择有效的图片文件');
  try {
    add(await compressImage(file));
  } catch {
    alert('无法读取或压缩这张图片');
  }
}

function applyUrl() {
  const url = urlDraft.value.trim();
  if (!url) return;
  add(url);
  urlDraft.value = '';
}

function select(index: number) {
  setSectPortraitIndex(props.sectName, index);
  refresh();
}

function removeCurrent() {
  if (!confirm(`删除“${props.sectName}”图集中的当前图片？`)) return;
  removeCustomSectPortraitAt(props.sectName, selectedIndex.value);
  refresh();
}

function resetCustom() {
  if (!confirm(`清空“${props.sectName}”的自定义图集并恢复默认图？`)) return;
  removeCustomSectPortraits(props.sectName);
  refresh();
}
</script>

<style scoped lang="scss">
.sect-portrait-overlay { position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; padding: 1em; background: rgba(2, 4, 7, 0.78); backdrop-filter: blur(5px); }
.sect-portrait-modal { width: min(92vw, 34em); max-height: 90vh; overflow: auto; padding: 0.9em; color: var(--c-text); background: var(--c-surface); border: 1px solid var(--c-border-gold); border-radius: 5px; box-shadow: 0 18px 54px rgba(0,0,0,.58); }
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: .7em; span { display:block; color:var(--c-text-dim); font-size:.62em; } strong { color:var(--c-primary); } button { color:var(--c-text-muted); background:none; border:0; font-size:1.35em; cursor:pointer; } }
.sect-portrait-preview { min-height: 12em; display:grid; place-items:center; overflow:hidden; background:#080b10; border:1px solid var(--c-border); img { display:block; max-width:100%; max-height:56vh; object-fit:contain; } > div { display:grid; justify-items:center; gap:.4em; color:var(--c-text-dim); font-size:.75em; } }
.sect-portrait-thumbnails { display:grid; grid-template-columns:repeat(auto-fill,minmax(5.6em,1fr)); gap:.38em; margin-top:.5em; button { position:relative; padding:0; overflow:hidden; aspect-ratio:16/9; background:#080b10; border:1px solid var(--c-border); border-radius:3px; cursor:pointer; img { width:100%; height:100%; display:block; object-fit:cover; } span { position:absolute; right:.2em; bottom:.16em; padding:.08em .3em; color:var(--c-text); background:rgba(4,7,11,.82); font-size:.58em; } &.active { border-color:var(--c-primary); box-shadow:inset 0 0 0 1px var(--c-primary-dim); } } }
.sect-portrait-source { margin:.45em 0 .7em; color:var(--c-text-dim); font-size:.66em; text-align:center; }
.sect-portrait-upload, .sect-portrait-url button, .sect-portrait-actions button { min-height:2.35em; display:flex; align-items:center; justify-content:center; gap:.35em; color:var(--c-primary); background:rgba(216,193,136,.06); border:1px solid var(--c-border-gold); border-radius:3px; font:inherit; font-size:.72em; cursor:pointer; }
.sect-portrait-upload { input { display:none; } }
.sect-portrait-url { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:.4em; margin-top:.5em; input { min-width:0; padding:.5em .65em; color:var(--c-text); background:rgba(0,0,0,.25); border:1px solid var(--c-border); border-radius:3px; } button { padding:0 .8em; } }
.sect-portrait-actions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.4em; margin-top:.5em; button { color:var(--c-danger); border-color:color-mix(in srgb,var(--c-danger) 45%,transparent); } }
button:disabled { opacity:.45; cursor:not-allowed; }
button:focus-visible { outline:2px solid var(--c-primary); outline-offset:2px; }
</style>
