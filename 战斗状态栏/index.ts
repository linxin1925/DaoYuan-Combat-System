import { waitUntil } from 'async-wait-until';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import './global.css';
import { initPortraits } from './portraitService';

$(async () => {
  await waitGlobalInitialized('Mvu');
  await waitUntil(() => _.has(getVariables({ type: 'message' }), 'stat_data'), { timeout: 30_000 });

  // 异步加载远程立绘库（不阻塞渲染，fetch 成功后自动刷新）
  void initPortraits();

  const app = createApp(App);
  app.use(createPinia());

  // 清理可能的僵尸 app 实例，避免消息编辑或重复渲染时二次挂载失败。
  const mountEl = document.getElementById('app');
  if (mountEl) {
    const stale = (mountEl as any).__vue_app__;
    if (stale) { try { stale.unmount(); } catch {} delete (mountEl as any).__vue_app__; }
    mountEl.innerHTML = '';
  }
  app.mount('#app');

  $(window).on('pagehide', () => app.unmount());

  // 仅供本地源码开发热重载，生产包会被 tree-shake。
  if (import.meta.env.DEV) {
    let pending = false;
    const es = new EventSource('http://127.0.0.1:5174/__sb_reload');
    es.addEventListener('message', () => {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        try {
          const id = getCurrentMessageId();
          if (id != null) (window as any).TavernHelper?.refreshOneMessage?.(id);
        } catch {}
        pending = false;
      }, 400);
    });
    $(window).on('pagehide', () => es.close());
  }
});
