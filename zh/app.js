import {QUIZ,ROOT} from '../src/quiz.ts';
import {questions,verdicts,alt,seals} from './translation.js';
import {notes,gloss,when,full} from './details.js';
import {score,MAX_SCORE} from '../src/graph.ts';

const app=document.querySelector('#app');
const back=document.querySelector('#back');
const reset=document.querySelector('#reset');
const tree=document.querySelector('#tree');
const MARK='trinity-zh-v2';
const rootState=()=>({mark:MARK,path:[ROOT],view:'quiz',depth:0});
function valid(s){
  if(!s||s.mark!==MARK||!Array.isArray(s.path)||s.path[0]!==ROOT||
    !['quiz','catalog'].includes(s.view)||!Number.isInteger(s.depth)||s.depth<0)return false;
  return s.path.every((id,i)=>{
    const n=QUIZ[id];if(!n)return false;
    if(!i)return true;
    const prev=QUIZ[s.path[i-1]];
    return prev.kind==='q'?prev.options.some(o=>o.to===id):prev.cont?.to===id;
  });
}
let state=valid(window.history.state)?window.history.state:rootState();
window.history.replaceState(state,'');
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
function previousNote(path){
  const previous=path.at(-2),id=path.at(-1);
  if(previous&&QUIZ[previous].kind==='q'&&QUIZ[previous].options.some(o=>o.to===id&&o.settled)){
    const d=el('details','',app,'previous-note');
    el('summary','上一題的教義與歷史背景',d);el('p',notes[previous],d);
  }
}
function render(focus=false){
  app.replaceChildren();
  const path=state.path,id=path.at(-1),n=QUIZ[id],catalog=state.view==='catalog';
  back.disabled=state.depth===0;
  back.textContent=catalog?'← 返回作答':path.length===1?'← 返回':'← 上一題';
  tree.disabled=catalog;reset.disabled=!catalog&&path.length===1;
  if(catalog){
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
    if(gloss[id])el('p',gloss[id],app,'gloss');
    if(n.glossLink){const a=el('a','聖派翠克的錯誤比喻（原作推薦影片）',app,'reference');a.href=n.glossLink.href;a.target='_blank';a.rel='noopener noreferrer'}
    const c=el('div','',app,'choices');
    n.options.forEach((o,i)=>{
      const b=btn('',()=>navigate([...path,o.to]),c,'choice');
      el('span',String.fromCharCode(65+i),b,'choice-letter').setAttribute('aria-hidden','true');
      el('span',t[i+1],b);
      el('span','›',b,'choice-arrow').setAttribute('aria-hidden','true');
    });
    previousNote(path);
  }else{
    app.className='panel verdict';
    const t=verdicts[id];el('p','測驗結果 · '+seals[n.seal],app,'section-label');
    heading(t[0],'verdict-heading');el('p',n.title,app,'verdict-en');
    if(when[id])el('p',when[id],app,'when');
    const useAlt=n.alt&&(n.alt.direct?path.at(-2)===n.alt.after:path.includes(n.alt.after));
    el('p',useAlt?(id==='arian'?alt.arian+' '+full[id]:alt[id]):full[id],app,'verdict-copy');
    const s=el('div','',app,'score');el('span','原作正統路徑得分',s);el('strong',score(path)+' / '+MAX_SCORE,s);
    if(n.cont)btn('仍然繼續作答 →',()=>navigate([...path,n.cont.to]),app,'primary');
    previousNote(path);
    const d=el('details');el('summary','查看答題歷程',d);const l=el('ol','',d);
    path.slice(0,-1).forEach((x,i)=>{
      const q=QUIZ[x];if(q.kind==='q'){const j=q.options.findIndex(o=>o.to===path[i+1]);
      const li=el('li',questions[x][0],l);el('div','選擇：'+questions[x][j+1],li,'gloss');}
    });
  }
  if(focus){window.scrollTo(0,0);app.querySelector('h2')?.focus({preventScroll:true});}
}
back.onclick=()=>{if(!back.disabled)window.history.back();};
reset.onclick=()=>{if(!reset.disabled)navigate([ROOT]);};
tree.onclick=()=>{if(!tree.disabled)navigate(state.path,'catalog');};
render();
