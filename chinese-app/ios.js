// Native shells supply insets; share keyboard visibility without adding them twice.
(() => {
  const ios = Boolean(window.webkit?.messageHandlers?.tutor);
  if (!ios && !window.TutorNative) return;
  const root = document.documentElement;
  root.classList.add(ios ? 'native-ios' : 'native-android');
  window.chineseNativeViewport = ({top = 0, bottom = 0, left = 0, right = 0, keyboard = false}) => {
    const changed = root.classList.contains('keyboard-open') !== keyboard;
    for (const [side, value] of Object.entries({top, bottom, left, right})) {
      root.style.setProperty('--safe-' + side, Math.max(0, Number(value) || 0) + 'px');
    }
    root.classList.toggle('keyboard-open', keyboard);
    if (changed && keyboard) requestAnimationFrame(() => {
      const input = document.activeElement;
      if (input?.matches('input, textarea, select')) input.scrollIntoView({block: 'center', behavior: ios ? 'smooth' : 'instant'});
    });
  };
  // Android's system Back dismisses the IME before navigating within the app.
  if (!ios) return;
  const toolbar = document.createElement('div');
  toolbar.id = 'keyboard-tools';
  toolbar.innerHTML = '<button type="button" aria-label="收起键盘">收起键盘</button>';
  toolbar.querySelector('button').addEventListener('click', () => document.activeElement?.blur());
  // Keep the input focused until click so tapping this button can dismiss its keyboard.
  toolbar.addEventListener('pointerdown', event => event.preventDefault());
  document.body.append(toolbar);
})();
