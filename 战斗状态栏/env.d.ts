/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}

// ===== 酒馆 / TavernHelper (JS-Slash-Runner) 注入的全局符号 =====
// 这些符号由 iframe 外壳的 predefine.js 从 window.parent 代理进来，
// 构建时 external，不打包。

declare global {
  // jQuery (外壳注入 + predefine 代理)
  const $: <T = HTMLElement>(selector: string) => any;
  function waitGlobalInitialized(name: string): Promise<void>;

  // lodash 全局 (predefine: window._ = window.parent._)
  import type lodash from 'lodash';
  const _: typeof lodash;

  // Vue 全局 (外壳 third_party_message.html 注入 vue.runtime.global)
  // import { createApp, ref, computed, ... } from 'vue' 由 vite external 映射到全局 Vue

  // MVU
  interface MvuEvents {
    VARIABLE_UPDATE_ENDED: string;
    [key: string]: string;
  }
  interface MvuStatic {
    events: MvuEvents;
    getMvuData(option: { type: string; message_id?: string | number }): any;
    replaceMvuData(data: any, option?: any): void;
    setMvuVariable(...args: any[]): void;
    isDuringExtraAnalysis(): boolean;
  }
  const Mvu: MvuStatic;

  function getCurrentMessageId(): string | number;
  function getLastMessageId(): number;
  function getChatMessages(range: string | number, option?: Record<string, unknown>): Array<{
    message_id: number;
    role: 'system' | 'assistant' | 'user';
    message: string;
  }>;
  function getTavernHelperVersion(): string;
  function getTavernVersion(): string;
  function getVariables(option: { type: string }): any;
  function eventOn(event: string, listener: (...args: any[]) => void): { stop: () => void };

  interface TavernHelperStatic {
    getCurrentPersonaId(): string | number;
    [key: string]: any;
  }
  const TavernHelper: TavernHelperStatic;

  const tavern_events: Record<string, string>;
  const iframe_events: Record<string, string>;
}

export {};
