/* 全站淺色／深色：在 head 同步套色；重建頁面後明確呼叫 ybsTheme.mount()。 */
(function () {
  var KEY = 'ybs-theme';
  var root = document.documentElement;
  function read() {
    try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; }
  }
  function apply(theme, notify) {
    var changed = root.getAttribute('data-theme') !== theme;
    root.setAttribute('data-theme', theme);
    root.style.colorScheme = theme;
    var group = document.getElementById('ybs-theme-toggle');
    if (group) group.querySelectorAll('button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.theme === theme));
    });
    if (notify && changed) document.dispatchEvent(new CustomEvent('ybs-theme-change', { detail: { theme: theme } }));
  }
  function set(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(KEY, theme); } catch (e) { /* 無法儲存時本頁仍切換 */ }
    apply(theme, true);
  }
  function mount(host) {
    if (!document.body || root.hasAttribute('data-theme-toggle-off')) return;
    if (!host) {
      var candidates = document.querySelectorAll('.header-bar, .site-inner, header.bar > .in, [data-theme-header]');
      for (var i = 0; i < candidates.length; i++) {
        var hidden = false;
        for (var parent = candidates[i]; parent; parent = parent.parentElement) if (parent.hidden) hidden = true;
        if (!hidden) { host = candidates[i]; break; }
      }
    }
    if (!host) {
      host = document.getElementById('ybs-theme-bar');
      if (!host) {
        host = document.createElement('div');
        host.id = 'ybs-theme-bar';
        document.body.prepend(host);
      }
    }
    host.classList.add('ybs-theme-host');
    var group = document.getElementById('ybs-theme-toggle');
    if (!group) {
      group = document.createElement('div');
      group.id = 'ybs-theme-toggle';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', '外觀');
      [['light', '☀', '淺色'], ['dark', '☾', '深色']].forEach(function (item) {
        var button = document.createElement('button');
        button.type = 'button';
        button.dataset.theme = item[0];
        var icon = document.createElement('span');
        icon.className = 'theme-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = item[1];
        var label = document.createElement('span');
        label.className = 'theme-label';
        label.textContent = item[2];
        button.title = item[2];
        button.append(icon, label);
        button.addEventListener('click', function () { set(item[0]); });
        group.append(button);
      });
    }
    if (group.parentElement !== host) host.append(group);
    var bar = document.getElementById('ybs-theme-bar');
    if (bar && bar !== host && !bar.childNodes.length) bar.remove();
    apply(root.getAttribute('data-theme') || read());
    return group;
  }
  apply(read());
  window.ybsTheme = { get: function () { return root.getAttribute('data-theme'); }, set: set, mount: mount };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mount(); });
  else mount();
  window.addEventListener('pageshow', function () { mount(); });
  window.addEventListener('storage', function (event) {
    if (event.key === KEY || event.key === null) apply(read(), true);
  });
})();
