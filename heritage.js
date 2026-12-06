'use strict';
const $ = (s) => document.querySelector(s);
const people = new Map();
let selected = 'Khwaja Ibrahim Ashai', tab = 'tree';
const ensure = (name) => { name=name.trim(); if(!people.has(name)) people.set(name,{name,notes:[],dates:[],unions:[],parents:[]}); return people.get(name); };
function parse(source){
  let current=null, union=null;
  for(const raw of source.split(/\r?\n/)){
    const line=raw.trim(); if(!line) continue;
    const property=line.match(/^([cln]):\s*(.*)$/);
    if(property){ if(!current) continue; const [,type,value]=property;
      if(type==='c' && union){ for(const childName of value.split(',').map(x=>x.trim()).filter(Boolean)){const child=ensure(childName); if(!union.children.includes(child.name)) union.children.push(child.name); for(const parent of union.parents) if(!child.parents.includes(parent)) child.parents.push(parent); } }
      else if(type==='n' && !current.notes.includes(value)) current.notes.push(value);
      else if(type==='l' && !current.dates.includes(value)) current.dates.push(value);
      continue;
    }
    const parts=line.split(/\s+\+\s+/).map(x=>x.trim());
    current=ensure(parts[0]); union=null;
    if(parts.length>1){const parents=parts.filter(x=>x && x!=='?'); parents.forEach(ensure); union={parents,children:[]}; for(const name of parents) ensure(name).unions.push(union);}
  }
}
function element(tag, className, text){const el=document.createElement(tag); if(className) el.className=className; if(text!==undefined) el.textContent=text; return el;}
function choose(name){selected=name;tab='tree'; render(); window.dispatchEvent(new CustomEvent('family-focus',{detail:name})); if(matchMedia('(max-width:700px)').matches) $('.main-panel').scrollIntoView({behavior:'smooth',block:'start'});}
function descendants(person){return [...new Set(person.unions.flatMap(u=>u.children))];}
function renderDirectory(){const query=$('#search').value.trim().toLocaleLowerCase();const results=[...people.keys()].filter(name=>name.toLocaleLowerCase().includes(query)).sort((a,b)=>a.localeCompare(b));$('#count').textContent=`${results.length} ${results.length===1?'person':'people'} ${query?'found':'in the archive'}`; const box=$('#people');box.replaceChildren();for(const name of results){const button=element('button','person'+(name===selected?' selected':''),name);button.type='button';button.onclick=()=>choose(name);box.append(button);}if(!results.length)box.append(element('p','empty','No names found. Try another spelling.'));}
function renderNodes(names, ancestors){const list=element('ul','tree-list');for(const name of names){const p=people.get(name);if(!p)continue;const li=document.createElement('li');const children=descendants(p);const cyclic=ancestors.has(name); if(children.length&&!cyclic){const details=document.createElement('details'), summary=document.createElement('summary'), toggle=element('span','toggle','›'), button=element('button','tree-node',name); button.type='button';button.onclick=(e)=>{e.preventDefault();choose(name)};summary.append(toggle,button);details.append(summary);details.addEventListener('toggle',()=>{if(details.open && details.children.length===1) details.append(renderNodes(children,new Set([...ancestors,name])));});li.append(details);} else {const b=element('button','tree-node',name+(cyclic?' (already shown)':''));b.type='button';b.onclick=()=>choose(name);li.append(b);}list.append(li);}return list;}
function nameLinks(names){const p=document.createElement('p');if(!names.length){p.textContent='Not recorded in this source.';return p;}names.forEach((n,i)=>{if(i)p.append(document.createTextNode(' · '));const b=element('button','inline-link',n);b.type='button';b.onclick=()=>choose(n);p.append(b);});return p;}
function section(title,content){const div=element('section','info-block');div.append(element('h4','',title),content);return div;}
function render(){const person=people.get(selected);if(!person)return;$('#selected-name').textContent=selected;renderDirectory();document.querySelectorAll('.tab').forEach(b=>{const active=b.dataset.tab===tab;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});const view=$('#view');view.replaceChildren();if(tab==='tree'){const children=descendants(person);view.append(element('p','tree-caption','Select a name to explore it. Use the arrows to expand branches.'));const root=element('div','tree-root',selected);view.append(root);if(children.length)view.append(renderNodes(children,new Set([selected])));else view.append(element('p','empty','No descendants are recorded for this person in the source.'));}else{const partners=[...new Set(person.unions.flatMap(u=>u.parents.filter(n=>n!==selected)))];view.append(section('PARENTS',nameLinks(person.parents)),section('PARTNERS',nameLinks(partners)),section('CHILDREN',nameLinks(descendants(person))));if(person.dates.length)view.append(section('DATES AS RECORDED',element('p','',person.dates.join(' · '))));if(person.notes.length){const ul=document.createElement('ul');person.notes.forEach(note=>ul.append(element('li','',note)));view.append(section('FAMILY NOTES',ul));}if(!person.notes.length&&!person.dates.length)view.append(element('p','empty','No additional notes or dates are recorded for this person.'));}}
$('#search').addEventListener('input',renderDirectory);$('#reset').onclick=()=>{selected='Khwaja Ibrahim Ashai';tab='tree';$('#search').value='';render();window.dispatchEvent(new CustomEvent('family-focus',{detail:selected}))};document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render()});
fetch('myFamily.txt').then(r=>{if(!r.ok)throw Error('Could not load the family record');return r.text()}).then(source=>{parse(source);render();window.dispatchEvent(new Event('family-data-ready'))}).catch(()=>{$('#view').textContent='The family record could not be loaded. Please refresh the page.';});
