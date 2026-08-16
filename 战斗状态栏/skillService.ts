/**
 * 技能施展：把精确协议“施展「技能名」鈾→攻击「目标名」”追加到酒馆主界面输入框的光标处。
 *
 * 状态栏运行在酒馆助手的消息 iframe 中，输入框是主界面（window.parent）的
 * `#send_textarea`。写入后必须触发 `input` 事件，酒馆的 Vue v-model 才会同步
 * （酒馆自身 script.js 也采用 el.value=... + dispatchEvent(new Event('input'))）。
 */

export function insertIntoInput(text: string): boolean {
  const rootDoc = window.parent?.document || document;
  const el = rootDoc.querySelector('#send_textarea') as HTMLTextAreaElement | null;
  if (!el) {
    console.warn('[技能] 找不到输入框 #send_textarea');
    return false;
  }
  // 光标处插入，不覆盖玩家已有内容
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  const prefix = el.value.slice(0, start);
  const suffix = el.value.slice(end);
  // 前面已有内容且不以空白结尾时补一个空格，避免粘连
  const sep = prefix && !/\s$/.test(prefix) ? ' ' : '';
  el.value = prefix + sep + text + suffix;
  const newPos = start + sep.length + text.length;
  el.setSelectionRange(newPos, newPos);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
  return true;
}
