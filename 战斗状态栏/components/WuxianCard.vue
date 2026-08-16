<template>
  <div class="wuxian-card">
    <!-- 雷达图 -->
    <canvas ref="radar" class="radar" :width="雷达size" :height="雷达size" />

    <!-- 右：五维条目 -->
    <div class="wuxian-bars">
      <div v-for="item in 条目" :key="item.key" class="wuxian-row">
        <span class="wu-label" :style="{ color: item.color }">{{ item.label }}</span>
        <div class="wu-bar-wrap">
          <div class="wu-bar-track">
            <div
              class="wu-bar-fill"
              :style="{ width: item.pct + '%', '--wu-color': item.color }"
            />
          </div>
        </div>
        <span class="wu-total">{{ item.合计 }}</span>
        <span class="wu-detail">
          <span class="base-chip">基 {{ item.基础 }}</span>
          <span
            v-for="(pv, pk) in item.加成来源"
            :key="pk"
            class="add-chip"
            :title="`${pk}: +${pv}`"
          >
            +{{ pv }}
          </span>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onMounted, nextTick } from 'vue';
import _ from 'lodash';
import type { 五维 } from '../store';

const props = defineProps<{ data: 五维 | null | undefined }>();

const 雷达size = 120;
const 雷达中心 = 雷达size / 2;
const 雷达半径 = 48;

const 维序 = ['攻伐', '御守', '遁速', '神魂', '灵压'] as const;
const 维label: Record<string, string> = { 攻伐: '攻', 御守: '御', 遁速: '速', 神魂: '魂', 灵压: '压' };
const 维color: Record<string, string> = { 攻伐: '#d94535', 御守: '#4f8fba', 遁速: '#56a87b', 神魂: '#b87cd4', 灵压: '#d4a535' };

const maxVal = computed(() => {
  if (!props.data) return 100;
  const vals = 维序.map(k => props.data?.[k]?.合计 ?? 0);
  const mx = Math.max(...vals, 1);
  return Math.ceil(mx / 50) * 50 || 100;
});

const 条目 = computed(() => {
  if (!props.data) return [];
  return 维序.map(k => {
    const v = props.data?.[k];
    const total = v?.合计 ?? 0;
    const base = v?.基础 ?? 0;
    const srcs = v?.加成来源 ?? {};
    return {
      key: k,
      label: 维label[k],
      color: 维color[k],
      pct: Math.min(_.clamp((total / maxVal.value) * 100, 0, 100), 100),
      合计: total,
      基础: base,
      加成来源: srcs,
    };
  });
});

const radar = ref<HTMLCanvasElement | null>(null);

/** 计算五边形顶点坐标(顶=灵压，顺时针) */
function 顶点(i: number, r: number): [number, number] {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  return [雷达中心 + r * Math.cos(angle), 雷达中心 + r * Math.sin(angle)];
}

function drawRadar() {
  const cvs = radar.value;
  if (!cvs) return;
  const ctx = cvs.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, 雷达size, 雷达size);

  // 背景五边形网格（3层）
  for (let level = 1; level <= 3; level++) {
    const r = (雷达半径 / 3) * level;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const [x, y] = 顶点(i, r);
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(216, 193, 136, 0.15)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 轴线（中心到顶点）
  for (let i = 0; i < 5; i++) {
    const [x, y] = 顶点(i, 雷达半径);
    ctx.beginPath();
    ctx.moveTo(雷达中心, 雷达中心);
    ctx.lineTo(x, y);
    ctx.strokeStyle = 'rgba(216, 193, 136, 0.12)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }

  // 数据多边形
  if (props.data && maxVal.value > 0) {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const k = 维序[i];
      const v = props.data[k]?.合计 ?? 0;
      const r = (v / maxVal.value) * 雷达半径;
      const [x, y] = 顶点(i, Math.max(r, 2));
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(111, 179, 154, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(111, 179, 154, 0.08)';
    ctx.fill();

    // 顶点
    for (let i = 0; i < 5; i++) {
      const k = 维序[i];
      const v = props.data[k]?.合计 ?? 0;
      const r2 = (v / maxVal.value) * 雷达半径;
      const [x2, y2] = 顶点(i, Math.max(r2, 2));
      ctx.beginPath();
      ctx.arc(x2, y2, 3, 0, Math.PI * 2);
      ctx.fillStyle = 维color[k];
      ctx.fill();
    }
  }

  // 顶点标签
  for (let i = 0; i < 5; i++) {
    const [x, y] = 顶点(i, 雷达半径 + 14);
    ctx.fillStyle = 'rgba(216, 193, 136, 0.7)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(维label[维序[i]], x, y);
  }
}

onMounted(() => { nextTick(drawRadar); });
watch(() => props.data, () => { nextTick(drawRadar); }, { deep: true });
</script>

<style lang="scss" scoped>
.wuxian-card {
  display: flex;
  gap: 0.8em;
  align-items: center;
}

.radar {
  flex-shrink: 0;
  border-radius: 6px;
}

.wuxian-bars {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.4em;
}

.wuxian-row {
  display: flex;
  align-items: center;
  gap: 0.4em;
  font-size: 0.8em;
}

.wu-label {
  width: 1.4em;
  text-align: center;
  font-weight: 600;
  font-size: 0.9em;
  flex-shrink: 0;
}

.wu-bar-wrap {
  flex: 1;
  min-width: 0;
}

.wu-bar-track {
  height: 5px;
  background: rgba(0, 0, 0, 0.35);
  border-radius: 2px;
  overflow: hidden;

  .wu-bar-fill {
    height: 100%;
    background: var(--wu-color);
    border-radius: 2px;
    transition: width 0.5s cubic-bezier(0.25, 0.8, 0.25, 1);
    box-shadow: 0 0 5px color-mix(in srgb, var(--wu-color) 50%, transparent);
  }
}

.wu-total {
  width: 2.4em;
  text-align: right;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--c-text);
  flex-shrink: 0;
}

.wu-detail {
  display: flex;
  gap: 0.15em;
  flex-wrap: wrap;
  max-width: 12em;

  .base-chip {
    font-size: 0.68em;
    padding: 0.05em 0.3em;
    border-radius: 3px;
    background: rgba(216, 193, 136, 0.1);
    color: var(--c-primary);
    white-space: nowrap;
  }

  .add-chip {
    font-size: 0.66em;
    padding: 0.05em 0.3em;
    border-radius: 3px;
    background: rgba(111, 179, 154, 0.1);
    color: var(--c-accent);
    white-space: nowrap;
    cursor: default;
  }
}
</style>
