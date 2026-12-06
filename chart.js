'use strict';
let familyCy = null;
let chartFocus = 'Khwaja Ibrahim Ashai';
const chartContainer = document.getElementById('family-chart');
const allUnions = () => [...new Set([...people.values()].flatMap(person => person.unions))];
function chartFamily(name, depth) {
  const included = new Set([name]);
  if (depth === Infinity) { for (const key of people.keys()) included.add(key); return included; }
  let frontier = [name];
  for (let level=0;level<depth;level++) {
    const next=[];
    for (const current of frontier) for (const child of descendants(people.get(current))) if (!included.has(child)) {included.add(child);next.push(child);}
    frontier=next;
  }
  // Include the selected person's direct parents as context without inventing missing relatives.
  for (const parent of people.get(name).parents) included.add(parent);
  // A second recorded parent is needed to show the family connection correctly.
  for (const union of allUnions()) if (union.children.some(c=>included.has(c)) && union.parents.some(p=>included.has(p))) for (const parent of union.parents) included.add(parent);
  return included;
}
function drawFamilyChart(name) {
  if (!people.has(name)) return;
  chartFocus=name;
  document.getElementById('chart-focus').textContent=name;
  if (typeof cytoscape !== 'function') {
    chartContainer.replaceChildren(); const message=document.createElement('p'); message.className='chart-loading';message.textContent='The chart library could not load. Please check your connection; the searchable directory below is still available.';chartContainer.append(message);return;
  }
  const rawDepth=document.getElementById('chart-depth').value;
  const included=chartFamily(name,rawDepth==='all'?Infinity:Number(rawDepth));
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
  familyCy.on('tap','node.person, node.focus',e=>{const newName=e.target.data('name');selected=newName;tab='tree';render();drawFamilyChart(newName);});
}
window.addEventListener('family-data-ready',()=>drawFamilyChart(chartFocus));
window.addEventListener('family-focus',e=>drawFamilyChart(e.detail));
document.getElementById('chart-depth').addEventListener('change',()=>drawFamilyChart(chartFocus));
document.getElementById('chart-root').addEventListener('click',()=>{selected='Khwaja Ibrahim Ashai';tab='tree';document.getElementById('search').value='';render();drawFamilyChart(selected)});
document.getElementById('chart-fit').addEventListener('click',()=>familyCy?.fit(undefined,45));
function zoomBy(factor){if(!familyCy)return;familyCy.zoom({level:Math.max(familyCy.minZoom(),Math.min(familyCy.maxZoom(),familyCy.zoom()*factor)),renderedPosition:{x:familyCy.width()/2,y:familyCy.height()/2}})}
document.getElementById('chart-zoom-in').addEventListener('click',()=>zoomBy(1.3));
document.getElementById('chart-zoom-out').addEventListener('click',()=>zoomBy(1/1.3));
document.getElementById('chart-fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.chart-shell').requestFullscreen()}catch(e){console.warn('Fullscreen unavailable',e)}});
document.addEventListener('fullscreenchange',()=>{if(familyCy){familyCy.resize();familyCy.fit(undefined,45)}});
