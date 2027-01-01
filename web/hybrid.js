(()=>{'use strict';
if(new URLSearchParams(location.search).get('reset')==='1'){
 const clean=new URL(location.href);clean.searchParams.delete('reset');clean.hash='';
 history.replaceState(null,'',clean.pathname+clean.search);window.scrollTo(0,0);
}

const D=window.HybridData,$=s=>document.querySelector(s),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clock=window.HKCIClock;
let TODAY=clock.today();
const shops=new Map(D.shops.map(s=>[s.id,s])),byName=new Map(D.shops.map(s=>[s.name,s])),people=new Map(D.people.map(p=>[p.id,p])),events=new Map(D.events.map(e=>[e.id,e]));
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('hkcafe-hybrid-'+key))??fallback}catch{return fallback}},write=(key,value)=>{try{localStorage.setItem('hkcafe-hybrid-'+key,JSON.stringify(value));return true}catch{toast('瀏覽器未能儲存，今次仍可操作。');return false}};
let favorites=new Set(read('favorites',[])),selectedDate=TODAY,weekStart=TODAY,selectedQuick='today',extraMode='',lastLayout='matrix',currentPerson=null;
const dateObj=d=>new Date(d+'T12:00:00+08:00'),addDays=(d,n)=>{const x=dateObj(d);x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)},dow=d=>dateObj(d).getUTCDay(),dateLabel=d=>new Intl.DateTimeFormat('zh-HK',{month:'numeric',day:'numeric',weekday:'short',timeZone:'Asia/Hong_Kong'}).format(dateObj(d)),nextShift=p=>clock.next(p.appearances),validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(dateObj(d).valueOf())&&dateObj(d).toISOString().slice(0,10)===d;
function toast(text){$('#hybrid-toast').textContent=text;$('#hybrid-toast').classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#hybrid-toast').classList.remove('show'),2600)}
const attr=(action,id='',type='')=>`data-hybrid="${action}" data-id="${esc(id)}" data-type="${type}"`;
const heartLabel=(type,saved)=>(saved?'取消收藏':'收藏')+(type==='shop'?'店舖':type==='event'?'活動':'人物');
function heart(type,id,label='收藏'){const saved=favorites.has(type+':'+id);return `<button type="button" class="hybrid-heart ${saved?'saved':''}" ${attr('save',id,type)} aria-pressed="${saved}" aria-label="${heartLabel(type,saved)}"><span class="heart-icon" aria-hidden="true">${saved?'♥':'♡'}</span>${saved?'已收藏':esc(label)}</button>`}
function el(html){const t=document.createElement('template');t.innerHTML=html.trim();return t.content.firstElementChild}
function decorateCard(card,shop){
 const s=byName.get(shop.shop);
 if(!s||card.querySelector('.hybrid-heart'))return;
 let foot=card.querySelector('.card-foot');
 if(!foot){foot=el('<div class="card-foot"></div>');card.append(foot)}
 const button=el(heart('shop',s.id,'收藏店舖'));
 foot.insertBefore(button,foot.querySelector(':scope > .roster-source-links,:scope > .source-link'));
}
function decorateShops(){
 for(const card of document.querySelectorAll('#shop-directory .shop-intro')){
  const s=byName.get(card.querySelector('h3')?.textContent);
  if(!s||card.querySelector('.hybrid-shop-actions'))continue;
  card.append(el(`<div class="hybrid-shop-actions">${heart('shop',s.id,'收藏店舖')}<button type="button" class="hybrid-button" ${attr('jump',s.id)}>睇今日更表 →</button></div>`));
 }
}
function decorateEvent(card,shop,shift){card.querySelector('.card-foot .hybrid-heart')?.remove();const s=byName.get(shop.shop),e=D.events.find(e=>e.sid===s?.id&&e.date===shift.date&&e.name===shift.event_name);if(!e||card.querySelector('.hybrid-event-actions'))return;const actions=el(`<div class="hybrid-event-actions">${heart('event',e.id,'收藏活動')}<button class="hybrid-button" ${attr('calendar',e.id,'event')}>▦ 加入日曆</button></div>`);card.append(actions)}
function dutyType(next){if(next.limited)return '限定當值';if(next.event)return `「${next.event}」活動當值`;if(next.extra)return '通常當值（加更）';return '通常當值'}
function nextShiftMarkup(p){const next=nextShift(p);return `<div class="hybrid-next ${next?'has-shift':'no-shift'}"><span class="eyebrow">下次當值</span>${next?`<div class="hybrid-calendar-date ${dow(next.date)===0?'is-sunday':dow(next.date)===6?'is-saturday':''}" aria-label="${esc(dateLabel(next.date))}"><span>${dateObj(next.date).getUTCFullYear()}年${dateObj(next.date).getUTCMonth()+1}月</span><b>${dateObj(next.date).getUTCDate()}</b><small>週${['日','一','二','三','四','五','六'][dow(next.date)]}</small></div><div class="hybrid-next-info"><span class="hybrid-next-shop">${esc(shops.get(next.sid).name)}</span><span class="hybrid-next-duty-type">${esc(dutyType(next))}</span>${next.time?`<p>${esc(next.time)}</p>`:''}</div><div class="hybrid-next-actions"><button class="hybrid-button" ${attr('jump',next.sid)} data-date="${next.date}">睇當日更表 →</button><button class="hybrid-button" ${attr('calendar',p.id,'person')}>▦ 加入日曆</button></div>`:'<div class="hybrid-next-info"><b>暫未有下次見面日</b></div>'}</div>`}
const reportIcon='<svg class="hybrid-action-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V3m0 1c4-3 8 3 14 0v11c-6 3-10-3-14 0"/></svg>';
const profileInstagramIcon='<svg class="hybrid-profile-ig-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>';
function refinePersonHeader(card,p){
 if(card.dataset.headerRefined)return;card.dataset.headerRefined='true';
 const identity=card.querySelector('.person-identity'),name=identity.querySelector('strong');name.textContent=p.name;
 const aliases=window.HKCI.personNames(p.aliases,p.handles.map(handle=>({handle}))).filter(n=>n.normalize('NFKC').toLowerCase()!==p.name.normalize('NFKC').toLowerCase());
 if(aliases.length)(name.closest('button')||name).after(el(`<div class="hybrid-person-aliases" aria-label="其他名稱">${aliases.map(n=>`<span>${esc(n)}</span>`).join('')}</div>`));
 const report=card.querySelector('.person-report');if(report)report.innerHTML=reportIcon+'<span>報告</span>';
 const actions=card.querySelector('.hybrid-person-actions'),save=actions?.querySelector('[data-hybrid=save]');if(save)actions.prepend(save);
 identity.querySelectorAll('.people-ig').forEach(a=>a.insertAdjacentHTML('afterbegin',profileInstagramIcon));
 if(p.publicLabel)identity.append(el(`<small class="people-account-note">${esc(p.publicLabel)}</small>`));
 const resize=()=>{const h=identity.getBoundingClientRect().height;if(h)card.style.setProperty('--person-avatar-height',h+'px')};
 new ResizeObserver(resize).observe(identity);requestAnimationFrame(resize);
}

function decoratePerson(card,person){const p=people.get(person.personId);if(!p)return;card.dataset.personId=p.id;const top=card.querySelector('.person-card-top');if(top.querySelector('.hybrid-person-actions'))return;const actions=el('<div class="hybrid-person-actions"></div>');const reportButton=top.querySelector('.person-report');if(reportButton){reportButton.textContent='報告';reportButton.classList.add('hybrid-button');actions.append(reportButton)}actions.append(el(heart('person',p.id,'收藏')));top.append(actions);top.after(el(nextShiftMarkup(p)));const placeholder=card.querySelector('.person-photo-placeholder');if(placeholder)placeholder.textContent=[...p.name][0];refinePersonHeader(card,p)}
function searchPersonCard(p){const links=p.handles.map(h=>{const handle=h.replace(/^@/,'');return /^[A-Za-z0-9._]+$/.test(handle)?`<a class="people-ig" href="https://www.instagram.com/${esc(handle)}/" target="_blank" rel="noopener noreferrer">@${esc(handle)}</a>`:''}).join('');return `<article class="person-card hybrid-search-person" data-person-id="${esc(p.id)}"><div class="person-card-top"><div class="person-search-profile">${p.image?`<img class="person-photo" src="${esc(p.image)}" alt="">`:`<span class="person-photo-placeholder">${esc([...p.name][0])}</span>`}<div class="person-identity"><button type="button" class="hybrid-person-open" ${attr('person',p.id)} aria-label="查看${esc(p.name)}人物詳情"><strong>${esc(window.HKCI.personNames([p.name,...p.aliases],p.handles.map(handle=>({handle}))).join(' ／ '))}</strong></button>${links?`<div class="people-ig-list">${links}</div>`:'<span class="people-account-note">IG 尚未確認</span>'}</div></div><div class="hybrid-person-actions"><button class="hybrid-button person-report" ${attr('report-person',p.id)}>報告</button>${heart('person',p.id,'收藏')}</div></div>${nextShiftMarkup(p)}${scheduleRows(p)}<button type="button" class="hybrid-person-details" ${attr('person',p.id)}>查看人物及所有更表 <span aria-hidden="true">→</span></button></article>`}

window.Hybrid={decorateShops,decorateCard,decorateEvent,decoratePerson};
decorateShops();
const navigationIcons={"today": "<rect x=\"3\" y=\"5\" width=\"22\" height=\"21\" rx=\"3\"/><path d=\"M8 2v6M20 2v6M3 11h22M8 16h3m6 0h3M8 21h3m6 0h3\"/>", "events": "<path d=\"m14 2 3.2 8.8L26 14l-8.8 3.2L14 26l-3.2-8.8L2 14l8.8-3.2Z\"/>", "people": "<g transform=\"scale(0.875)\"><path d=\"M11 10v4a5 5 0 0 0 10 0v-4\"/><path d=\"M9 11a7 7 0 0 1 14 0M9 9C2 5 2 17 5 21l4-6m14-6c7-4 7 8 4 12l-4-6M10 10h12\"/><path d=\"M6 29v-3c0-4 4-6 10-6s10 2 10 6v3\"/><path d=\"m11 21 5 3 5-3M12 24l-2 5m10-5 2 5M14 24l2 2 2-2\"/><path d=\"m8 7 1-4 4 1 3-2 3 2 4-1 1 4\"/></g>", "shops": "<path d=\"M3 12h22l-2-8H5l-2 8Zm2 0v14h18V12M10 26v-8h8v8M3 12c0 4 5 4 5 0 0 4 6 4 6 0 0 4 6 4 6 0 0 4 5 4 5 0\"/>", "saved": "<path d=\"M14 25S2 18 2 9a6.5 6.5 0 0 1 12-3 6.5 6.5 0 0 1 12 3c0 9-12 16-12 16Z\"/>"};
function nav(){const view=extraMode==='saved'?'saved':(currentPerson||document.body.classList.contains('person-search-mode'))?'people':(['matrix','cards'].includes(document.body.dataset.view)?'today':document.body.dataset.view);const html=[['today','▦','今日更表'],['events','✧','活動'],['people','♙','女僕'],['shops','⌂','店舖'],['saved','♡','收藏']].map(([key,icon,label])=>`<button ${attr('nav',key)} class="${key===view?'active':''}" ${key===view?'aria-current="page"':''}><span class="hybrid-nav-icon" aria-hidden="true"><svg viewBox="0 0 28 28" aria-hidden="true">${navigationIcons[key]}</svg></span><span>${label}</span></button>`).join('');$('.hybrid-header-nav').innerHTML=html;$('.hybrid-header-nav').querySelectorAll('.hybrid-nav-icon').forEach(n=>n.remove());$('.hybrid-header-nav [data-id=people] span').textContent='搵女僕';$('.hybrid-bottom-nav').innerHTML=html}
function clearSearch(){$('#hybrid-search').value='';$('#hybrid-search-results').hidden=true;document.body.classList.remove('hybrid-searching')}
function exitExtra(){extraMode='';$('#hybrid-extra-view').hidden=true;document.body.classList.remove('hybrid-extra')}
function navigate(view){clearSearch();exitExtra();currentPerson=null;$('#shop-search').value='';if(view==='saved'){extraMode='saved';document.body.classList.add('hybrid-extra');$('#hybrid-extra-view').hidden=false;renderSaved();nav();window.HKCISticky?.refresh();window.scrollTo(0,0);return}if(view==='today'){
 syncClock(clock.today());
 selectedDate=weekStart=TODAY;selectedQuick='today';dates();
}
const mode=view==='today'?lastLayout:view;window.HybridApp.view(mode);if(mode==='cards')window.HybridApp.date(selectedDate);nav();window.HKCISticky?.refresh();window.scrollTo({top:0,behavior:'instant'})}
function dates(){const quickDates=clock.shortcuts(TODAY);const activeQuick=quickDates.find(([d,,key])=>d===selectedDate&&key===selectedQuick)?.[2]||quickDates.find(([d])=>d===selectedDate)?.[2];const cardRange=$('#card-date-range');if(cardRange)$('#date-selector-wrap').append(cardRange);const filters=$('.matrix-filter-controls');if(filters)$('#matrix-view .matrix-controls-row').append(filters);const days=Array.from({length:7},(_,i)=>addDays(weekStart,i));document.querySelectorAll('[data-date-control]').forEach(root=>root.innerHTML=`<div class="hybrid-date-top"><div class="hybrid-quick">${quickDates.map(([d,l,key])=>`<button class="hybrid-button ${activeQuick===key?'active':''}" ${attr('quick',d)} data-quick="${key}" aria-pressed="${activeQuick===key}">${l}</button>`).join('')}</div><div class="hybrid-date-picker"><label><span class="sr-only">選擇更表日期</span><input type="date" data-hybrid-date value="${selectedDate}"></label></div></div><div class="hybrid-week-strip"><button class="hybrid-week-arrow prev" ${attr('week','-7')} aria-label="向前查看日期">‹</button><div class="hybrid-week">${days.map(d=>`<button class="hybrid-day ${d===selectedDate?'active':''}" ${attr('date',d)} aria-pressed="${d===selectedDate}" aria-label="${esc(dateLabel(d))}"><b><span class="hybrid-day-month">${dateObj(d).getUTCMonth()+1}月</span><span class="hybrid-day-number">${dateObj(d).getUTCDate()}</span><span class="hybrid-day-unit">日</span></b><span>星期${['日','一','二','三','四','五','六'][dow(d)]}</span></button>`).join('')}</div><button class="hybrid-week-arrow next" ${attr('week','7')} aria-label="向後查看日期">›</button></div>`);const matrixTop=$('[data-date-control="matrix"] .hybrid-date-top');if(matrixTop&&filters)matrixTop.append(filters);const cardTop=$('[data-date-control=cards] .hybrid-date-top');if(cardTop&&cardRange)cardTop.append(cardRange);placePersonFilters();fitMatrixRow()}
function fitMatrixRow(){document.querySelectorAll('[data-date-control] .hybrid-date-top').forEach(row=>{if(!row.getClientRects().length)return;const picker=row.querySelector('.hybrid-date-picker label');if(!picker.querySelector('.hybrid-picker-text'))picker.append(el('<span class="hybrid-picker-text" aria-hidden="true"></span>'));picker.querySelector('.hybrid-picker-text').textContent=`${dateObj(selectedDate).getUTCMonth()+1}月${dateObj(selectedDate).getUTCDate()}日`;row.classList.remove('fit-tight','fit-yearless','fit-icon','fit-small','fit-micro');for(const stage of ['fit-tight','fit-yearless','fit-icon','fit-small','fit-micro']){if(row.scrollWidth<=row.clientWidth+1)break;row.classList.add(stage)}})}
window.addEventListener('hkcafeinfo:card-range-change',ev=>{if(validDate(ev.detail.date)){selectedDate=ev.detail.date;weekStart=selectedDate}dates();window.HKCISticky?.refresh()});
const dateControlObserver=new ResizeObserver(()=>requestAnimationFrame(fitMatrixRow));document.querySelectorAll('[data-date-control]').forEach(root=>dateControlObserver.observe(root));
window.addEventListener('resize',()=>requestAnimationFrame(fitMatrixRow));window.addEventListener('hkcafeinfo:view-change',()=>requestAnimationFrame(fitMatrixRow));document.fonts?.ready.then(fitMatrixRow);
function chooseDate(d,resetWeek=false,quick=null){if(!validDate(d))return;selectedDate=d;selectedQuick=quick;if(resetWeek)weekStart=d;currentPerson=null;clearSearch();exitExtra();dates();if(document.body.dataset.view==='cards')window.HybridApp.date(d);else{if(document.body.dataset.view!=='matrix')window.HybridApp.view('matrix');window.HybridMatrix.date(d)}nav();window.HKCISticky?.refresh()}
async function selectPerson(id){const p=people.get(id);if(!p)return;try{await window.HKCIData.catalog()}catch{toast('人物資料暫時未能載入，請重試。');return;}clearSearch();exitExtra();const local=p.shops.map(sid=>[shops.get(sid),p.appearances.find(a=>a.sid===sid)]).find(([s])=>s);if(!local)return;const shop=local[0].name;const source=window.MAID_ROSTERS.person_accounts?.[shop];let name=source?Object.keys(source).find(n=>source[n].person_id===id):null;if(!name)name=p.aliases.find(n=>source?.[n]?.person_id===id)||p.name;window.HybridMatrix.person({shop,name});currentPerson=id;nav()}
function selectShop(id){const s=shops.get(id);if(!s)return;clearSearch();exitExtra();currentPerson=null;window.HybridApp.shop(s.name);nav();requestAnimationFrame(()=>$('#shops-view').scrollIntoView({block:'start',behavior:'smooth'}))}
function selectEvent(id){const e=events.get(id),s=e&&shops.get(e.sid);if(!e||!s)return;clearSearch();exitExtra();currentPerson=null;window.HybridApp.ensureShop(s.name);window.HybridApp.view('events');const range=document.querySelector('#events-date-range [data-range="'+(e.date<TODAY?'all':'future')+'"]');range?.click();requestAnimationFrame(()=>{const groups=[...document.querySelectorAll('.event-shop')];const group=groups.find(g=>g.dataset.shop===s.name||g.dataset.eventDay===e.date);if(group){group.open=true;const locate=()=>{const target=[...group.querySelectorAll(".roster-card")].find(card=>card.dataset.eventDate===e.date&&card.dataset.eventShop===s.name&&card.dataset.eventName===e.name);if(target){target.scrollIntoView({block:'center',behavior:'smooth'});return true}return false};if(!locate()){const observer=new MutationObserver(()=>{if(locate())observer.disconnect()});observer.observe(group,{childList:true,subtree:true});setTimeout(()=>observer.disconnect(),10000)}}});nav()}
let searchPage=null;
function scheduleRows(p){
 const lines=window.HKCISearch.schedule(p,shops);
 return lines.length?'<div class="search-schedule" aria-label="更表">'+lines.map(x=>
  `<button type="button" ${attr('jump',x.sid)} data-date="${esc(x.date)}"><span><b>${esc(x.day)}</b> · ${esc(x.shop)}<small>${esc([x.time,x.event].filter(Boolean).join(' · '))}</small></span><em>${esc(x.duty)} ↗</em></button>`).join('')+'</div>':'';
}
function search(){
 const q=$('#hybrid-search').value.trim().toLocaleLowerCase();
 if(!q){clearSearch();window.HKCISticky?.refresh();return}
 exitExtra();document.body.classList.add('hybrid-searching');
 const root=$('#hybrid-search-results');root.hidden=false;
 const api=window.HKCISearch, results=api.page(api.find(D,shops,q,TODAY),searchPage,q);
 const group=(key,label,html)=>html?`<div class="hybrid-result-group"><h3>${label}</h3>${html}${results.more[key]?`<button type="button" class="hybrid-button search-more" data-more="${key}">再睇 ${results.more[key]} 項</button>`:''}</div>`:'';
 const row=(action,id,title,sub,image='')=>`<button class="hybrid-result-row" ${attr(action,id)}>${image?`<img src="${esc(image)}" alt="">`:''}<span><b>${esc(title)}</b><small${action==='shop'?' class="hybrid-address-text"':''}>${action==='shop'?mapIcon:''}${esc(sub)}</small></span><i>→</i></button>`;
 const switches=results.tabs.map(({key,label,count})=>`<button type="button" data-category="${key}" aria-pressed="${results.tab===key}" ${count?'':'disabled'}>${label} <b>${count}</b></button>`).join('');
 const compare=results.sameName.length?'<details class="compare-toggle"><summary>同名人物比較（'+results.sameName.length+' 位）</summary><div class="search-compare">'+results.sameName.map(p=>`<button type="button" ${attr('person',p.id)}><b>${esc(p.name)} · ${esc(p.account)}</b><span>${esc(p.home)}</span><small>${esc(p.next)}</small></button>`).join('')+'</div></details>':'';
 root.innerHTML='<h2>搜尋結果</h2><div class="search-categories" role="group" aria-label="搜尋分類">'+switches+'</div>'
  +group('shops','店舖',results.shops.map(s=>`<div class="search-shop">${row('shop',s.id,s.name,s.address,s.image)}<button type="button" class="hybrid-button" ${attr('jump',s.id)} data-date="${TODAY}">睇今日更表</button></div>`).join(''))
  +group('people','人物',results.people.length?compare+'<div class="hybrid-search-people">'+results.people.map(searchPersonCard).join('')+'</div>':'')
  +group('events','活動',results.events.map(e=>row('event',e.id,e.name,dateLabel(e.date)+' · '+shops.get(e.sid).name+(e.date<TODAY?' · 已過去':''))).join(''))
  +(!results.total?'<div class="hybrid-empty">暫時搵唔到，試下別名、IG、店名或者地址。</div>':'');
 root.querySelectorAll('.hybrid-search-person').forEach(card=>refinePersonHeader(card,people.get(card.dataset.personId)));
 window.HKCISticky?.refresh();
}
$('#hybrid-search-results').addEventListener('click',ev=>{
 const b=ev.target.closest('[data-category],[data-more]');if(!b)return;
 const q=$('#hybrid-search').value.trim().toLocaleLowerCase();
 searchPage=window.HKCISearch.select(searchPage,q,b.dataset.category,b.dataset.more);
 search();
 if(b.dataset.category)$('#hybrid-search-results [aria-pressed=true]')?.focus({preventScroll:true});
});
function renderSaved(){const savedShops=D.shops.filter(s=>favorites.has('shop:'+s.id)),savedPeople=D.people.filter(p=>favorites.has('person:'+p.id)),savedEvents=D.events.filter(e=>favorites.has('event:'+e.id));const row=(action,id,title,sub,type)=>`<div class="hybrid-saved-row"><button ${attr(action,id)}><b>${esc(title)}</b><br><small${type==='shop'?' class="hybrid-address-text"':''}>${type==='shop'?mapIcon:''}${esc(sub)}</small></button>${heart(type,id,'收藏')}</div>`;const group=(label,html)=>html?`<div class="hybrid-saved-group"><h3>${label}</h3>${html}</div>`:'';$('#hybrid-extra-view').innerHTML='<h2 class="sr-only">我的收藏</h2>'+group('女僕',savedPeople.map(p=>`<article class="person-card hybrid-saved-person" data-person-id="${esc(p.id)}"><div class="hybrid-saved-row"><button type="button" ${attr('person',p.id)}><b>${esc(p.name)}</b></button>${heart('person',p.id,'收藏')}</div>${nextShiftMarkup(p)}</article>`).join(''))+group('店舖',savedShops.map(s=>row('shop',s.id,s.name,s.address,'shop')).join(''))+group('活動',savedEvents.map(e=>row('event',e.id,e.name,dateLabel(e.date)+' · '+shops.get(e.sid).name,'event')).join(''))+(!savedPeople.length&&!savedShops.length&&!savedEvents.length?
 '<div class="hybrid-empty">'+(favorites.size?'暫時搵唔到已收藏嘅項目，收藏記錄仍然保留。':'仲未有收藏。喺更表卡片、店舖、活動或人物詳情撳 ♡ 就可以加入。')+'</div>':'')}
function refreshHearts(){document.querySelectorAll('[data-hybrid="save"]').forEach(b=>{const saved=favorites.has(b.dataset.type+':'+b.dataset.id);b.classList.toggle('saved',saved);b.setAttribute('aria-pressed',String(saved));b.setAttribute('aria-label',heartLabel(b.dataset.type,saved));b.querySelector('.heart-icon').textContent=saved?'♥':'♡';const label=b.dataset.type==='event'?'收藏活動':b.dataset.type==='shop'?'收藏店舖':'收藏';b.lastChild.textContent=saved?'已收藏':label})}
const mapIcon='<svg class="hybrid-map-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
function maps(){document.querySelectorAll('.shop-intro-address a,.shop-address').forEach(a=>{if(!a.querySelector('.hybrid-map-icon'))a.insertAdjacentHTML('afterbegin',mapIcon)})}
function report(shop='',name=''){clearSearch();extraMode='report';document.body.classList.add('hybrid-extra');$('#hybrid-extra-view').hidden=false;$('#hybrid-extra-view').innerHTML=`<button class="hybrid-button" ${attr('back-report')}>← 返回</button><h2 style="margin-top:17px">回報資料問題</h2><p class="hybrid-description">相關店舖同人物會跟住帶入，唔使重新描述。</p><form class="hybrid-form" id="hybrid-report"><p class="hybrid-report-note">此表單未接駁收件服務。填寫內容只會保存喺呢個瀏覽器，管理員唔會收到。</p><label>相關資料<input name="context" required maxlength="180" value="${esc([shop,name].filter(Boolean).join(' · ')||'一般資料問題')}"></label><label>問題類型<select name="category"><option>當值日期／時間</option><option>人名／IG</option><option>活動資料</option><option>店舖資料</option><option>其他</option></select></label><label>更正內容<textarea name="message" required minlength="3" maxlength="2000" placeholder="例如：公告已改為 19:00 開始，以下係最新來源…"></textarea></label><label>來源連結（選填）<input name="source" type="url" placeholder="https://www.instagram.com/…"></label><button type="submit" class="hybrid-button primary">儲存本地回報</button></form>`;window.HKCISticky?.refresh();$('#hybrid-extra-view').scrollIntoView({block:'start',behavior:'smooth'})}
window.HKCI.report=report;
function download(text,name,type){const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
const icsEscape=v=>String(v||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function fold(line){let out='',part='',bytes=0;for(const c of line){const n=new TextEncoder().encode(c).length;if(bytes+n>73){out+=part+'\r\n ';part='';bytes=1}part+=c;bytes+=n}return out+part}
function calendar(type,id){let date,title,s,source,hours;if(type==='event'){const e=events.get(id);if(!e)return;s=shops.get(e.sid);date=e.date;title=e.name;source=e.source;hours=e.hours}else{const p=people.get(id),n=p&&nextShift(p);if(!n)return;s=shops.get(n.sid);date=n.date;title=p.name+' · '+s.name+' 當值';source=n.source||s.shifts.find(sh=>sh.date===date)?.source;hours=n.time||'個人時段未公布'}const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//HKCafeInfo//Website//ZH-HK','BEGIN:VEVENT','UID:'+icsEscape('hybrid-'+type+'-'+id+'-'+date+'@hkcafeinfo'),'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z'),'DTSTART;VALUE=DATE:'+date.replaceAll('-',''),'DTEND;VALUE=DATE:'+addDays(date,1).replaceAll('-',''),'SUMMARY:'+icsEscape(title+'（時間待確認）'),'LOCATION:'+icsEscape(s.address),'DESCRIPTION:'+icsEscape('資料由公開公告整理；請先確認時段。\n已收錄時段：'+(hours||'未公布')+'\n來源：'+(source||s.source)),'URL:'+(source||s.source),'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR'];download(lines.map(fold).join('\r\n')+'\r\n','HKCafeInfo-'+date+'.ics','text/calendar;charset=utf-8');toast('已下載日曆，以全日待確認時間記錄。')}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-hybrid]');if(!b){const card=ev.target.closest('.hybrid-search-person');if(card&&!ev.target.closest('a,button,input,select,textarea')&&!window.getSelection()?.toString())selectPerson(card.dataset.personId);return}ev.preventDefault();const action=b.dataset.hybrid,id=b.dataset.id,type=b.dataset.type;if(action==='nav')navigate(id);else if(action==='save'){const key=type+':'+id,added=!favorites.has(key);added?favorites.add(key):favorites.delete(key);write('favorites',[...favorites]);refreshHearts();if(extraMode==='saved')renderSaved();toast(added?'已加入收藏。':'已取消收藏。')}else if(action==='quick'){
 syncClock(clock.today());
 const key=b.dataset.quick;
 chooseDate(clock.shortcuts(TODAY).find(([, , k])=>k===key)?.[0]||id,true,key);
}else if(action==='date')chooseDate(id);else if(action==='week'){const d=addDays(weekStart,Number(id));if(validDate(d)){weekStart=d;dates();window.HKCISticky?.refresh()}else toast('請選擇有效日期。')}else if(action==='report-person'){const p=people.get(id);if(p)report(p.shops.map(sid=>shops.get(sid)?.name).filter(Boolean).join(' ／ '),p.name)}else if(action==='person')selectPerson(id);else if(action==='shop')selectShop(id);else if(action==='event')selectEvent(id);else if(action==='jump'){const s=shops.get(id);
 if(!s)return;
 syncClock(clock.today());
 clearSearch();exitExtra();currentPerson=null;
 selectedDate=weekStart=b.dataset.date||TODAY;
 selectedQuick=selectedDate===TODAY?'today':null;
 dates();window.HybridApp.ensureShop(s.name);
 window.HybridMatrix.jump(s.name,selectedDate);nav()}else if(action==='calendar')calendar(type,id);else if(action==='back-report'){exitExtra();nav();window.HKCISticky?.refresh()}else if(action==='export-reports')download(JSON.stringify(read('reports',[]),null,2),'HKCafeInfo-demo-reports.json','application/json')});
document.addEventListener('change',ev=>{if(ev.target.matches('[data-hybrid-date]'))chooseDate(ev.target.value,true)});$('#hybrid-search').addEventListener('input',()=>{searchPage=null;clearTimeout(search.timer);search.timer=setTimeout(search,100)});
document.addEventListener('submit',ev=>{if(ev.target.id!=='hybrid-report')return;ev.preventDefault();const value=Object.fromEntries(new FormData(ev.target));if(value.message.trim().length<3)return;const rows=read('reports',[]);rows.push({...value,created_at:new Date().toISOString(),demo:true});if(!write('reports',rows))return;$('#hybrid-extra-view').innerHTML=`<h2>已儲存本地回報</h2><p class="hybrid-description">管理員未有收到；回報內容只保存在此瀏覽器。</p><div class="hybrid-form"><b>${esc(value.context)}</b><p style="white-space:pre-wrap;font-size:13px">${esc(value.message)}</p><button class="hybrid-button" ${attr('export-reports')}>下載本地紀錄</button> <button class="hybrid-button primary" ${attr('back-report')}>返回</button></div>`});
window.addEventListener('hkcafeinfo:person',ev=>{exitExtra();clearSearch();currentPerson=window.MAID_ROSTERS.person_accounts?.[ev.detail.shop]?.[ev.detail.name]?.person_id||null;nav()});
window.addEventListener('hkcafeinfo:view-change',()=>{const view=document.body.dataset.view;if(['cards','matrix'].includes(view)&&!document.body.classList.contains('person-search-mode'))lastLayout=view;nav();maps()});
window.addEventListener('hkcafeinfo:reset-view',()=>{currentPerson=null;clearSearch();exitExtra()});window.addEventListener('hkcafeinfo:loaded',()=>{maps();refreshHearts()});
// A persistent footer entry uses the same inline report form.
const reportLink=el(`<button class="hybrid-button" style="margin:12px 0" data-hybrid-report>回報資料問題</button>`);document.querySelector('footer').before(reportLink);reportLink.addEventListener('click',()=>report());
$('.view-controls').append($('.people-controls-row'));
// Keep the original table navigation listeners while moving the arrows over the header.
const tableArrows=el('<div class="hybrid-table-arrows" hidden></div>');
$('#matrix-viewport').after(tableArrows);tableArrows.append($('#matrix-view .matrix-navigation'));
// Preserve original buttons and listeners; only replace their arrow artwork.
for(const [id,path] of [['matrix-prev','M9 3 4 8l5 5'],['matrix-next','M5 3l5 5-5 5']]){
 document.getElementById(id).innerHTML=`<svg viewBox="0 0 14 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
}

let arrowsQueued=false;
function positionTableArrows(){const view=$('#matrix-view'),viewport=$('#matrix-viewport'),header=$('#roster-matrix .matrix-header');if(view.hidden||document.body.classList.contains('hybrid-searching')||document.body.classList.contains('hybrid-extra')||document.body.classList.contains('person-search-mode')||!header){tableArrows.hidden=true;return}const bounds=viewport.getBoundingClientRect(),height=header.getBoundingClientRect().height,top=Math.max(bounds.top,window.HKCISticky?.bottom()||0);tableArrows.hidden=bounds.bottom<=top+height||top>=innerHeight;if(tableArrows.hidden)return;tableArrows.style.left=bounds.left+'px';tableArrows.style.top=top+'px';tableArrows.style.width=bounds.width+'px';tableArrows.style.height=height+'px';tableArrows.style.setProperty('--table-label-width',getComputedStyle($('#roster-matrix')).getPropertyValue('--label-width')||'164px')}
function queueTableArrows(){if(arrowsQueued)return;arrowsQueued=true;requestAnimationFrame(()=>{arrowsQueued=false;positionTableArrows()})}
for(const name of ['scroll','resize','hkcafeinfo:sticky-change','hkcafeinfo:view-change','hkcafeinfo:loaded'])window.addEventListener(name,queueTableArrows,{passive:true});
new ResizeObserver(queueTableArrows).observe($('#matrix-viewport'));new MutationObserver(queueTableArrows).observe($('#roster-matrix'),{childList:true});new MutationObserver(queueTableArrows).observe(document.body,{attributes:true,attributeFilter:['class','data-view']});
function placePersonFilters(){const filters=$('.matrix-filter-controls'),parent=document.body.classList.contains('person-search-mode')?$('#matrix-view .matrix-controls-row'):$('[data-date-control=matrix] .hybrid-date-top');if(filters&&parent&&filters.parentNode!==parent){parent.append(filters);fitMatrixRow();window.HKCISticky?.refresh()}}
new MutationObserver(()=>{placePersonFilters();nav()}).observe(document.body,{attributes:true,attributeFilter:['class']});placePersonFilters();

const mobileQuery=matchMedia('(max-width:700px)');function searchPlaceholder(){ $('#hybrid-search').placeholder=mobileQuery.matches?'搵人／店／活動…':'搜尋女僕、店舖或活動…'; }mobileQuery.addEventListener('change',searchPlaceholder);searchPlaceholder();const headerCollage=$('#hero-logos');if(headerCollage){$('.topbar').prepend(headerCollage);headerCollage.classList.add('hybrid-header-collage');}const switchIcon=kind=>`<svg class="hybrid-switch-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${kind==='cards'?'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>':'<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'}</svg>`;$('#show-cards').innerHTML=switchIcon('cards')+'<span>卡片</span>';$('#show-matrix').innerHTML=switchIcon('matrix')+'<span>總表</span>';dates();nav();maps();const footer=$('.hybrid-footer p:last-child');if(footer)footer.textContent='HKCafeInfo · 最後更新：'+(window.MAID_ROSTERS.published_at||window.MAID_ROSTERS.checked_at||D.checkedAt||'').slice(0,10);

const bottomNavigation=$('.hybrid-bottom-nav');function reserveBottomNavigation(){document.documentElement.style.setProperty('--hybrid-bottom-space',bottomNavigation.getBoundingClientRect().height+'px')}new ResizeObserver(reserveBottomNavigation).observe(bottomNavigation);window.visualViewport?.addEventListener('resize',reserveBottomNavigation);reserveBottomNavigation();

// Keep the dropdown attached to the visible trigger through resize and scrolling.
const shopFilter=$('#cafe-sidebar'),shopFilterToggle=$('#toggle-cafe-sidebar');
function positionShopFilter(){
 if(shopFilter.hidden)return;
 const rect=shopFilterToggle.getBoundingClientRect(),vv=window.visualViewport;
 const viewportLeft=vv?.offsetLeft||0,viewportRight=viewportLeft+(vv?.width||innerWidth);
 const width=Math.min(320,viewportRight-viewportLeft-32);
 const left=Math.max(viewportLeft+16,Math.min(rect.left,viewportRight-width-16));
 const top=rect.bottom+6;
 const navBounds=$('.hybrid-bottom-nav').getBoundingClientRect();
 const bottom=Math.min((vv?.offsetTop||0)+(vv?.height||innerHeight),navBounds.height?navBounds.top:innerHeight);
 shopFilter.style.setProperty('--filter-top',top+'px');
 shopFilter.style.setProperty('--filter-left',left+'px');
 shopFilter.style.setProperty('--filter-width',width+'px');
 shopFilter.style.setProperty('--filter-height',Math.max(0,bottom-top-8)+'px');
}
let filterQueued=false;
function queueShopFilter(){if(filterQueued)return;filterQueued=true;requestAnimationFrame(()=>{filterQueued=false;positionShopFilter()})}
new MutationObserver(positionShopFilter).observe(shopFilter,{attributes:true,attributeFilter:['hidden']});
new ResizeObserver(queueShopFilter).observe(shopFilterToggle);
for(const event of ['scroll','resize','hkcafeinfo:sticky-change','hkcafeinfo:view-change'])window.addEventListener(event,queueShopFilter,{passive:true});
window.visualViewport?.addEventListener('resize',queueShopFilter,{passive:true});
window.visualViewport?.addEventListener('scroll',queueShopFilter,{passive:true});
positionShopFilter();
// BEGIN browser-history trial: same document, no new pages or routes.
const historyFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
let historyRestoring = false, historyGeneration = 0, historyQueued = false;
function historySnapshot() {
 const folds = [...document.querySelectorAll('.event-shop,.people-shop-group')].map((node,index)=>({index,open:node.open}));
 return {version:1,app:window.HybridApp.historySnapshot(),matrix:window.HybridMatrix.historySnapshot(),
  hybrid:{selectedDate,weekStart,selectedQuick,extraMode,lastLayout,currentPerson,searchPage,query:$('#hybrid-search').value},
  folds,scrollY:window.scrollY};
}
function historySave() {
 if(historyRestoring)return;
 try { history.replaceState({...history.state,hkci:historySnapshot()},''); } catch {}
}
function historyQueue() {
 if(historyQueued||historyRestoring)return;historyQueued=true;
 requestAnimationFrame(()=>{historyQueued=false;historySave()});
}
async function historyRestore(value) {
 const generation=++historyGeneration;historyRestoring=true;clearTimeout(search.timer);
 try {
  exitExtra();clearSearch();currentPerson=null;
  await window.HybridApp.historyRestore(value.app);
  if(generation!==historyGeneration)return;
  const h=value.hybrid;
  selectedDate=h.selectedDate;weekStart=h.weekStart;selectedQuick=h.selectedQuick;lastLayout=h.lastLayout;currentPerson=h.currentPerson;
  await window.HybridMatrix.historyRestore(value.matrix);
  if(generation!==historyGeneration)return;
  extraMode=h.extraMode||'';document.body.classList.toggle('hybrid-extra',Boolean(extraMode));$('#hybrid-extra-view').hidden=!extraMode;
  if(extraMode==='saved')renderSaved();
  searchPage=h.searchPage||null;
  $('#hybrid-search').value=h.query||'';
  if(h.query)search();
  dates();nav();window.HKCISticky?.refresh();
  // Let visible non-matrix lists finish their existing asynchronous rendering.
  const deadline=performance.now()+10000;
  do {
   await historyFrame();if(generation!==historyGeneration)return;
   const busy=[...document.querySelectorAll('[aria-busy="true"]')].some(node=>node.getClientRects().length&&!node.closest('#roster-matrix'));
   if(!busy)break;
  } while(performance.now()<deadline);
  const folds=[...document.querySelectorAll('.event-shop,.people-shop-group')];
  for(const item of value.folds||[])if(folds[item.index])folds[item.index].open=item.open;
  await historyFrame();await historyFrame();if(generation!==historyGeneration)return;
  window.scrollTo({top:value.scrollY||0,behavior:'instant'});
  if(value.app.mode==='matrix'&&!value.matrix.state.person&&!value.matrix.state.search&&!h.query&&!extraMode){
   window.HKCISticky?.refresh();window.HybridMatrix.historyPosition(value.matrix);
  }
 } finally {
  if(generation===historyGeneration){historyRestoring=false;historySave();}
 }
}
const historyNavigation = '[data-hybrid="nav"],[data-hybrid="person"],[data-hybrid="shop"],[data-hybrid="event"],[data-hybrid="jump"],[data-hybrid="date"],[data-hybrid="quick"],.matrix-person,.person-tag,.people-name,.people-item,.person-roster-jump,#show-cards,#show-matrix,#show-people,#show-events,#show-shops';
document.addEventListener('click',event=>{
 if(historyRestoring||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 const target=event.target.closest(historyNavigation);
 if(!target||(target.classList.contains('active')&&!(target.dataset.id==='today'&&selectedDate!==TODAY))||target.matches('a'))return;
 // Save synchronously BEFORE the existing click handler changes the view.
 historySave();
 try{history.pushState({hkci:historySnapshot()},'')}catch{return;}
 historyQueue();
},true);
window.addEventListener('popstate',event=>{
 if(event.state?.hkci?.version===1)historyRestore(event.state.hkci).catch(()=>toast('返回畫面未完成，請重新整理再試。'));
});
for(const name of ['scroll','hkcafeinfo:view-change','hkcafeinfo:loaded'])window.addEventListener(name,historyQueue,{passive:true});
$('#matrix-viewport').addEventListener('scroll',historyQueue,{passive:true});
document.addEventListener('input',()=>{historyQueue();setTimeout(historyQueue,180)},{passive:true});
document.addEventListener('change',historyQueue,{passive:true});
document.addEventListener('toggle',historyQueue,true);
for(const name of ['pointerdown','touchstart','wheel','keydown'])window.addEventListener(name,()=>{
 if(historyRestoring){historyGeneration++;historyRestoring=false;historyQueue();}
},{passive:true});
window.addEventListener('pagehide',historySave);
history.scrollRestoration='manual';
const previousHistory=history.state?.hkci;
if(previousHistory?.version===1)historyRestore(previousHistory).catch(()=>{historyRestoring=false;historySave()});
else historySave();
// END browser-history trial
function syncClock(date) {
 if (TODAY!==date) {
  const followToday=selectedQuick==='today'&&selectedDate===TODAY;
  TODAY=date;
  if(followToday)selectedDate=weekStart=date;
  dates();
  window.HybridApp.dayChanged(date,followToday);
  window.HybridMatrix.dayChanged(date,followToday);
  if(!$('#hybrid-search-results').hidden)search();
  window.HKCISticky?.refresh();
  historyQueue();
 }
 for (const card of document.querySelectorAll('[data-person-id]')) {
  const current=card.querySelector('.hybrid-next');
  const person=people.get(card.dataset.personId);
  if(!current||!person)continue;
  const updated=el(nextShiftMarkup(person));
  if(!current.isEqualNode(updated))current.replaceWith(updated);
 }
}
clock.watch(syncClock);
})();
