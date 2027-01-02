// Made by consciousness/tools/export_site.py in joelisjoel/joelisjoel; edit viz/template.html there.
{
const M=window.MAP;
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const name=a=>a.authors.length?a.authors.slice(0,2).map(p=>M.people[p]).join(' and ')+(a.authors.length>2?' and others':''):'Several critics';
const A=Object.fromEntries(M.arguments.map(a=>[a.id,a])),C=Object.fromEntries(M.claims.map(c=>[c.id,c]));
const replies=id=>M.arguments.filter(a=>a.replies_to.includes(id));
const row=(a,k,d)=>`<button class="arg r${Math.min(d,2)}" data-a="${a.id}" data-p="${a.authors.join(' ')}"><i class="d ${k}"></i><span><b>${esc(name(a))}</b> ${a.year}<em>${d?'Reply: ':''}${esc(a.name)}</em></span></button>`;
const shown=new Set();
const thread=(a,k,d=0)=>{const again=shown.has(a.id);shown.add(a.id);return row(a,k,d)+(again?'':replies(a.id).map(r=>thread(r,'re',d+1)).join(''))};
const poll=id=>M.opinion.filter(o=>o.about===id).map(o=>`<p class="poll">${o.kind==='expert-survey'?'Experts':'Public'}, ${o.year}: ${esc(o.measure)}: ${esc(o.value)}<span><u style="width:${parseInt(o.value.replace(/\D/g,''))}%"></u></span>${o.note?`${esc(o.note)}. `:''}${o.n?`${o.n} people. `:''}Source: <a href="${esc(M.sources[o.source].url)}" target="_blank" rel="noopener">${esc(M.sources[o.source].cite)}</a></p>`).join('');
const claim=c=>{const own=k=>M.arguments.filter(a=>a[k].includes(c.id)&&!a.replies_to.some(r=>A[r].supports.concat(A[r].attacks).includes(c.id)));
 const f=own('supports'),g=own('attacks');
 return `<div class="claim" data-n="${f.length+g.length}"><div><h3>${esc(c.text)}</h3>${c.rests_on.map(r=>`<small>Rests on: ${esc(C[r].text)}</small>`).join('')}${poll(c.id)}</div><div class="args">${f.length?'':'<p class="none">Nobody on this map argues for this directly yet.</p>'}${f.map(a=>thread(a,'')).join('')}${g.map(a=>thread(a,'ag')).join('')}</div></div>`};
const placed=new Set();
const main=$('#tree');
main.insertAdjacentHTML('beforeend',M.questions.map(q=>{const cs=M.claims.filter(c=>q.id in c.answers&&!placed.has(c.id));cs.forEach(c=>placed.add(c.id));
 return `<section><h2>${esc(q.text)}</h2>${poll(q.id)}${cs.map(claim).join('')}</section>`}).join('')
 +`<section><h2>The roots</h2><div class="claim" data-n="1"><div><h3>Where the argument starts</h3></div><div class="args">${M.arguments.filter(a=>!a.supports.length&&!a.attacks.length&&!a.replies_to.length).map(a=>row(a,'re',0)).join('')}</div></div><dl>${M.definitions.map(d=>`<div><dt>${esc(d.term)}</dt><dd>${esc(d.meaning)}</dd></div>`).join('')}</dl></section>`);
$('#lead').textContent=`${M.arguments.length} arguments, from Descartes to today. The trunk is the questions, the branches are the claims, and the tips are the people. Tap a name to follow one thinker, or an argument to read it.`;
$('#sources ul').innerHTML=Object.values(M.sources).map(x=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.cite)}</a></li>`).join('');
$('#stamp').textContent=M.as_of;
$('#foot').textContent=`Draft, as of ${M.as_of}. The summaries are ours, and most sources were checked from excerpts, not full texts. Thicker branches have more arguments. Each argument and each poll names its source · art by @joelisjoel + Claude`;
const count={};M.arguments.forEach(a=>a.authors.forEach(p=>count[p]=(count[p]||0)+1));
$('#who div').innerHTML=Object.keys(count).sort((x,y)=>count[y]-count[x]).map(p=>`<button data-w="${p}" aria-pressed="false">${esc(M.people[p])}<b>${count[p]}</b></button>`).join('');
const draw=()=>{const b=main.getBoundingClientRect(),x0=28;let s='',end=0;
 $$('.claim').forEach(c=>{const h=c.querySelector('h3').getBoundingClientRect(),y=h.top-b.top+11,x=h.left-b.left-8,w=2+Number(c.dataset.n);end=y;
  s+=`<path class="${c.classList.contains('on')?'on':''}" stroke-width="${w}" d="M${x0} ${y-46}C${x0} ${y-8} ${x0+8} ${y} ${x} ${y}"/>`;
  c.querySelectorAll('.arg').forEach(a=>{const d=a.querySelector('i').getBoundingClientRect(),ax=d.left-b.left-2,ay=d.top-b.top+d.height/2;
   const side=c.querySelector('.args').getBoundingClientRect().left-b.left,sx=side>x+200?side-46:side+4,wide=side>x+200;
   const sy=wide?y:c.firstElementChild.getBoundingClientRect().bottom-b.top+2;
   s+=`<path class="${a.classList.contains('on')?'on':''}" stroke-width="1.5" opacity=".75" d="M${sx} ${sy}C${wide?sx+24:sx} ${wide?sy:ay-6} ${wide?sx+18:sx} ${ay} ${ax} ${ay}"/>`})});
 $('#lines').innerHTML=`<path stroke-width="9" d="M${x0} 20V${end-40}"/>`+s};
let who=null;
const light=p=>{who=who===p?null:p;main.classList.toggle('pick',!!who);
 $$('#who button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.w===who));
 $$('.arg').forEach(a=>a.classList.toggle('on',!!who&&a.dataset.p.split(' ').includes(who)));
 $$('.claim').forEach(c=>c.classList.toggle('on',!!c.querySelector('.arg.on')));draw();
 const f=$('.arg.on');if(f)f.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
const open=id=>{const a=A[id],s=M.sources[a.source],t=k=>a[k].map(c=>`<p>${k==='supports'?'For':'Against'}: ${esc(C[c].text)}</p>`).join('');
 $('#card').innerHTML=`<button class="x" aria-label="Close">×</button><b>${esc(a.name)}</b><br>${esc(a.authors.length?a.authors.map(p=>M.people[p]).join(', '):'Several critics')}, ${a.year}<p>${esc(a.gist)}</p>${t('supports')}${t('attacks')}<p><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.cite)}</a><br>${s.checked==='abstract'?'Checked against the abstract.':'Checked from excerpts only.'}</p>`;$('#card').hidden=false};
$('#who').addEventListener('click',e=>{const b=e.target.closest('button');if(b){$('#card').hidden=true;light(b.dataset.w)}});
main.addEventListener('click',e=>{const b=e.target.closest('.arg');if(b)open(b.dataset.a)});
$('#card').addEventListener('click',e=>{if(e.target.closest('.x'))$('#card').hidden=true});
addEventListener('keydown',e=>{if(e.key==='Escape')$('#card').hidden=true});
const ro=new ResizeObserver(draw);ro.observe(main);
}
