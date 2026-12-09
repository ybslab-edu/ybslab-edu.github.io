/* 全站淺色／深色：預設淺色，使用者選擇存 localStorage「ybs-theme」。須在 <head> 內、樣式之前同步載入，避免先閃另一種顏色。 */
(function () {
  var KEY = 'ybs-theme';
  var root = document.documentElement;
  function read() {
    try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; }
  }
  function apply(theme) {
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    var button = document.getElementById('ybs-theme-toggle');
    if (button) {
      var dark = theme === 'dark';
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.setAttribute('aria-label', dark ? '目前深色，切換成淺色' : '目前淺色，切換成深色');
      button.title = button.getAttribute('aria-label');
      button.textContent = dark ? '☀ 淺色' : '☾ 深色';
    }
  }
  function set(theme) {
    try { localStorage.setItem(KEY, theme); } catch (e) { /* 無法儲存時本頁仍切換 */ }
    apply(theme);
  }
  apply(read());
  function mount() {
    if (document.getElementById('ybs-theme-toggle') || !document.body) return;
    if (root.hasAttribute('data-theme-toggle-off')) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.id = 'ybs-theme-toggle';
    button.addEventListener('click', function () {
      set(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
    document.body.appendChild(button);
    apply(root.getAttribute('data-theme') || read());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  window.addEventListener('storage', function (event) {
    if (event.key === KEY) apply(read());
  });
  window.ybsTheme = { get: function () { return root.getAttribute('data-theme'); }, set: set };
})();
