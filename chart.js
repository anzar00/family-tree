'use strict';
let familyCy = null;
let chartFocus = 'Khwaja Ibrahim Ashai';
const chartContainer = document.getElementById('family-chart');
const allUnions = () => [...new Set([...people.values()].flatMap(person => person.unions))];
const chartDescriptions = {
  lineage: 'Recorded ancestors and descendants of the selected person. Side branches and partners are excluded.',
  descendants: 'The selected person and their recorded descendants.',
  ancestors: 'The selected person and their recorded ancestors.',
  close: 'Recorded parents, siblings, partners and children of the selected person.',
  cousins: 'Recorded first cousins, plus siblings, parents, grandparents and aunts or uncles that connect them. Shared recorded grandparents determine this view.',
  all: 'Every person in the existing record, including disconnected branches. Generation depth does not limit this view.'
};
function relatives(name, direction, depth) {
  const seen = new Set([name]); let frontier = [name];
  for (let i=0; frontier.length && i<depth; i++) {
    const next=[];
    for (const current of frontier) {
      const person=people.get(current); if (!person) continue;
      const neighbors=direction==='up'?person.parents:descendants(person);
      for (const neighbor of neighbors) if(people.has(neighbor)&&!seen.has(neighbor)){seen.add(neighbor);next.push(neighbor);}
    }
    frontier=next;
  }
  return seen;
}
function siblingsOf(name) {
  const person=people.get(name); if(!person)return [];
  return [...new Set(person.parents.flatMap(p=>people.has(p)?descendants(people.get(p)):[]))].filter(n=>n!==name);
}
function chartFamily(name, depth, view='lineage') {
  const result=new Set([name]); const add=values=>{for(const v of values) if(people.has(v)) result.add(v)};
  const person=people.get(name); if(!person)return result;
  if(view==='all') {add(people.keys());return result;}
  if(view==='lineage'||view==='ancestors') add(relatives(name,'up',depth));
  if(view==='lineage'||view==='descendants') add(relatives(name,'down',depth));
  if(view==='close') {add(person.parents);add(siblingsOf(name));add(descendants(person));add(person.unions.flatMap(u=>u.parents.filter(p=>p!==name)));}
  if(view==='cousins') {
    add(person.parents);add(siblingsOf(name));
    for(const parent of person.parents) {
      const p=people.get(parent); if(!p)continue; add(p.parents);
      const auntsAndUncles=siblingsOf(parent);add(auntsAndUncles);
      for(const relative of auntsAndUncles) add(descendants(people.get(relative)));
    }
  }
  return result;
}
let chartHistory=[];
function focusPerson(name, remember=true) {
  if(!people.has(name))return;
  if(remember && name!==chartFocus)chartHistory.push(chartFocus);
  selected=name;tab='tree';render();drawFamilyChart(name);
}
function drawFamilyChart(name) {
  if (!people.has(name)) return;
  chartFocus=name;
  document.getElementById('chart-focus').textContent=name;
  if (typeof cytoscape !== 'function') {
    chartContainer.replaceChildren(); const message=document.createElement('p'); message.className='chart-loading';message.textContent='The chart library could not load. Please check your connection; the searchable directory below is still available.';chartContainer.append(message);return;
  }
  const rawDepth=document.getElementById('chart-depth').value;
  const view=document.getElementById('chart-view').value;
  const included=chartFamily(name,rawDepth==='all'?Infinity:Number(rawDepth),view);
  document.getElementById('chart-depth').disabled=['close','cousins','all'].includes(view);
  document.getElementById('chart-view-help').textContent=chartDescriptions[view];
  document.getElementById('chart-count').textContent=`${included.size} ${included.size===1?'person':'people'} shown`;
  document.getElementById('chart-back').disabled=!chartHistory.length;
  const ids=new Map([...people.keys()].map((key,index)=>[key,'p'+index]));
  const nodes=[...included].map(key=>({data:{id:ids.get(key),name:key},classes:key===name?'focus':'person'}));
  const edges=[];
  allUnions().forEach((union,index)=>{
    const parents=union.parents.filter(p=>included.has(p));const children=union.children.filter(c=>included.has(c));
    if(!parents.length || (!children.length && parents.length<2))return;
    const u='u'+index;nodes.push({data:{id:u,name:''},classes:'union'});
    for(const p of parents)edges.push({data:{id:u+'-'+ids.get(p),source:ids.get(p),target:u}});
    for(const c of children)edges.push({data:{id:u+'-'+ids.get(c),source:u,target:ids.get(c)}});
  });
  chartContainer.replaceChildren();if(familyCy)familyCy.destroy();
  familyCy=cytoscape({container:chartContainer,elements:[...nodes,...edges],minZoom:.12,maxZoom:2.2,wheelSensitivity:.22,selectionType:'single',style:[
    {selector:'node.person',style:{'shape':'round-rectangle','width':180,'height':58,'background-color':'#fffdf7','border-color':'#c5d1bd','border-width':1,'label':'data(name)','color':'#274b3b','font-family':'Georgia, serif','font-size':13,'text-wrap':'wrap','text-max-width':'160px','text-valign':'center','text-halign':'center','shadow-blur':10,'shadow-opacity':.12,'shadow-color':'#506a59','shadow-offset-y':3}},
    {selector:'node.focus',style:{'shape':'round-rectangle','width':190,'height':64,'background-color':'#1e5142','border-color':'#c9ad7b','border-width':2,'label':'data(name)','color':'#fffdf1','font-family':'Georgia, serif','font-size':14,'text-wrap':'wrap','text-max-width':'170px','text-valign':'center','text-halign':'center'}},
    {selector:'node.union',style:{'shape':'diamond','width':9,'height':9,'background-color':'#b09565','border-width':0,'label':''}},
    {selector:'edge',style:{'width':1.5,'line-color':'#9aaf9c','curve-style':'taxi','taxi-direction':'downward','taxi-turn':'50%','target-arrow-shape':'none'}}
  ],layout:{name:'breadthfirst',directed:true,spacingFactor:1.35,padding:45,fit:true,animate:false,nodeDimensionsIncludeLabels:true}});
  if (familyCy.zoom() < .65) { familyCy.zoom(.65); familyCy.center(familyCy.getElementById(ids.get(name))); }
  familyCy.on('tap','node.person, node.focus',e=>focusPerson(e.target.data('name')));
}
window.addEventListener('family-data-ready',()=>{
  const options=document.getElementById('chart-names');
  for(const name of [...people.keys()].sort((a,b)=>a.localeCompare(b))) {const option=document.createElement('option');option.value=name;options.append(option);}
  drawFamilyChart(chartFocus);
});
window.addEventListener('family-focus',e=>{if(e.detail!==chartFocus)chartHistory.push(chartFocus);drawFamilyChart(e.detail)});
document.getElementById('chart-depth').addEventListener('change',()=>drawFamilyChart(chartFocus));
document.getElementById('chart-view').addEventListener('change',()=>drawFamilyChart(chartFocus));
document.getElementById('chart-search-form').addEventListener('submit',e=>{
  e.preventDefault(); const input=document.getElementById('chart-search'); const query=input.value.trim().toLocaleLowerCase();
  const matches=[...people.keys()].filter(n=>n.toLocaleLowerCase().includes(query));
  const exact=matches.find(n=>n.toLocaleLowerCase()===query); const message=document.getElementById('chart-search-message');
  if(!query){message.textContent='Enter a name to search.';return;}
  if(!exact&&matches.length!==1){message.textContent=matches.length?'Choose a full name from the suggestions.':'No recorded name found.';return;}
  message.textContent='';input.value=exact||matches[0];focusPerson(input.value);
});
document.getElementById('chart-back').addEventListener('click',()=>{if(chartHistory.length)focusPerson(chartHistory.pop(),false)});
document.getElementById('chart-root').addEventListener('click',()=>{document.getElementById('search').value='';focusPerson('Khwaja Ibrahim Ashai')});
document.getElementById('chart-fit').addEventListener('click',()=>familyCy?.fit(undefined,45));
document.getElementById('chart-center').addEventListener('click',()=>{if(familyCy){const focus=familyCy.nodes('.focus');if(focus.length)familyCy.center(focus)}});
function zoomBy(factor){if(!familyCy)return;familyCy.zoom({level:Math.max(familyCy.minZoom(),Math.min(familyCy.maxZoom(),familyCy.zoom()*factor)),renderedPosition:{x:familyCy.width()/2,y:familyCy.height()/2}})}
document.getElementById('chart-zoom-in').addEventListener('click',()=>zoomBy(1.3));
document.getElementById('chart-zoom-out').addEventListener('click',()=>zoomBy(1/1.3));
document.getElementById('chart-fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.chart-shell').requestFullscreen()}catch(e){console.warn('Fullscreen unavailable',e)}});
document.addEventListener('fullscreenchange',()=>{if(familyCy){familyCy.resize();familyCy.fit(undefined,45)}});
