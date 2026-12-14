(()=>{"use strict";
const mq=matchMedia("(prefers-reduced-motion: reduce)");if(mq.matches)return;
const root=document.documentElement;
const seen=new Set(),running=new Map();let observer;
function reveal(el){if(seen.has(el))return;seen.add(el);el.classList.add("reveal-visible");observer?.unobserve(el)}
function finish(){observer?.disconnect();document.querySelectorAll(".reveal-pending").forEach(reveal);for(const [el,frame] of running){cancelAnimationFrame(frame.id);el.textContent=frame.final}running.clear();root.classList.remove("motion-ready")}
mq.addEventListener?.("change",e=>{if(e.matches)finish()});
if("IntersectionObserver" in window){
 observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting)reveal(e.target)},{rootMargin:"0px 0px 45px 0px",threshold:0});
 const selectors=[".content > section:not(#international) .section-head",".content > section:not(#international) .timeline > .entry","#projects .project-body","#leadership .lead","#skills .lead","#beyond .personal article",".project-page > section:not(.project-next) > h2",".project-next h2",".project-next-grid > a"];
 const items=[...new Set(document.querySelectorAll(selectors.join(",")))];
 root.classList.add("motion-ready");
 items.forEach((el,i)=>{const bounds=el.getBoundingClientRect();if(bounds.top<innerHeight||bounds.bottom<=0)return;el.classList.add("reveal-pending");el.style.setProperty("--reveal-delay",el.matches(".project-body,.project-next-grid > a")?((i%3)*65)+"ms":"0ms");observer.observe(el)});
 document.addEventListener("focusin",e=>{const el=e.target.closest(".reveal-pending");if(el)reveal(el)});
 window.addEventListener("pageshow",()=>{items.forEach(el=>{if(el.getBoundingClientRect().top<innerHeight)reveal(el)})});
}
function counter(el){const final=el.textContent.trim(),m=final.match(/^(\d+)(\+|\/10)?$/);if(!m)return;const value=Number(m[1]),suffix=m[2]||"";if(!value)return;const visual=document.createElement("span");visual.setAttribute("aria-hidden","true");visual.style.font="inherit";visual.style.color="inherit";visual.textContent=final;el.textContent="";el.setAttribute("aria-label",final);el.append(visual);const start=performance.now();const frame={id:0,final};running.set(visual,frame);function tick(t){const p=Math.min(1,(t-start)/560);visual.textContent=Math.round(value*(1-Math.pow(1-p,3)))+suffix;if(p<1&&!mq.matches)frame.id=requestAnimationFrame(tick);else{visual.textContent=final;running.delete(visual)}}frame.id=requestAnimationFrame(tick)}
if("IntersectionObserver" in window){const co=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){co.unobserve(e.target);if(!mq.matches)counter(e.target)}},{threshold:.35});document.querySelectorAll(".metrics .metric strong,#projects .project-impact strong").forEach(el=>co.observe(el))}
})();