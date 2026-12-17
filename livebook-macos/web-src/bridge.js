const pending = new Map();
const listeners = new Map();
let seq = 0;

window.livebookNativeEvent = function livebookNativeEvent(msg) {
  if (!msg || typeof msg !== 'object') return;
  if (msg.id && pending.has(msg.id)) {
    const entry = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) entry.reject(new Error(msg.error));
    else entry.resolve(msg.result || {});
    return;
  }
  if (msg.event) {
    const list = listeners.get(msg.event) || [];
    for (const fn of list) {
      try { fn(msg.data || {}); } catch (err) { console.error(err); }
    }
  }
};

export function hasNativeBridge() {
  return Boolean(window.webkit?.messageHandlers?.livebook);
}

export function callNative(op, payload = {}) {
  return callNativeTracked(op, payload).promise;
}

export function callNativeTracked(op, payload = {}) {
  if (!hasNativeBridge()) {
    return {
      id: null,
      promise: Promise.reject(new Error('当前未运行在原生 macOS 宿主容器中')),
      cancel: () => Promise.resolve()
    };
  }
  const id = 'req-' + (++seq) + '-' + Date.now();
  const promise = new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try {
      window.webkit.messageHandlers.livebook.postMessage({ id, op, ...payload });
    } catch (err) {
      pending.delete(id);
      reject(err);
    }
  });
  return {
    id,
    promise,
    cancel: () => {
      const entry = pending.get(id);
      if (entry) {
        pending.delete(id);
        entry.reject(new Error('已取消生成'));
      }
      return callNative('cancel', { target: id });
    }
  };
}

export function onNativeEvent(eventName, handler) {
  if (!listeners.has(eventName)) listeners.set(eventName, []);
  listeners.get(eventName).push(handler);
  return () => {
    const arr = listeners.get(eventName) || [];
    const idx = arr.indexOf(handler);
    if (idx >= 0) arr.splice(idx, 1);
  };
}
