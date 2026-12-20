(()=>{'use strict';
const $=id=>document.getElementById(id);
const DOC={1:'01-bonding.html',2:'02-crystallography.html',3:'03-crystal-structures.html',4:'04-diffraction.html',5:'05-defects.html',6:'06-thermodynamics.html',7:'07-diffusion.html',8:'08-interfaces.html',9:'09-solidification.html',10:'10-transformations.html',11:'11-crystal-chemistry.html',12:'12-mechanics.html'};
const FALLBACK_GROUPS=[
 {id:'01',title:'原子与化学键合',category:'电子与成键'},
 {id:'02',title:'几何晶体学基础',category:'结构与散射'},
 {id:'03',title:'三维晶体结构与密堆积',category:'结构与散射'},
 {id:'04',title:'晶体衍射与倒易空间',category:'结构与散射'},
 {id:'05',title:'晶体缺陷与位错动力学',category:'缺陷与输运'},
 {id:'06',title:'热力学和相图',category:'自由能与组织'},
 {id:'07',title:'点缺陷与原子扩散',category:'缺陷与输运'},
 {id:'08',title:'界面、晶界与烧结',category:'缺陷与输运'},
 {id:'09',title:'凝固与结晶',category:'自由能与组织'},
 {id:'10',title:'固态相变与热处理',category:'自由能与组织'},
 {id:'11',title:'晶体化学与电化学',category:'化学与材料响应'},
 {id:'12',title:'材料力学与失效',category:'化学与材料响应'}
];
let bank=[],queue=[],cursor=0,correct=0,locked=false,wrong=new Set(),activeTopic='all',displayed=[];
let topicGroups=[],hierarchy=[];
const TAB_SETS=[['type','type-tabs'],['count','count-tabs']];
function optionLabel(select){return select?.selectedOptions?.[0]?.textContent||'';}
function normalizeGroups(list){
 const out=[];
 for(const group of list||[]){
   if(!group||!group.id||!group.title)continue;
   const number=Number(group.id);
   if(!Number.isInteger(number)||number<1)continue;
   out.push({value:String(number),code:String(group.id).padStart(2,'0'),title:group.title,category:group.category||'其他'});
 }
 return out;
}
function setCatalog(list){
 topicGroups=normalizeGroups(list);
 if(!topicGroups.length)topicGroups=normalizeGroups(FALLBACK_GROUPS);
 const byCategory=new Map();
 for(const group of topicGroups){
   if(!byCategory.has(group.category))byCategory.set(group.category,[]);
   byCategory.get(group.category).push(group);
 }
 hierarchy=[...byCategory].map(([category,items])=>({category,items:items.sort((a,b)=>Number(a.value)-Number(b.value))}));
 const sel=$('topic');
 if(sel){
   const current=sel.value;
   const fixed=[...sel.options].filter(option=>option.value==='all'||option.value==='wrong');
   sel.replaceChildren();
   for(const option of fixed){
     const node=document.createElement('option');node.value=option.value;node.textContent=option.textContent;sel.append(node);
   }
   for(const group of topicGroups){
     const node=document.createElement('option');node.value=group.value;node.textContent=group.title;sel.append(node);
   }
   if(current&&[...sel.options].some(option=>option.value===current))sel.value=current;
 }
 buildHierarchy();
}
function buildHierarchy(){
 const host=$('topic-hierarchy');if(!host)return;
 host.replaceChildren();
 for(const group of hierarchy){
   const row=document.createElement('div');row.className='topic-group';
   const category=document.createElement('span');category.className='topic-category';category.textContent=group.category;
   const list=document.createElement('div');list.className='topic-chapters';
   for(const item of group.items){
     const button=document.createElement('button');button.type='button';button.className='topic-btn';button.dataset.value=item.value;button.dataset.category=item.category;button.setAttribute('role','tab');
     const code=document.createElement('span');code.className='topic-code';code.textContent=item.code;
     const name=document.createElement('span');name.className='topic-name';name.textContent=item.title;
     button.append(code,name);
     button.addEventListener('click',()=>selectTopic(item.value));
     list.append(button);
   }
   row.append(category,list);host.append(row);
 }
}
function selectTopic(value){
 const sel=$('topic');
 if(sel&&[...sel.options].some(option=>option.value===value)){sel.value=value;syncUI();}
}
function syncTabs(){
 TAB_SETS.forEach(([sid,tid])=>{
   const sel=$(sid),wrap=$(tid);if(!sel||!wrap)return;
   [...wrap.children].forEach(button=>{
     const on=button.dataset.value===sel.value;
     button.classList.toggle('active',on);
     button.setAttribute('aria-selected',on?'true':'false');
   });
 });
}
function syncTopicTabs(){
 const sel=$('topic');if(!sel)return;
 const value=sel.value;
 for(const button of $('scope-tabs').children){
   const on=button.dataset.scope===value;
   button.classList.toggle('active',on);
   button.setAttribute('aria-selected',on?'true':'false');
 }
 for(const button of $('topic-hierarchy').querySelectorAll('.topic-btn')){
   const on=button.dataset.value===value;
   button.classList.toggle('active',on);
   button.setAttribute('aria-selected',on?'true':'false');
 }
}
function syncSummary(){
 const topic=$('topic'),type=$('type'),count=$('count');if(!topic||!type||!count)return;
 const topicLabel=topic.value==='all'?'全部专题':topic.value==='wrong'?'错题':optionLabel(topic);
 const target=$('selection-summary');
 if(target)target.textContent=`${topicLabel} · ${optionLabel(type)} · ${optionLabel(count)}`;
}
function updateWrongCount(){
 const badge=$('wrong-count');if(!badge)return;
 badge.textContent=String(wrong.size);
 badge.hidden=wrong.size===0;
}
function syncUI(){syncTabs();syncTopicTabs();syncSummary();updateWrongCount();}
function buildTabs(){
 TAB_SETS.forEach(([sid,tid])=>{
   const sel=$(sid),wrap=$(tid);if(!sel||!wrap)return;
   wrap.replaceChildren();
   [...sel.options].forEach(option=>{
     const button=document.createElement('button');button.type='button';button.className='tab';button.textContent=option.textContent;button.dataset.value=option.value;button.setAttribute('role','tab');
     button.addEventListener('click',()=>{sel.value=option.value;syncUI();});
     wrap.append(button);
   });
 });
 syncUI();
}
try{wrong=new Set(JSON.parse(localStorage.getItem('ms-quiz-wrong')||'[]'));}catch{}
function refreshMath(){if(window.MathJax?.typesetPromise)MathJax.typesetPromise([$('question'),$('options'),$('explanation')]).catch(()=>{});}
function shuffle(xs){const a=xs.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function reference(question){const url=question.ref||DOC[question.chapter]||'02-crystallography.html';$('reference').href=url.startsWith('../')?url:'../docs/'+url;}
function currentStage(){return !$('test').classList.contains('hidden')?'running':!$('finished').classList.contains('hidden')?'finished':'idle';}
function showMessage(text){
 $('ready').textContent=text;
 $('start-hint').classList.remove('hidden');
 $('test').classList.add('hidden');
 $('finished').classList.add('hidden');
 $('panel').classList.remove('idle');
}
function render(){
 const question=queue[cursor];if(!question)return finish();
 locked=false;
 $('number').textContent=`${cursor+1}/${queue.length}`;
 $('score').textContent=`答对 ${correct}`;
 $('bar').style.width=(100*cursor/queue.length)+'%';
 $('question').textContent=question.q;
 $('options').replaceChildren();
 $('explanation').classList.add('hidden');
 $('next').classList.add('hidden');
 $('next').textContent=cursor===queue.length-1?'成绩':'下一题';
 reference(question);
 displayed=shuffle(question.opts.map((option,index)=>({option,sourceIndex:index})));
 displayed.forEach(({option},index)=>{
   const button=document.createElement('button');button.type='button';button.className='option';button.setAttribute('aria-label','选项 '+(index+1));
   const letter=document.createElement('span');letter.className='letter';letter.textContent='ABCD'[index]||String(index+1);
   const text=document.createElement('span');text.textContent=option;
   button.append(letter,text);button.onclick=()=>answer(index);
   $('options').append(button);
 });
 refreshMath();
}
function answer(chosen){
 if(locked)return;locked=true;
 const question=queue[cursor],correctIndex=displayed.findIndex(item=>item.sourceIndex===question.ans),ok=chosen===correctIndex;
 if(ok){correct++;wrong.delete(question.id);}else wrong.add(question.id);
 try{localStorage.setItem('ms-quiz-wrong',JSON.stringify([...wrong]));}catch{}
 updateWrongCount();
 [...$('options').children].forEach((button,index)=>{
   button.disabled=true;
   if(index===correctIndex)button.classList.add('correct');
   else if(index===chosen)button.classList.add('wrong');
 });
 const explanation=$('explanation');explanation.replaceChildren();
 const title=document.createElement('strong');title.textContent=ok?'正确':'错误 · 答案 '+String.fromCharCode(65+correctIndex);
 explanation.append(title);
 if(question.exp){const desc=document.createElement('div');desc.textContent=question.exp;explanation.append(desc);}
 explanation.classList.remove('hidden');
 $('next').classList.remove('hidden');
 $('score').textContent=`答对 ${correct}`;
 refreshMath();
}
function finish(){
 $('bar').style.width='100%';
 $('test').classList.add('hidden');
 $('finished').classList.remove('hidden');
 $('result').textContent=`${queue.length} 题 · 答对 ${correct} · ${(100*correct/queue.length).toFixed(0)}%`;
 const review=$('review-wrong');if(review)review.disabled=wrong.size===0;
}
function begin(event){
 event?.preventDefault();
 const topic=$('topic').value;activeTopic=topic;
 const count=+$('count').value,kind=$('type').value;
 const pool=bank.filter(question=>{
   const fitsTopic=topic==='all'||(topic==='wrong'?wrong.has(question.id):(question.chapter===+topic||(question.chapters||[]).includes(+topic)));
   const isAdvanced=question.origin==='新增独立推导题';
   return fitsTopic&&(kind==='all'||(kind==='derivation'?isAdvanced:!isAdvanced));
 });
 if(!pool.length){
   showMessage(topic==='wrong'&&wrong.size===0?'错题为空':'暂无题目');
   return;
 }
 queue=shuffle(pool).slice(0,count);cursor=0;correct=0;locked=false;
 $('start-hint').classList.add('hidden');
 $('finished').classList.add('hidden');
 $('test').classList.remove('hidden');
 $('panel').classList.remove('idle');
 render();
}
function applyQuery(){
 const query=new URLSearchParams(location.search);
 const rawTopic=query.get('topic');
 const topic=rawTopic==='all'||rawTopic==='wrong'?rawTopic:(rawTopic&&/^\d+$/.test(rawTopic)?String(Number(rawTopic)):'');
 if(topic&&[...$('topic').options].some(option=>option.value===topic))$('topic').value=topic;
 const kind=query.get('type');
 if(kind&&[...$('type').options].some(option=>option.value===kind))$('type').value=kind;
 const count=query.get('count');
 if(count&&[...$('count').options].some(option=>option.value===count))$('count').value=count;
}
function getState(){
 const topicSelect=$('topic'),topic=topicSelect.value,type=$('type').value,count=+$('count').value,stage=currentStage(),question=queue[cursor];
 const selected=topicGroups.find(group=>group.value===topic);
 const chapter=selected?selected.code:'';
 return {
   workspace:'quiz',topic,topicLabel:optionLabel(topicSelect),
   category:selected?.category||'',categoryTitle:selected?.category||'',chapter,
   type,typeLabel:optionLabel($('type')),count,stage,question:cursor,total:queue.length,wrongCount:wrong.size,
   current:question?{id:question.id,chapter:question.chapter,chapters:(question.chapters||[]).slice(0,4),kind:question.origin||''}:null
 };
}
window.MaterialsLabQuiz={getState};
const scopeTabs=$('scope-tabs');
if(scopeTabs){
 for(const button of scopeTabs.children)button.addEventListener('click',()=>selectTopic(button.dataset.scope));
}
document.addEventListener('change',event=>{if(event.target?.matches?.('#topic,#type,#count'))syncUI();});
$('settings').addEventListener('submit',begin);
$('next').addEventListener('click',()=>{cursor++;render();});
$('restart').addEventListener('click',begin);
const review=$('review-wrong');
if(review)review.addEventListener('click',()=>{$('topic').value='wrong';$('type').value='all';syncUI();begin();});
document.addEventListener('keydown',event=>{
 if(event.altKey||event.ctrlKey||event.metaKey||event.repeat||event.isComposing)return;
 if(event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
 if($('test').classList.contains('hidden'))return;
 if(!locked){
   const keys='1234abcd';
   const key=event.key.toLowerCase();
   const index=keys.indexOf(key);
   if(index>=0){
     const chosen=index%4;
     if(chosen<$('options').children.length){event.preventDefault();answer(chosen);}
   }
 }else if(event.key==='Enter'&&!$('next').classList.contains('hidden')){
   event.preventDefault();$('next').click();
 }
});
function loadQuestions(){
 return fetch('questions.json').then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json();});
}
function loadCatalog(){
 return fetch('../data/registry.json').then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json();}).then(data=>({groups:Array.isArray(data?.groups)?data.groups:[]})).catch(()=>({groups:[]}));
}
Promise.all([loadQuestions(),loadCatalog()]).then(([data,catalog])=>{
 bank=data.filter(question=>question&&typeof question.q==='string'&&Array.isArray(question.opts)&&Number.isInteger(question.ans)&&question.ans>=0&&question.ans<question.opts.length);
 setCatalog(catalog.groups);
 buildTabs();
 applyQuery();
 $('start').disabled=false;
 syncUI();
}).catch(error=>{showMessage('题库载入失败：'+error.message);});
})();
