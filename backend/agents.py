"""Six specialists with structured, bounded output. No API credentials required."""
import math
from .schemas import AgentResult, Context, Village

def output(name, context, recommendations, data=None, warnings=None, evidence=None):
    n = len(context.buildings)
    confidence = min(.75,.22+n*.035) if n else 0
    return AgentResult(agent=name,status='ready' if n else 'needs_input',confidence=confidence,evidence=evidence or [f'{n} user/model annotations; no hidden defenses inferred.'],recommendations=recommendations,warnings=warnings or [],data=data or {})

def scout(ctx:Context):
    if not ctx.buildings:
        return output('Scout Agent',ctx,['Upload a base image, then mark the Town Hall and major defenses.'],warnings=['No verified base evidence; entry points are withheld.'])
    sides = {'North':(0.5,.08),'East':(.92,.5),'South':(.5,.92),'West':(.08,.5)}
    defenses = [b for b in ctx.buildings if b.label not in ['Wall','Town Hall']]
    costs = []
    for side,(x,y) in sides.items():
        density = sum(1/max(.08,math.hypot(b.x-x,b.y-y)) for b in defenses)
        costs.append({'side':side,'x':x,'y':y,'density':round(density,2)})
    costs.sort(key=lambda c:c['density'])
    counts={}
    for b in ctx.buildings:
        counts[b.label]=counts.get(b.label,0)+1
    return output('Scout Agent',ctx,[f"Inspect {costs[0]['side'].lower()} first: it has the lowest relative density among marked defenses.",'Confirm funnels, walls and traps visually before committing.'],{'entries':costs,'counts':counts},['Density ignores missing buildings, range, elevation and hidden traps.','Wall compartments are not automatically segmented.'])

AIR = {'Balloon','Dragon','Baby Dragon','Electro Dragon','Lava Hound'}
TANKS = {'Giant','Golem','P.E.K.K.A','Yeti','Lava Hound'}
FUNNEL = {'Wizard','Archer','Baby Dragon','Barbarian','Bowler'}

def attack(ctx:Context, reconnaissance:AgentResult):
    defenses=[b for b in ctx.buildings if b.label not in ['Town Hall','Wall']]
    if not defenses or not ctx.target_confirmed or not ctx.army or not ctx.army_confirmed:
        return output('Attack Strategy Agent',ctx,['Mark at least one defensive structure, verify the frame, then confirm your available troop quantities.'],{'strategies':[]},['A Town Hall marker alone cannot establish a weak approach. No guidance without verified base and army.'])
    entries = reconnaissance.data['entries'][:2]
    names = {u.name for u in ctx.army}
    air = bool(names & AIR)
    strategies=[]
    for i,entry in enumerate(entries):
        pos=(entry['x'],entry['y'])
        inward=(.5-pos[0],.5-pos[1])
        tangent=(-inward[1],inward[0])
        def point(offset=0,depth=0):
            return {'x':max(.03,min(.97,pos[0]+tangent[0]*offset+inward[0]*depth)),'y':max(.03,min(.97,pos[1]+tangent[1]*offset+inward[1]*depth))}
        remaining = {u.name:u.quantity for u in ctx.army}
        steps=[]
        def add(text,units,offset=0,depth=0,kind='troop'):
            steps.append({'number':len(steps)+1,'instruction':text,'units':units,'kind':kind,**point(offset,depth)})
        tank=next((u for u in ctx.army if u.name in TANKS),None)
        if tank:
            q=min(tank.quantity,2)
            remaining[tank.name]-=q
            add(f'Consider {q} {tank.name} at the {entry["side"].lower()} approach after checking the perimeter.',[{'name':tank.name,'quantity':q}])
        funnel=next((u for u in ctx.army if u.name in FUNNEL and remaining[u.name]>0),None)
        if funnel:
            q=min(remaining[funnel.name],2)
            remaining[funnel.name]-=q
            add(f'Use {q} {funnel.name} to remove outside buildings and establish a funnel.',[{'name':funnel.name,'quantity':q}],-.35)
        main=[{'name':name,'quantity':q} for name,q in remaining.items() if q>0]
        if main:
            add('After confirming the funnel, manually deploy the remaining selected army at the marked approach.',main,.15)
        # Spell markers are conditional observation prompts, not exact simulation.
        if ctx.spells_confirmed:
            target = next((b for b in ctx.buildings if b.label in ['Inferno Tower','Eagle Artillery','Air Defense']),None)
            spell=next((s for s in ctx.spells if s.name in ['Freeze','Rage','Healing']),None)
            if spell and target:
                instruction = f'Consider 1 {spell.name} only when '
                instruction += 'the marked defense is threatening your troops.' if spell.name=='Freeze' else 'your army reaches this marked engagement area.'
                steps.append({'number':len(steps)+1,'instruction':instruction,'units':[{'name':spell.name,'quantity':1}],'kind':'spell','x':target.x,'y':target.y})
        risks=['Missing defenses and traps may change this route.','Deployment points are approximate screen positions; verify legal tiles.']
        if air and any(b.label=='Air Defense' for b in ctx.buildings):
            risks.append('Selected army includes air units; marked Air Defenses require attention.')
        if not ctx.walls_reviewed and not all(u.name in AIR for u in ctx.army):
            risks.append('Ground pathing unverified: review wall compartments and entry access.')
        strategies.append({'id':f'entry-{i}','title':f'{entry["side"]} · '+('Air / mixed approach' if air else 'Ground approach'),'entry':entry,'steps':steps,'risks':risks,'relative_density':entry['density'],'confidence':min(.7,.25+len(ctx.buildings)*.025),'basis':'Lower density of marked defenses; no predicted star outcome.'})
    result=output('Attack Strategy Agent',ctx,['Two candidate approaches use only your confirmed troops and marked base.'],{'strategies':strategies})
    return result

def battle(ctx:Context):
    tips=[]
    if ctx.destruction is None:
        tips.append('Enter the visible destruction percentage to enable situational prompts.')
    elif ctx.destruction>=100:
        tips.append('Entered destruction is 100%. Confirm stars and save the battle result.')
    elif ctx.destruction>=70:
        tips.append('Inspect remaining buildings and time before committing any undeployed units.')
    else:
        tips.append('Watch the funnel and main army path. Re-check marked high-risk defenses before using a spell.')
    if ctx.timer_seconds is not None and ctx.timer_seconds<=45:
        tips.append('45 seconds or less entered: inspect isolated buildings and surviving troops for cleanup.')
    return output('Battle Assistant Agent',ctx,tips,{'destruction':ctx.destruction,'timer_seconds':ctx.timer_seconds},['Remaining troop quantities are user-confirmed; deployments are not automatically tracked.'])

def defense(ctx:Context):
    if not ctx.buildings:
        return output('Defense Advisor Agent',ctx,['Upload your village and annotate defenses to inspect distribution.'],{'score':None})
    defenses=[b for b in ctx.buildings if b.label not in ['Town Hall','Wall']]
    quadrants=[0,0,0,0]
    for b in defenses:
        quadrants[(2 if b.y>.5 else 0)+(1 if b.x>.5 else 0)]+=1
    mean=sum(quadrants)/4
    imbalance=sum(abs(q-mean) for q in quadrants)/max(1,2*sum(quadrants))
    score=round(100*(1-imbalance)) if defenses else None
    tips=[]
    movements=[]
    th=next((b for b in ctx.buildings if b.label=='Town Hall'),None)
    if th and min(th.x,1-th.x,th.y,1-th.y)<.2:
        tips.append('Marked Town Hall is near the screenshot edge. Verify the base is centered, then consider stronger surrounding compartments.')
        movements.append({'id':th.id,'from':{'x':th.x,'y':th.y},'to':{'x':.5,'y':.5},'reason':'Conceptual centralization; confirm buildable tiles.'})
    if defenses and min(quadrants)==0:
        tips.append('One image quadrant has no marked defenses. Check for missing annotations or uneven distribution.')
        crowded=max(range(4),key=lambda i:quadrants[i])
        empty=min(range(4),key=lambda i:quadrants[i])
        candidate=next((b for b in defenses if (2 if b.y>.5 else 0)+(1 if b.x>.5 else 0)==crowded),None)
        if candidate:
            movements.append({'id':candidate.id,'from':{'x':candidate.x,'y':candidate.y},'to':{'x':.7 if empty%2 else .3,'y':.7 if empty>=2 else .3},'reason':'Conceptual distribution improvement; verify village tiles and actual ranges.'})
    air=sum(b.label in ['Air Defense','Archer Tower','Wizard Tower','Inferno Tower','X-Bow'] for b in defenses)
    tips.extend(['Inspect air-targeting defenses for overlapping in-game coverage. X-Bow and Inferno modes must be checked manually.','Use separate wall compartments to slow ground movement; no compartment score is inferred from point markers.','Protect high-value defenses while separating them to reduce concentrated spell value.'])
    return output('Defense Advisor Agent',ctx,tips,{'score':score,'score_label':'Annotation distribution balance','quadrants':quadrants,'air_capable_markers':air,'ground_defense_markers':len(defenses),'movements':movements},['Balance score is a quadrant heuristic, not defensive strength or a guaranteed outcome.','Danger circles are illustrative; tile scale, levels and modes are uncalibrated.'])

def upgrade(v:Village):
    active={s.lower() for s in v.current_upgrades}
    candidates=[]
    def add(priority,name,reason,resource):
        if name.lower() not in active:
            candidates.append({'priority':priority,'upgrade':name,'reason':reason,'resource':resource,'status':'Review affordability and in-game availability','known_level':v.buildings.get(name,v.heroes.get(name,None))})
    if 'Laboratory' not in v.buildings and v.laboratory==0:
        add(1,'Laboratory','Laboratory level is unknown or zero. Confirm that it is unlocked before planning research.','elixir')
    else:
        add(1,'Laboratory','Prioritize research throughput for the army you actually use. Check idle status and available research.','elixir')
    for name in ['Army Camp','Clan Castle','Barracks']:
        if name in v.buildings:
            add(2,name,'Confirmed offensive infrastructure: review the next available level for army flexibility.','elixir')
    for hero,level in v.heroes.items():
        add(3,hero,f'User-entered level {level}. Schedule around war readiness and verify the next upgrade is available.','dark_elixir / elixir; check game')
    for name in ['Air Defense','Inferno Tower','Eagle Artillery','X-Bow','Wizard Tower','Archer Tower','Cannon','Wall']:
        if name in v.buildings:
            add(4,name,'Confirmed building; consider after offense and hero priorities, according to your observed defense gaps.','gold / elixir; check game')
    if v.builders_free==0:
        candidates=[{**c,'status':'Queued — no free builders entered'} for c in candidates]
    return AgentResult(agent='Upgrade Advisor Agent',status='advisory',confidence=.45,evidence=[f'Entered TH {v.town_hall}; {v.builders_free} free builders.',f'Entered gold {v.gold}, elixir {v.elixir}, dark elixir {v.dark_elixir}.'],recommendations=['Use the roadmap as a priority queue; verify costs, maximum levels, prerequisites and builder/research requirements in game.','Avoid resource overflow by reviewing storage before long upgrades.'],warnings=['No current game cost/unlock table loaded. No exact cost, duration or affordability claimed.','Only user-entered heroes and buildings receive specific upgrade entries.'],data={'roadmap':sorted(candidates,key=lambda c:c['priority']),'village':v.model_dump()})

def war(ctx:Context):
    checks=[{'label':'Target screenshot and annotations confirmed','ready':ctx.target_confirmed and bool(ctx.buildings)}, {'label':'Army quantities and unlocks confirmed','ready':ctx.army_confirmed and bool(ctx.army)}, {'label':'Spells confirmed (including no spells)','ready':ctx.spells_confirmed}, {'label':'Selected heroes ready','ready':ctx.heroes_ready}, {'label':'Clan Castle capacity and reinforcements checked','ready':ctx.cc_confirmed}]
    score=round(100*sum(c['ready'] for c in checks)/len(checks))
    reinforcement = f'Request a compatible reinforcement within your entered {ctx.cc_capacity} housing capacity; confirm clan donation availability.' if ctx.cc_capacity else 'Confirm Clan Castle capacity or explicitly confirm no reinforcements.'
    return output('War Preparation Agent',ctx,['Train the exact confirmed army quantities; verify housing and training availability in game.','Use only confirmed spells; plan their timing against the marked defenses.',reinforcement],{'readiness_score':score,'checklist':checks,'army':[u.model_dump() for u in ctx.army],'spells':[u.model_dump() for u in ctx.spells],'training_priorities':[u.name for u in ctx.army]},['Readiness is checklist completion, not expected attack success.','Housing totals and unlock prerequisites are not inferred.'])
