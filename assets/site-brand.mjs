// 共用品牌標記與首頁依序亮起效果；不讀取資料或儲存空間。
export const brandMarkup = '<a class="brand logo" href="../../" aria-label="YBS Lab：Why, because, so"><b aria-hidden="true"><span class="y">Y</span><span class="bb">B</span><span class="s">S</span> Lab</b><span class="motto" aria-hidden="true"><span>wh<span class="k y">Y</span></span><span><span class="k b">B</span>ecause</span><span><span class="k s">S</span>o</span></span></a>';
export function animateBrand(root = document) {
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  for (const motto of root.querySelectorAll('.motto')) {
    if (reduced) motto.classList.add('lit');
    else if (globalThis.requestAnimationFrame) requestAnimationFrame(() => setTimeout(() => {
      if (motto.isConnected) motto.classList.add('lit');
    }, 300));
  }
}
export function brandStyles() {
  if (!document.head || document.querySelectorAll?.('link[data-site-brand]').length) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';link.href = '/assets/site-brand.css?v=5a618024287da4d6b982bfd0b8aea11b1723c30528fcfa12fb610d84ad96981b';
  link.setAttribute('data-site-brand', '');document.head.append(link);
}
if (typeof document !== 'undefined') animateBrand();
