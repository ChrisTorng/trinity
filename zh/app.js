import {QUIZ,ROOT} from '../src/quiz.ts';
import {questions,verdicts,alt,seals} from './translation.js';
import {notes,gloss,when,full} from './details.js';
import {score,MAX_SCORE} from '../src/graph.ts';

const app=document.querySelector('#app');
const back=document.querySelector('#back');
const reset=document.querySelector('#reset');
const tree=document.querySelector('#tree');
const MARK='trinity-zh-v2';
const rootState=()=>({mark:MARK,path:[ROOT],view:'cover',depth:0});
function valid(s){
  if(!s||s.mark!==MARK||!Array.isArray(s.path)||s.path[0]!==ROOT||
    !['cover','quiz','catalog'].includes(s.view)||!Number.isInteger(s.depth)||s.depth<0)return false;
  return s.path.every((id,i)=>{
    const n=QUIZ[id];if(!n)return false;
    if(!i)return true;
    const prev=QUIZ[s.path[i-1]];
    return prev.kind==='q'?prev.options.some(o=>o.to===id):prev.cont?.to===id;
  });
}
let state=valid(window.history.state)?window.history.state:rootState();
window.history.replaceState(state,'');
window.history.scrollRestoration='manual';
function navigate(path,view='quiz'){
  state={mark:MARK,path:[...path],view,depth:state.depth+1};
  window.history.pushState(state,'');
  render(true);
}
window.addEventListener('popstate',e=>{
  state=valid(e.state)?e.state:rootState();
  render(true);
});
function el(tag,text='',parent=app,cls=''){
  const n=document.createElement(tag);
  n.textContent=text;if(cls)n.className=cls;parent.append(n);return n;
}
function heading(text,cls=''){const h=el('h2',text,app,cls);h.tabIndex=-1;return h;}
function btn(text,fn,parent=app,cls=''){
  const b=el('button',text,parent,cls);b.type='button';b.onclick=fn;return b;
}
const controls=document.querySelector('.controls');
const shell=document.querySelector('.shell');
function resultHistory(path){
  const d=el('details','',app,'result-history');
  el('summary','完整答題歷程與教義背景',d);
  const list=el('ol','',d);
  path.slice(0,-1).forEach((id,i)=>{
    const n=QUIZ[id],next=path[i+1];
    if(n.kind==='r'){
      const li=el('li','中途結果：'+verdicts[id][0],list);
      el('p',full[id],li);
      return;
    }
    const j=n.options.findIndex(o=>o.to===next);
    const li=el('li','',list);
    el('strong',questions[id][0],li);
    el('p','你的選擇：'+questions[id][j+1],li,'history-choice');
    if(gloss[id])el('p',gloss[id],li,'history-context');
    if(n.options[j].settled)el('p',notes[id],li);
    if(n.glossLink){
      const a=el('a','原作推薦：聖派翠克的錯誤比喻',li);
      a.href=n.glossLink.href;a.target='_blank';a.rel='noopener noreferrer';
    }
  });
}
function render(focus=false){
  app.replaceChildren();
  const path=state.path,id=path.at(-1),n=QUIZ[id],catalog=state.view==='catalog',cover=state.view==='cover';
  const question=!cover&&!catalog&&n.kind==='q';
  document.querySelectorAll('[data-cover]').forEach(e=>e.hidden=!cover);
  shell.dataset.view=cover?'cover':catalog?'catalog':question?'question':'verdict';
  controls.hidden=cover;reset.hidden=question||catalog;
  back.disabled=state.depth===0;
  back.textContent=catalog?'← 返回':path.length===1?'← 返回封面':'← 上一題';
  tree.disabled=catalog;reset.disabled=false;
  if(cover){
    app.className='panel cover';
    el('p','閱讀導言',app,'section-label');
    heading('從你相信的開始');
    el('p','這是一份分支式神學測驗，不必回答所有題目。每個答案都可能通往下一題，或得到一個歷史上的教義分類。');
    el('p','請按你實際理解的方式作答。結果依原作者的觀點呈現，並非對個人信仰的正式裁定。',app,'cover-note');
    btn('開始測驗 →',()=>navigate([ROOT]),app,'primary').id='start';
  }else if(catalog){
    app.className='panel catalog';el('p','教義索引',app,'section-label');heading('所有可能結果');
    el('p','依原作分類。展開項目以閱讀解說。',app,'gloss');
    for(const [key,node] of Object.entries(QUIZ)){
      if(node.kind!=='r')continue;
      const d=el('details'),s=el('summary',verdicts[key][0],d);
      el('span',seals[node.seal],s,'category');
      if(when[key])el('p',when[key],d,'when');el('p',full[key],d);
    }
  }else if(n.kind==='q'){
    app.className='panel question';
    const t=questions[id],count=path.filter(x=>QUIZ[x].kind==='q').length;
    el('p','第 '+count+' 題',app,'section-label');heading(t[0]);
    
    const c=el('div','',app,'choices');
    n.options.forEach((o,i)=>{
      const b=btn('',()=>navigate([...path,o.to]),c,'choice');
      el('span',String.fromCharCode(65+i),b,'choice-letter').setAttribute('aria-hidden','true');
      el('span',t[i+1],b);
      el('span','›',b,'choice-arrow').setAttribute('aria-hidden','true');
    });
  }else{
    app.className='panel verdict';
    const t=verdicts[id];el('p','測驗結果 · '+seals[n.seal],app,'section-label');
    heading(t[0],'verdict-heading');el('p',n.title,app,'verdict-en');
    if(when[id])el('p',when[id],app,'when');
    const useAlt=n.alt&&(n.alt.direct?path.at(-2)===n.alt.after:path.includes(n.alt.after));
    el('p',useAlt?(id==='arian'?alt.arian+' '+full[id]:alt[id]):full[id],app,'verdict-copy');
    const s=el('div','',app,'score');el('span','原作正統路徑得分',s);el('strong',score(path)+' / '+MAX_SCORE,s);
    if(n.cont)btn('仍然繼續作答 →',()=>navigate([...path,n.cont.to]),app,'primary');
    const previous=path.at(-2);
    if(previous&&QUIZ[previous].kind==='q'){
      const q=QUIZ[previous],j=q.options.findIndex(o=>o.to===id);
      const reason=el('section','',app,'result-reason');
      el('h3','為什麼得到這個結果？',reason);
      el('p',questions[previous][0],reason,'history-context');
      el('p','你的選擇：'+questions[previous][j+1],reason,'history-choice');
      const orthodox=q.options.findIndex(o=>o.orthodox);
      if(orthodox>=0&&orthodox!==j){
        el('p','原作採用的正統答案：'+questions[previous][orthodox+1],reason);
        if(notes[previous])el('p',notes[previous],reason);
      }
      el('p','這是原作依本次答題路徑所作的分類，不表示你必然屬於該宗派。',reason,'history-context');
    }
    resultHistory(path);
    btn('查看所有可能結果',()=>navigate(path,'catalog'),app,'secondary result-catalog');

  }
  if(focus){window.scrollTo(0,0);app.querySelector('h2')?.focus({preventScroll:true});}
}
back.onclick=()=>{if(!back.disabled)window.history.back();};
reset.onclick=()=>{if(!reset.disabled)navigate([ROOT],'cover');};
tree.onclick=()=>{if(!tree.disabled)navigate(state.path,'catalog');};
render();
