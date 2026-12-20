// No dependencies. All rates are proportions internally and percentage points in the UI.
'use strict';
const Pilot = (() => {
  const money = n => new Intl.NumberFormat('en-GB', {
    style: 'currency', currency: 'GBP', minimumFractionDigits: 0, maximumFractionDigits: 2
  }).format(n);
  const pp = n => Number((100 * n).toFixed(2)) + ' pp';
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const requireThat = (ok,msg) => { if (!ok) throw new Error(msg); };
  function fields(obj, keys, label) {
    requireThat(obj && typeof obj === 'object' && !Array.isArray(obj), label+' must be an object.');
    for (const k of keys) requireThat(own(obj,k),label+' is missing '+k+'.');
    for (const k of Object.keys(obj)) requireThat(keys.includes(k),label+' has an unexpected field: '+k);
  }
  function num(n,low,high,k) {
    requireThat(Number.isSafeInteger(n) && n>=low && n<=high, k+' must be an integer from '+low+' to '+high+'.');
  }
  function words(s,label,max=600) {
    requireThat(typeof s==='string' && s.trim()===s && s.length>0 && s.length<=max &&
      !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s),
      label+' needs a single line of 1–'+max+' characters without surrounding spaces.');
  }
  function observations(pair,label) {
    requireThat(Array.isArray(pair) && pair.length===2,label+' needs [successes, assigned].');
    num(pair[1],1,1000000,label+' assigned');
    num(pair[0],0,pair[1],label+' successes');
  }
  const ranges={budget:[0,10000000],hours:[0,100000],margin:[1,100000],bufferPP:[0,100],cutoff:[0,100],minArm:[1,1000000]};
  const notes=['source','signal','challenge','channel','copy','owner'];
  function validate(data) {
    fields(data,['product','synthetic','outcome','limits','segments'],'Plan');
    words(data.product,'Product',160); words(data.outcome,'Outcome',140);
    requireThat(typeof data.synthetic==='boolean','Set synthetic to true or false.');
    fields(data.limits,Object.keys(ranges),'Limits');
    for (const [k,range] of Object.entries(ranges)) num(data.limits[k],...range,k);
    requireThat(Array.isArray(data.segments) && data.segments.length>=1 && data.segments.length<=16,
      'Provide 1–16 non-overlapping segments.');
    const names=new Set();
    data.segments.forEach((s,i)=>{
      const row='Row '+(i+1);
      fields(s,['name','score','batch','cost','hours','offer','control','design',...notes],row);
      words(s.name,row+' name',64);
      const key=s.name.normalize('NFKC').replace(/\s+/g,' ').toLowerCase();
      requireThat(!names.has(key),'Duplicate segment: '+s.name);
      names.add(key);
      for (const k of notes) words(s[k],s.name+' '+k);
      num(s.score,0,100,s.name+' score'); num(s.batch,1,100000,s.name+' batch');
      num(s.cost,1,10000000,s.name+' cost'); num(s.hours,1,100000,s.name+' hours');
      if (s.design==='untested') {
        requireThat(s.offer===null && s.control===null,s.name+' needs two null counts for an untested idea.');
      } else {
        observations(s.offer,s.name+' offer'); observations(s.control,s.name+' control');
        requireThat(['randomised','observational','confounded'].includes(s.design),s.name+' has an unknown design.');
      }
    });
    return data;
  }

  // Round each batch once to pennies. No sensitivity adjustment is a confidence interval.
  function economics(seg,lim) {
    const capacity = seg.batch*lim.margin;
    const threshold = (100*seg.cost + lim.bufferPP*capacity)/(100*capacity);
    if (seg.design==='untested') return {
      threshold, lift:null, adjusted:null, cents:null, issues:['Untested']
    };
    const den = seg.offer[1]*seg.control[1];
    const diff = seg.offer[0]*seg.control[1] - seg.control[0]*seg.offer[1];
    const lift = diff/den;
    const lift100 = 100*diff-lim.bufferPP*den;
    const adjusted = lift100/(100*den);
    const issues=[];
    if (seg.design==='confounded') issues.push('Confounded');
    if (seg.design==='observational') issues.push('Observational');
    if (Math.min(seg.offer[1],seg.control[1])<lim.minArm) issues.push('Small sample');
    // Keep differences between integer ratios exact at the break-even point.
    const divisor=BigInt(den);
    const raw=BigInt(capacity)*BigInt(lift100)-100n*BigInt(seg.cost)*divisor;
    const rounded=raw<0n ? -((-raw+divisor/2n)/divisor) : (raw+divisor/2n)/divisor;
    const cents=issues.length ? null : Number(rounded);
    if (cents!==null && cents<=0) issues.push('Below hurdle');
    return {lift,adjusted,threshold,cents,issues};
  }

  // Exact 0/1 allocation. Include the empty plan. Maximise surplus, then minimise cash, then hours.
  function choose(rows,lim,cutoff) {
    const list=rows.filter(r=>!r.issues.length && r.seg.score>=cutoff);
    let best={cost:0,hours:0,cents:0,ids:[]};
    const chosen=[];
    function visit(i,cost,hours,cents) {
      if (i===list.length) {
        if (cents>best.cents || (cents===best.cents &&
           (cost<best.cost || (cost===best.cost && hours<best.hours)))) {
          best={cost,hours,cents,ids:[...chosen]};
        }
        return;
      }
      const r=list[i],s=r.seg;
      if (cost+s.cost<=lim.budget && hours+s.hours<=lim.hours) {
        chosen.push(r.id);
        visit(i+1,cost+s.cost,hours+s.hours,cents+r.cents);
        chosen.pop();
      }
      visit(i+1,cost,hours,cents);
    }
    visit(0,0,0,0);
    return best;
  }
  function plan(input) {
    const {segments,limits}=validate(input);
    const rows=segments.map((seg,id)=>({id,seg,...economics(seg,limits)}));
    const previous=choose(rows,limits,limits.cutoff), current=choose(rows,limits,0);
    for (const r of rows) {
      r.selected=current.ids.includes(r.id);
      r.missed=r.seg.score<limits.cutoff;
      r.reason=r.issues[0] || (r.selected?'Fund':r.seg.cost>limits.budget?'Over budget':
        r.seg.hours>limits.hours?'Over hours':'Reserve');
    }
    return {previous,current,rows,gain:(current.cents-previous.cents)/100};
  }

  // Input counts describe a later pilot. Costs reflect that run, not the planned one.
  function review(run,lim) {
    fields(run,['offer','control','cost','clean'],'Review');
    observations(run.offer,'Review offer'); observations(run.control,'Review control');
    num(run.cost,1,10000000,'Actual cost');
    requireThat(typeof run.clean==='boolean','Confirm trial quality or leave it unchecked.');
    const check=economics({...run,batch:run.offer[1],design:run.clean?'randomised':'confounded'},lim);
    const verdict=check.cents===null?'Investigate':check.cents>0?'Repeat with a holdout':'Pause outreach';
    return {...check,verdict};
  }
  const esc=s=>String(s).replace(/[\\`*_{}[\]()<>#+|!~]/g,'\\$&');
  function brief(input) {
    const {current,previous,rows,gain}=plan(input);
    const l=input.limits;
    const out=['# Pilot brief', '', input.synthetic?'**Synthetic exercise. No live results.**':'**User-supplied aggregates. Check sources before acting.**',
      '',esc(input.product),'', 'Primary outcome — '+esc(input.outcome),
      '', '## Allocation','',
      'Available: '+money(l.budget)+' and '+l.hours+' field hours. Contribution per outcome: '+money(l.margin)+'.',
      'Assume lift is '+l.bufferPP+' pp lower than observed. Require at least '+l.minArm+' accounts per arm.',
      '', 'Old score floor '+l.cutoff+': '+money(previous.cents/100)+' modelled net ('+
      (previous.ids.map(i=>esc(rows[i].seg.name)).join(', ')||'no batches')+').',
      'All eligible segments: '+money(current.cents/100)+' modelled net, '+money(gain)+' more than the old rule.',
      'Planned spend: '+money(current.cost)+' and '+current.hours+' hours.',
      '', 'One indivisible batch per segment. Net = offers × (observed lift − buffer) × unit contribution − total batch cost.',
      'Projections depend on the inputs. The buffer tests sensitivity. It provides no statistical bound.',
      '', '## Review every segment',''];
    for (const r of rows) {
      const s=r.seg;
      if (s.design==='untested') {
        out.push('### '+esc(s.name)+' · Untested','',
          'Source — '+esc(s.source),'Observation — '+esc(s.signal),'Challenge — '+esc(s.challenge),'',
          'Interview the person doing the work and someone who already solved it. Ask each to walk through the last incident.',
          'If the problem recurs, design a controlled test. The lift must exceed '+pp(r.threshold)+
          ' at '+money(s.cost)+' for '+s.batch+' invitations. No measured conversion or projected return is available.',
          'Research owner — '+esc(s.owner)+'. No budget assigned.','');
        continue;
      }
      out.push('### '+esc(s.name)+' · '+r.reason,'',
        'Score '+s.score+(r.missed?' (below the old floor)':'')+'. Offer '+s.offer.join('/')+', control '+s.control.join('/')+
        '. Observed gap '+pp(r.lift)+'. Required lift '+pp(r.threshold)+'. Modelled net '+
        (r.cents===null?'withheld':money(r.cents/100))+'.',
        'Source — '+esc(s.source)+' ('+s.design+').',
        'Observation — '+esc(s.signal),'Challenge — '+esc(s.challenge),'');
      if (r.selected) {
        out.push('**Next test** · '+esc(s.owner)+' · '+esc(s.channel),'',
          'Randomly assign '+(s.batch*2)+' fresh, eligible accounts. Invite '+s.batch+' and retain '+s.batch+
          ' as a concurrent no-invite control. Keep pricing and other campaigns identical. Budget '+money(s.cost)+' and '+s.hours+' hours.',
          '', '> '+esc(s.copy),'',
          'Record '+esc(input.outcome)+' for every assigned account. Check a complete window and compare like for like. '+
          'Apply the agreed sample floor and revisit actual cost before repeating.','');
        if(s.batch<l.minArm) out.push('Pool pre-planned, comparable rounds before reviewing. This batch alone falls below the sample floor.','');
      }
    }
    if(!current.ids.length)out.push('Do not spend this round. Resolve evidence gaps or revisit costs first.','');
    out.push('No messages have been sent. Confirm the audience, permissions and claims before any outreach.');
    return out.join('\n')+'\n';
  }
  return {plan,review,brief,validate,money,pp,ranges};
})();
if (typeof module!=='undefined') module.exports=Pilot;
