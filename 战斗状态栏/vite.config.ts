import { defineConfig, type Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// CDN 映射：与现产物一致
const CDN = {
  pinia: 'https://testingcf.jsdelivr.net/npm/pinia/+esm',
  'async-wait-until': 'https://testingcf.jsdelivr.net/npm/async-wait-until/+esm',
};

/**
 * 把 `import { createApp, ref } from 'vue'` 改写为 `const { createApp, ref } = window.Vue`
 * 把 `import _ from 'lodash'` 改写为 `const _ = window._`
 *
 * 原因：酒馆 iframe 外壳已注入全局 Vue（vue.runtime.global）和 _（lodash，predefine 代理 window.parent._）。
 * 若改走 CDN ESM，会加载第二份 vue/pinia 实例，pinia 注册到错误实例上；lodash 也会重复加载。
 * 现产物（webpack）就是把 vue/lodash external 到全局，这里用 transform 模拟。
 */
function externalToGlobalPlugin(): Plugin {
  return {
    name: 'external-to-global',
    enforce: 'pre',
    transform(code, id) {
      if (!/\.[jt]s$|\.vue/.test(id)) return null;
      let out = code;
      // import { a, b as c } from 'vue'  ->  const { a, b: c } = window.Vue
      out = out.replace(
        /import\s*\{([^}]+)\}\s*from\s*['"]vue['"];?/g,
        (_m, spec: string) => `const { ${spec.trim().replace(/\bas\b/g, ':')} } = window.Vue;`,
      );
      // import _ from 'lodash'  ->  const _ = window._
      out = out.replace(
        /import\s+(\w+)\s+from\s*['"]lodash['"];?/g,
        (_m, name: string) => `const ${name} = window._;`,
      );
      // import { x } from 'lodash'  ->  const { x } = window._
      out = out.replace(
        /import\s*\{([^}]+)\}\s*from\s*['"]lodash['"];?/g,
        (_m, spec: string) => `const { ${spec.trim().replace(/\bas\b/g, ':')} } = window._;`,
      );
      return out !== code ? out : null;
    },
  };
}

/**
 * dev 模式热重载通知：文件变动时通过 SSE 通知酒馆 iframe，
 * iframe 收到后调用 TavernHelper.refreshOneMessage(getCurrentMessageId()) 重渲染自身。
 *
 * 原因：blob/srcdoc iframe 不在 vite HMR 网络里（import.meta.hot 不可用），
 * 无法靠 vite 原生 HMR 自动更新。用 SSE 做一条 Node->iframe 的通知通道。
 */
function hotReloadNotifyPlugin(): Plugin {
  const clients = new Set<any>();
  return {
    name: 'hot-reload-notify',
    apply: 'serve',
    configureServer(server) {
      // 前置中间件：在 vite 默认中间件之前拦截 SSE 请求
      server.middlewares.use((req, res, next) => {
        if (req.url === '/__sb_reload') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          });
          res.write('retry: 2000\n\n');
          clients.add(res);
          req.on('close', () => clients.delete(res));
          return;
        }
        next();
      });
      // 文件变动后通知所有客户端
      server.watcher.on('change', () => {
        for (const c of clients) {
          try { c.write('data: reload\n\n'); } catch {}
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isDev = mode === 'development' || process.env.VITE_DEV === '1';
  const isBrowserPreview = process.env.VITE_BROWSER_PREVIEW === '1';

  return {
    // 状态栏在酒馆 iframe 内运行，base 用绝对路径指向 dev server（开发态）或相对（生产态内联）
    base: isDev ? 'http://127.0.0.1:5174/' : './',
    plugins: [
      ...(!isBrowserPreview ? [externalToGlobalPlugin()] : []),
      vue({
        template: {
          compilerOptions: {
            isCustomElement: tag => tag.startsWith('daoyuan-'),
          },
        },
      }),
      // dev 模式：SSE 热重载通知
      ...(isDev && !isBrowserPreview ? [hotReloadNotifyPlugin()] : []),
      // 生产态：把 JS/CSS 内联进单个 index.html（与现产物结构一致）
      ...(isDev ? [] : [viteSingleFile({ inlinePattern: ['**/*.js', '**/*.css'] })]),
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname),
        // dev 模式：pinia / async-wait-until 走 CDN（与生产一致）；
        // vue 走本地 shim（重定向到全局 window.Vue），避免 vite 预构建的 deps/vue.js
        // 与全局 Vue 跨实例导致 subTree null。
        ...(isDev && !isBrowserPreview
          ? {
              vue: resolve(__dirname, 'vue-shim.ts'),
              pinia: CDN.pinia,
              'async-wait-until': CDN['async-wait-until'],
            }
          : {}),
      },
    },
    // dev 模式不预构建 vue/pinia/async-wait-until
    optimizeDeps: {
      exclude: isDev && !isBrowserPreview ? ['vue', 'pinia', 'async-wait-until'] : [],
    },
    build: {
      // 生产态输出到 dist，由后续脚本包成 regex JSON
      outDir: 'dist',
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: Number.MAX_SAFE_INTEGER,
      // 用 terser minify：esbuild 不 minify 时 Vue SFC 编译器会生成 _hoisted_$1/$2 这种标识符，
      // 而酒馆 JS-Slash-Runner 对代码块内容做正则替换时会把 $1 当捕获组吃掉，
      // 导致 $1 变成乱码（如 20010），脚本 SyntaxError 不显示。
      // terser minify 会把这些标识符混淆成 a/b/c 短名，消除 $数字 模式。
      minify: 'terser',
      rollupOptions: {
        input: resolve(__dirname, 'index.html'),
        // pinia / async-wait-until 走 CDN（output.paths 映射 URL）
        // vue / lodash 由 externalToGlobalPlugin 改写为 window.Vue / window._，不打包也不 external
        external: ['pinia', 'async-wait-until'],
        output: {
          // CDN external: 把 import 'pinia' 转成 import 'https://cdn.../+esm'
          paths: {
            pinia: CDN.pinia,
            'async-wait-until': CDN['async-wait-until'],
          },
        },
      },
      // watch 模式（npm run watch）
      ...(process.env.VITE_WATCH === '1' ? { watch: {} } : {}),
    },
    server: {
      port: isBrowserPreview ? 5175 : 5174,
      strictPort: true,
      cors: true,
      // 允许任意 origin（酒馆 iframe 跨域加载）
      host: '127.0.0.1',
      // 浏览器预览需要读取同项目的宗门 Logo；生产构建仍只使用图床 URL。
      ...(isBrowserPreview ? { fs: { allow: [resolve(__dirname, '..')] } } : {}),
    },
  };
});
