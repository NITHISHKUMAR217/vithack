/** Evidence-constrained rule engine shared by the portable runtime and tests. */
export const BUILDINGS=['Town Hall','Eagle Artillery','Inferno Tower','X-Bow','Air Defense','Wizard Tower','Archer Tower','Cannon','Wall','Other Defense'];
export const TROOPS=['Barbarian','Archer','Giant','Goblin','Wall Breaker','Balloon','Wizard','Healer','Dragon','P.E.K.K.A','Baby Dragon','Miner','Electro Dragon','Yeti','Hog Rider','Valkyrie','Golem','Witch','Lava Hound','Bowler'];
export const SPELLS=['Lightning','Healing','Rage','Jump','Freeze','Poison','Earthquake','Haste','Clone','Invisibility'];
const AIR=new Set(['Balloon','Dragon','Baby Dragon','Electro Dragon','Lava Hound']);
const TANK=new Set(['Giant','Golem','P.E.K.K.A','Yeti','Lava Hound']);
const FUNNEL=new Set(['Wizard','Archer','Baby Dragon','Barbarian','Bowler']);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function validateContext(c={}){
 if(!c||typeof c!=='object')throw Error('Context must be an object');
 for(const [key,names,max] of [['buildings',BUILDINGS,300],['army',TROOPS,50],['spells',SPELLS,30]]){
  const arr=c[key]??[]; if(!Array.isArray(arr)||arr.length>max)throw Error(`Invalid ${key}`);
  const seen=new Set();
  for(const item of arr){
   if(!item||!names.includes(item[key==='buildings'?'label':'name']))throw Error(`Unsupported ${key} class`);
   if(key==='buildings'){
    if(!finite(item.x,0,1)||!finite(item.y,0,1)||typeof item.id!=='string'||item.id.length>80)throw Error('Invalid building coordinates/id');
    if(!['manual','model'].includes(item.source))throw Error('Building source required');
   }else{
    if(!Number.isInteger(item.quantity)||!finite(item.quantity,1,500)||seen.has(item.name))throw Error('Invalid or duplicate unit quantities');
    seen.add(item.name);
   }
  }
 }
 if(c.destruction!=null&&!finite(c.destruction,0,100))throw Error('Destruction must be 0–100');
 if(c.timer_seconds!=null&&(!Number.isInteger(c.timer_seconds)||!finite(c.timer_seconds,0,7200)))throw Error('Invalid timer');
 return {...c,buildings:c.buildings??[],army:c.army??[],spells:c.spells??[]};
}
export function upgrade(v={}){
 const heroes=v.heroes??{}, buildings=v.buildings??{}, active=new Set((v.current_upgrades??[]).map(x=>x.toLowerCase()));
 const roadmap=[];
 const add=(priority,name,reason,resource)=>{if(!active.has(name.toLowerCase()))roadmap.push({priority,upgrade:name,reason,resource,known_level:buildings[name]??heroes[name]??null,status:Number(v.builders_free)>0?'Review costs, availability and prerequisites in game':'Queued · no free builders entered'});};
 add(1,'Laboratory',Number(v.laboratory)>0?'Keep research aligned with the confirmed army you use. Check available research and idle status.':'Confirm the Laboratory is unlocked and its level before scheduling research.','Elixir · verify cost');
 for(const n of ['Army Camp','Clan Castle','Barracks'])if(n in buildings)add(2,n,'Confirmed offensive infrastructure; review the next available level for flexibility.','Elixir · verify cost');
 for(const [n,l] of Object.entries(heroes))add(3,n,`Entered level ${l}. Plan downtime around war readiness and check maximum available level.`,'Check in game');
 for(const n of BUILDINGS)if(n in buildings&&n!=='Town Hall')add(4,n,'Review this confirmed defense after offense and heroes, using observed coverage gaps.','Gold / elixir · verify cost');
 return {agent:'Upgrade Advisor Agent',status:'advisory',confidence:.45,evidence:[`Entered TH ${v.town_hall??1}; ${v.builders_free??0} free builders.`,`Resources entered: ${v.gold??0} gold, ${v.elixir??0} elixir, ${v.dark_elixir??0} dark elixir.`],recommendations:['Priorities use entered levels; exact costs, duration, maximum levels and affordability must be checked in game.'],warnings:['No current unlock or cost table loaded.'],data:{roadmap,village:v}};
}
export function orchestrate(input={},village={}){
 const c=validateContext(input), b=c.buildings, defenses=b.filter(x=>!['Town Hall','Wall'].includes(x.label));
 const confidence=b.length?Math.min(.75,.22+b.length*.035):0;
 const agent=(name,recommendations,data={},warnings=[])=>({agent:name,status:b.length?'ready':'needs_input',confidence,evidence:[`${b.length} verified point annotations: ${b.filter(x=>x.source==='manual').length} manual, ${b.filter(x=>x.source==='model').length} model.`],recommendations,warnings,data});
 const entries=[['North',.5,.08],['East',.92,.5],['South',.5,.92],['West',.08,.5]].map(([side,x,y])=>({side,x,y,density:+defenses.reduce((sum,d)=>sum+1/Math.max(.08,Math.hypot(d.x-x,d.y-y)),0).toFixed(2)})).sort((a,z)=>a.density-z.density);
 const counts={};b.forEach(x=>counts[x.label]=(counts[x.label]??0)+1);
 const scout=agent('Scout Agent',b.length?[`Inspect ${entries[0].side.toLowerCase()} first: lowest relative density among marked defenses.`,'Verify walls, legal deployment tiles and possible traps visually.']:['Capture a base frame and mark its Town Hall and major defenses.'],{entries:b.length?entries:[],counts},['Entry density is a screen-coordinate heuristic; missing buildings and actual ranges are unknown.']);
 const strategies=[];
 if(defenses.length&&c.target_confirmed&&c.army.length&&c.army_confirmed){
  for(const [i,entry] of entries.slice(0,2).entries()){
   const remaining=new Map(c.army.map(t=>[t.name,t.quantity])),steps=[],dx=.5-entry.x,dy=.5-entry.y;
   const point=offset=>({x:Math.max(.03,Math.min(.97,entry.x-dy*offset)),y:Math.max(.03,Math.min(.97,entry.y+dx*offset))});
   const add=(instruction,units,offset=0,kind='troop',position=point(offset))=>steps.push({number:steps.length+1,instruction,units,kind,...position});
   const tank=c.army.find(t=>TANK.has(t.name));
   if(tank){const quantity=Math.min(2,tank.quantity);remaining.set(tank.name,tank.quantity-quantity);add(`Consider ${quantity} ${tank.name} on the ${entry.side.toLowerCase()} approach after checking the perimeter.`,[{name:tank.name,quantity}]);}
   const funnel=c.army.find(t=>FUNNEL.has(t.name)&&remaining.get(t.name)>0);
   if(funnel){const quantity=Math.min(2,remaining.get(funnel.name));remaining.set(funnel.name,remaining.get(funnel.name)-quantity);add(`Use ${quantity} ${funnel.name} to establish a funnel by clearing outside buildings.`,[{name:funnel.name,quantity}],-.35);}
   const main=[...remaining].filter(([,q])=>q>0).map(([name,quantity])=>({name,quantity}));
   if(main.length)add('Once the funnel is confirmed, manually deploy the remaining selected army at this approach.',main,.15);
   const target=b.find(d=>['Inferno Tower','Eagle Artillery','Air Defense'].includes(d.label));
   const spell=c.spells_confirmed&&c.spells.find(s=>['Freeze','Healing','Rage'].includes(s.name));
   if(spell&&target)add(`Consider 1 ${spell.name} only when ${spell.name==='Freeze'?'the marked defense threatens your army':'your army reaches the marked engagement area'}.`,[{name:spell.name,quantity:1}],0,'spell',{x:target.x,y:target.y});
   const risks=['Hidden traps and missing annotations may change this route.','Approximate screen positions; confirm legal tiles and in-game ranges.'];
   if(c.army.some(u=>AIR.has(u.name))&&b.some(x=>x.label==='Air Defense'))risks.push('Air units selected: inspect marked Air Defenses before committing.');
   if(!c.walls_reviewed&&c.army.some(u=>!AIR.has(u.name)))risks.push('Ground pathing is unverified; review wall compartments.');
   strategies.push({id:`entry-${i}`,title:`${entry.side} · ${c.army.some(u=>AIR.has(u.name))?'Air / mixed':'Ground'} approach`,entry,steps,risks,relative_density:entry.density,confidence:Math.min(.7,.25+b.length*.025),basis:'Ranks marked-defense density only. No predicted stars or win probability.'});
  }
 }
 const attack=agent('Attack Strategy Agent',strategies.length?['Two candidate approaches use only confirmed troop quantities.']:['Mark at least one defensive structure, verify the frame, then confirm your available army.'],{strategies},strategies.length?[]:['Deployment guidance withheld until defenses, frame confirmation and army confirmation are available. A Town Hall marker alone cannot establish a weak approach.']);
 const suggestions=c.destruction==null?['Enter the visible destruction percentage and timer for situational prompts.']:c.destruction>=100?['Entered destruction is 100%. Confirm stars and save the result.']:c.destruction>=70?['Inspect remaining buildings, surviving troops and time before cleanup.']:['Watch the funnel and main army path; inspect high-risk defenses before committing spells.'];
 if(c.timer_seconds!=null&&c.timer_seconds<=45)suggestions.push('45 seconds or less entered: inspect isolated buildings and undeployed troops for cleanup.');
 const battle=agent('Battle Assistant Agent',suggestions,{destruction:c.destruction??null,timer_seconds:c.timer_seconds??null},['Troop deployments and remaining quantities are not automatically tracked.']);
 const quadrants=[0,0,0,0];defenses.forEach(x=>quadrants[(x.y>.5?2:0)+(x.x>.5?1:0)]++);
 const mean=defenses.length/4, score=defenses.length?Math.round(100*(1-quadrants.reduce((s,n)=>s+Math.abs(n-mean),0)/(2*defenses.length))):null;
 const improvements=['Inspect actual air and ground coverage in game; point markers cannot establish exact ranges.','Review separate wall compartments and protect high-value buildings while avoiding concentrated spell value.'];
 const movements=[],th=b.find(x=>x.label==='Town Hall');
 if(th&&Math.min(th.x,th.y,1-th.x,1-th.y)<.2){improvements.unshift('Town Hall is near the screenshot edge. Verify screenshot framing before considering centralization.');movements.push({id:th.id,from:{x:th.x,y:th.y},to:{x:.5,y:.5},reason:'Conceptual centralization; verify buildable tiles.'});}
 if(defenses.length&&quadrants.includes(0))improvements.unshift('A screenshot quadrant has no marked defenses. Check missing annotations or uneven placement.');
 const defense=agent('Defense Advisor Agent',b.length?improvements:['Upload your village and mark defenses to assess distribution.'],{score,score_label:'Annotation distribution balance',quadrants,movements,air_capable_markers:defenses.filter(x=>['Air Defense','Archer Tower','Wizard Tower','X-Bow','Inferno Tower'].includes(x.label)).length,ground_defense_markers:defenses.length},['Distribution balance is not a defensive strength score or guaranteed outcome.','Danger circles are illustrative, not tile-calibrated.']);
 const checklist=[['Target frame and annotations confirmed',c.target_confirmed&&b.length>0],['Army quantities and unlocks confirmed',c.army_confirmed&&c.army.length>0],['Spells checked, including none',c.spells_confirmed],['Selected heroes ready',c.heroes_ready],['Clan Castle reinforcements checked',c.cc_confirmed]].map(([label,ready])=>({label,ready:!!ready}));
 const war=agent('War Preparation Agent',['Train the entered army quantities. Verify total housing and unlocks in game.','Plan spells against marked defenses; no unconfirmed spells are recommended.',c.cc_capacity?`Request compatible reinforcements within your entered ${c.cc_capacity} housing capacity.`:'Confirm Clan Castle capacity or explicitly confirm no reinforcements.'],{readiness_score:checklist.filter(x=>x.ready).length*20,checklist,army:c.army,spells:c.spells,training_priorities:c.army.map(x=>x.name)},['Readiness measures checklist completion, not attack success.']);
 const decision={strategy_id:strategies[0]?.id??null,title:strategies[0]?.title??'Awaiting base and army',confidence:strategies[0]?.confidence??0,reason:strategies.length?'Lowest relative density of marked defenses; verify funnels, walls and traps manually.':'Capture and annotate a base, then confirm the available army.',confidence_label:'Evidence completeness · not win probability'};
 return {mode:'rule_based',agents:[scout,attack,battle,defense,upgrade(village),war],strategies,decision,debate:strategies.map((s,i)=>({strategy_id:s.id,rank:i+1,support:`Relative marked-defense density ${s.relative_density}; uses only confirmed units.`,objection:s.risks.join(' ')})),llm:{status:'disabled',text:null}};
}
