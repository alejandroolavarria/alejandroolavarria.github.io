/* Portfolio Intelligence: coarse anonymous events; no visitor identifiers. */
(() => {
  'use strict';
  const FLAG = 'portfolio-analytics-excluded';
  const url = new URL(location.href);
  const control = url.searchParams.get('analytics');
  let excluded = control === 'off';
  try {
    if (control === 'off') localStorage.setItem(FLAG, '1');
    if (control === 'on') localStorage.removeItem(FLAG);
    excluded = excluded || localStorage.getItem(FLAG) === '1';
  } catch {}
  if (control === 'off' || control === 'on') {
    url.searchParams.delete('analytics');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }
  if (excluded || navigator.webdriver || location.hostname !== 'alejandroolavarria.github.io') return;
  const pages = {'/':'home','/index.html':'home','/v2/cv.html':'cv','/v2/job.html':'jobuddy','/v2/ma.html':'oxford-ma','/v2/markets.html':'bloomberg','/v2/uav.html':'uias'};
  const page = pages[location.pathname];
  if (!page) return;
  window.goatcounter = {path: location.pathname === '/index.html' ? '/' : location.pathname};
  const script = document.createElement('script');
  script.dataset.goatcounter = 'https://alejandroolavarria.goatcounter.com/count';
  script.src = 'https://gc.zgo.at/count.js';
  script.async = true;
  const sent = new Set(), pending = new Map();
  function record(name, title) {
    if (sent.has(name)) return;
    sent.add(name);
    if (typeof window.goatcounter?.count === 'function') window.goatcounter.count({path:name,title,event:true});
    else pending.set(name,title);
  }
  script.addEventListener('load', () => {
    if (typeof window.goatcounter?.count !== 'function') return;
    for (const [path,title] of pending) window.goatcounter.count({path,title,event:true});
    pending.clear();
  }, {once:true});
  document.head.append(script);
  function performanceEvent() {
    const nav = performance.getEntriesByType('navigation')[0];
    const ms = nav?.domContentLoadedEventEnd;
    if (Number.isFinite(ms) && ms > 0) {
      const bucket = ms < 1000 ? 'fast' : ms < 3000 ? 'medium' : 'slow';
      record('speed-'+bucket+'-'+page, 'DOM ready · '+bucket+' · '+page);
    }
  }
  if (document.readyState === 'complete') setTimeout(performanceEvent, 0);
  else addEventListener('load', () => setTimeout(performanceEvent, 0), {once:true});
  addEventListener('error', event => {
    if (event instanceof ErrorEvent) record('error-js-'+page, 'JavaScript error · '+page);
  });
  let maxDepth = 0, scrollQueued = false;
  function checkDepth() {
    scrollQueued = false;
    const distance = document.documentElement.scrollHeight - innerHeight;
    if (distance < 150 || document.hidden) return;
    maxDepth = Math.max(maxDepth, Math.max(0, scrollY) / distance);
    for (const threshold of [50,90]) if (maxDepth >= threshold / 100) record('scroll-'+threshold+'-'+page, threshold+'% scroll · '+page);
  }
  addEventListener('scroll', () => {if (!scrollQueued) {scrollQueued = true; requestAnimationFrame(checkDepth);}}, {passive:true});
  let active = 0, last = performance.now();
  const clock = setInterval(() => {
    const now = performance.now(), elapsed = Math.min(now-last, 1500);
    last = now;
    if (!document.hidden && document.hasFocus()) active += elapsed;
    for (const seconds of [30,60,180]) if (active >= seconds*1000) record('engaged-'+seconds+'-'+page, seconds+'s visible + focused · '+page);
    if (active >= 180000) clearInterval(clock);
  }, 1000);
  document.addEventListener('visibilitychange', () => {last = performance.now();});
  if (page === 'home' && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting && !document.hidden) {
        record('view-section-'+entry.target.id, 'Section visible · '+entry.target.id);
        observer.unobserve(entry.target);
      }
    }, {rootMargin:'-25% 0px -25% 0px'});
    document.querySelectorAll('section[id]').forEach(section => observer.observe(section));
  }
  document.addEventListener('click', event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const summary = event.target.closest('summary');
    if (summary) {
      const details = summary.parentElement;
      if (details instanceof HTMLDetailsElement && !details.open) {
        let label;
        if (details.matches('.deloitte-culture')) label = 'deloitte-culture';
        else if (details.matches('.experience-details') && /^experience-[0-4]$/.test(details.id)) label = 'atlas-'+details.id;
        else if (details.matches('.market-full')) label = 'bloomberg-hold';
        else if (details.matches('.market-cta')) label = 'bloomberg-scenarios';
        else if (page === 'home' && details.matches('.experience-depth')) label = 'contributions-'+([...document.querySelectorAll('#experience .experience-depth')].indexOf(details)===0?'lubrizol':'deloitte');
        if (label) requestAnimationFrame(() => {if(details.open) record('expand-'+label,'Opened · '+label);});
      }
    }
    if (event.target.closest('.photo-link,#gallery-prev,#gallery-next')) record('gallery-atlas-'+page,'International gallery interaction');
    if (event.target.closest('.culture-gallery a,.culture-gallery button,.culture-gallery img')) record('gallery-culture','Deloitte culture gallery interaction');
    if (event.target.closest('.nature-gallery a,.nature-gallery button,.nature-gallery img')) record('gallery-nature','Nature gallery interaction');
  }, true);
  document.addEventListener('change', event => {
    const target = event.target;
    if (event.isTrusted && target instanceof HTMLSelectElement && target.matches('.language-toggle') && ['en','es','fr','de','zh-CN','ar'].includes(target.value)) record('language-'+target.value,'Language selected · '+target.value);
  });
})();
