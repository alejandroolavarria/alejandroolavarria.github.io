(()=>{"use strict";
const mq=matchMedia("(prefers-reduced-motion: reduce)");if(mq.matches)return;
const running=new Map();
function finish(){for(const [el,frame] of running){cancelAnimationFrame(frame.id);el.textContent=frame.final}running.clear()}
mq.addEventListener?.("change",e=>{if(e.matches)finish()});
function counter(el){const final=el.textContent.trim(),m=final.match(/^(\d+)(\+|\/10)?$/);if(!m)return;const value=Number(m[1]),suffix=m[2]||"";if(!value)return;const visual=document.createElement("span");visual.setAttribute("aria-hidden","true");visual.style.font="inherit";visual.style.color="inherit";visual.textContent=final;el.textContent="";el.setAttribute("aria-label",final);el.append(visual);const start=performance.now();const frame={id:0,final};running.set(visual,frame);function tick(t){const p=Math.min(1,(t-start)/560);visual.textContent=Math.round(value*(1-Math.pow(1-p,3)))+suffix;if(p<1&&!mq.matches)frame.id=requestAnimationFrame(tick);else{visual.textContent=final;running.delete(visual)}}frame.id=requestAnimationFrame(tick)}
if("IntersectionObserver" in window){const co=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){co.unobserve(e.target);if(!mq.matches)counter(e.target)}},{threshold:.35});document.querySelectorAll(".metrics .metric strong,#projects .project-impact strong").forEach(el=>co.observe(el))}
})();