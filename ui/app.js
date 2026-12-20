'use strict';
(() => {
  const seed=null /* DATA */;
  const $=id=>document.getElementById(id);
  const {money,pp,plan,brief,review,ranges}=Pilot;
  const clone=o=>JSON.parse(JSON.stringify(o));
  // File data is untrusted. Only text may enter templates, and all routes use numeric indices.
  const esc=v=>String(v).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
  const percent=a=>(a*100).toFixed(1).replace(/\.0$/,'')+'%';
  const source=r=>r.seg.design==='untested'?'No trial counts':r.seg.offer.join('/')+' invited · '+r.seg.control.join('/')+' control';
  const badge=r=>'<span class="badge '+(r.selected?'fund':r.cents===null?'hold':'')+'">'+r.reason+'</span>';
  const net=r=>r.cents===null?'Withheld':money(r.cents/100);
  let input,initial,selected=0,output;
  const settings={
    budget:['Budget (£)',3500,50,'All-in cost limit for this round.'],
    hours:['Field hours',50,1,'Staff time available this round.'],
    margin:['Contribution per win (£)',600,10,'After fulfilment, before outreach costs.'],
    bufferPP:['Lift buffer (pp)',15,1,'Subtract from every measured gap.'],
    cutoff:['Old score floor',100,1,'Only affects the comparison plan.'],
    minArm:['Min. accounts per arm',800,25,'Minimum historical group size.']
  };
  const labels={plan:'Which customers should we invite?',evidence:'What would change the decision?',review:'Did the invitation make a difference?'};
  const outline=Array.from({length:23},(_,i)=>{
    const w=i*7;
    return '<path d="M '+(208-w)+' 177 C '+(196-w*1.5)+' '+(126-w)+' '+(258+w)+' '+(120-w/2)+' '+(264+w)+' 170 S '+(252+w*1.3)+' '+(226+w)+' 220 '+(224+w)+' S '+(170-w)+' '+(184+w/3)+' '+(208-w)+' 177Z"/>';
  });
  document.querySelector('.contour').innerHTML='<svg viewBox="0 0 420 390" fill="none" stroke="#b5e29c" stroke-width="0.9">'+outline.join('')+'</svg>';
  function error(msg='') {
    $('alert').hidden=!msg;
    $('alert').textContent=msg;
    if(msg) $('alert').scrollIntoView({block:'nearest'});
  }
  function controls() {
    $('inputs').innerHTML=Object.entries(settings).map(([k,[label,cap,step,help]])=>{
      const v=input.limits[k], [low,high]=ranges[k], max=Math.min(high,Math.max(cap,Math.ceil(v*1.5/step)*step));
      return '<div class="control"><label>'+label+'<input type="number" min="'+low+'" max="'+high+'" value="'+v+'" id="'+k+'"></label>'+
        '<input type="range" aria-label="'+label+' slider" id="'+k+'-range" min="'+low+'" max="'+max+'" step="1" value="'+v+'"><p>'+help+'</p></div>';
    }).join('');
    for(const k in settings) {
      const n=$(k),s=$(k+'-range');
      const assign=v=>{
        if (v>+s.max) s.max=v;
        input.limits[k]=v; s.value=v; calculate();
      };
      n.oninput=()=>{ if (n.validity.valid && n.value!=='') assign(+n.value); };
      n.onchange=()=>{n.value=input.limits[k];};
      n.onblur=n.onchange;
      s.oninput=()=>{n.value=s.value;assign(+s.value);};
    }
  }
  function calculate() {
    output=plan(input);
    const {rows,current,previous,gain}=output,l=input.limits;
    const max=Math.max(1,current.cents);
    const misses=current.ids.filter(i=>rows[i].missed);
    const names=current.ids.map(i=>esc(rows[i].seg.name));
    const message=names.length?names.join(' + '):'Keep the budget unspent. No eligible batch fits both limits.';
    function bar(caption,r,old='') {
      return '<span>'+caption+'</span><div class="track '+old+'"><i style="width:'+(100*r.cents/max)+'%"></i></div><b>'+money(r.cents/100)+'</b>';
    }
    $('summary').innerHTML='<div class="tag">Projected net contribution</div><h2>'+money(current.cents/100)+
      '<small>'+(gain>0?'+'+money(gain)+' vs old rule':'Same net as old rule')+'</small></h2><p>'+message+
      '</p><div class="compare">'+bar('Score ≥ '+l.cutoff,previous,'old')+bar('All eligible',current)+'</div>'+
      '<div class="totals"><span><strong>'+money(current.cost)+'</strong> of '+money(l.budget)+'</span><span><strong>'+current.hours+' h</strong> of '+l.hours+' h</span>'+
      '<span><strong>'+misses.length+'</strong> below old cutoff</span></div>';
    $('batch-count').textContent=current.ids.length+' of '+rows.length+' funded';
    $('rows').innerHTML=rows.map(r=>
      '<button class="columns row" data-id="'+r.id+'"><span><b>'+esc(r.seg.name)+'</b><small>Score '+r.seg.score+' · '+money(r.seg.cost)+' · '+r.seg.hours+' h</small></span>'+
      '<span>'+(r.lift===null?'Unknown':pp(r.lift))+' <small>/ '+pp(r.threshold)+' required</small></span><span class="'+(r.selected?'green':'')+'"><b>'+net(r)+'</b></span>'+
      '<span class="decision">'+badge(r)+' <i aria-hidden="true">›</i></span></button>').join('');
    for(const btn of $('rows').children) btn.onclick=()=>{ selected=+btn.dataset.id; renderNotes();location.hash='evidence';};
    renderNotes(); renderResult();
  }
  function renderNotes() {
    const r=output.rows[selected],s=r.seg,l=input.limits;
    $('segments').innerHTML=output.rows.map(t=>'<button class="seg" aria-pressed="'+(selected===t.id)+'"><b>'+esc(t.seg.name)+'</b><small>'+t.reason+' · '+net(t)+'</small></button>').join('');
    Array.from($('segments').children).forEach((btn,i)=>btn.onclick=()=>{
      selected=i; renderNotes(); $('segments').children[i].focus({preventScroll:true});$('segments').children[i].scrollIntoView({block:'nearest',inline:'nearest'});
    });
    const tile=(label,v)=>'<article><small>'+label+'</small><b>'+v+'</b></article>';
    const reasons={
      'Untested':'Start with a walkthrough. Ask an operator and a team that solved the problem to reconstruct the last incident. If the proposed product could not have changed the outcome, stop here.',
      'Confounded':'The groups faced different conditions. Isolate the promotion and rerun before allocating money.',
      'Observational':'Selection bias may explain the gap. Test invitations through random assignment first.',
      'Small sample':'At least one arm has fewer than '+l.minArm+' accounts. Gather comparable observations first.',
      'Below hurdle':'Estimated net does not clear zero after the buffer. Revisit cost or test a stronger offer.',
      'Over budget':'Batch cost exceeds the cash available. Re-scope and re-estimate before proceeding.',
      'Over hours':'The team cannot deliver this batch in the available time.',
      'Reserve':'Another combination gives at least as much net value within the constraints.',
      'Fund':r.missed?'The old rule excluded this group. Its economics justify a fresh test.':'This group fits the highest-value portfolio.'
    };
    const cost='For '+s.batch+' invitations, budget '+money(s.cost)+' and '+s.hours+' field hours. ';
    const calc=r.lift===null?'The hurdle comes from cost and margin. No lift or return has been assumed.':
      r.cents===null?'The observed gap is descriptive. No net value is assigned.':
      'Projected net = '+s.batch+' × ('+percent(r.lift)+' − '+l.bufferPP+' pp) × '+money(l.margin)+' − '+money(s.cost)+' = '+net(r)+'.';
    const tiles=r.lift===null?
      tile('Future invites',s.batch)+tile('Proposed cost',money(s.cost))+tile('Observed lift','Unknown'):
      tile('With invitation',percent(s.offer[0]/s.offer[1]))+tile('Control',percent(s.control[0]/s.control[1]))+tile('Observed lift',pp(r.lift));
    $('record').innerHTML='<div class="pairhead"><h2>'+esc(s.name)+'</h2>'+badge(r)+'</div><p class="dim">Score '+s.score+' · '+s.design+' · '+source(r)+'</p>'+
      '<div class="stats">'+tiles+tile('Required',pp(r.threshold))+'</div>'+
      '<p>'+reasons[r.reason]+'</p><p class="dim">'+cost+calc+' Rates shown are rounded.</p>'+
      '<h3>Field observation</h3><p>'+esc(s.signal)+'</p><p class="dim">'+esc(s.source)+'</p>'+
      '<h3>Challenge the assumption</h3><p>'+esc(s.challenge)+'</p>'+
      '<h3>'+(r.selected?'Next test':'Draft only · no allocation')+'</h3><p>'+esc(s.owner)+' · '+esc(s.channel)+'</p>'+
      '<div class="copy">'+esc(s.copy)+'</div><p>'+(r.selected?'':'If cleared for a new trial, plan as follows. ')+'Randomly split '+(s.batch*2)+' new, eligible accounts. Invite '+s.batch+
      ' and leave '+s.batch+' in a no-invitation control group. Keep price and other campaigns identical. Count every assigned account.</p>'+
      '<p class="dim">Outcome · '+esc(input.outcome)+'.'+(s.batch<l.minArm?' One batch falls below the sample floor. Pre-plan additional rounds.':'')+
      ' Confirm permissions and check claims before any outreach.</p><br><button class="solid" id="measure">Review a new test →</button>';
    $('measure').onclick=()=>{
      if (+$('which').value!==selected){ $('which').value=selected; clearReview(); }
      location.hash='review';
    };
  }
  const ids=['nt','yt','nc','yc','spent'];
  let illustrative=false;
  function clearReview(){
    ids.forEach(id=>$(id).value='');$('clean').checked=false;illustrative=false;renderResult();
  }
  function renderResult(){
    const l=input.limits,seg=input.segments[+$('which').value];
    const tag=illustrative||input.synthetic?'Fictional readout':'Pilot readout';
    const explain='Using '+money(l.margin)+' per win, a '+l.bufferPP+' pp buffer and a minimum of '+l.minArm+' accounts per arm.';
    const label='<small>'+tag+' · '+esc(seg.name)+'</small>';
    if(ids.some(id=>$(id).value==='')) {
      $('verdict').innerHTML=label+'<h2>Waiting for results</h2><p>Enter counts for both groups and total cost, or load a fictional example.</p><p>'+explain+'</p>';return;
    }
    try {
      const [nt,yt,nc,yc,cost]=ids.map(k=>$(k).valueAsNumber);
      const r=review({offer:[yt,nt],control:[yc,nc],clean:$('clean').checked,cost},l);
      const note=r.cents===null?'Net withheld. '+r.issues.join(' · ')+'. Check comparability, the observation window and sample size.':
        'Net after the buffer and actual cost: '+net(r)+'.';
      $('verdict').innerHTML=label+'<h2>'+r.verdict+'</h2><p>Observed gap '+pp(r.lift)+' · Required lift '+pp(r.threshold)+'</p><p>'+note+'</p><p>'+explain+'</p>';
    } catch(e) { $('verdict').textContent=e.message; }
  }
  $('which').onchange=clearReview;
  for(const k of [...ids,'clean']) $(k).oninput=renderResult;
  $('clear').onclick=clearReview;
  $('example').onclick=()=>{
    const s=input.segments[+$('which').value];
    [100,14,100,9,s.cost].forEach((v,i)=>$(ids[i]).value=v);
    $('clean').checked=true;illustrative=true;renderResult();
  };
  function route() {
    const current=Object.keys(labels).find(k=>location.hash==='#'+k)||'plan';
    for(const [k,t] of Object.entries(labels)) {
      $(k).hidden=current!==k;
      const link=document.querySelector('nav a[href="#'+k+'"]');
      if(current===k){ $('title').textContent=t;link.setAttribute('aria-current','page'); }
      else link.removeAttribute('aria-current');
    }
    if(current==='evidence') $('segments').children[selected].scrollIntoView({block:'nearest',inline:'nearest'});
    window.scrollTo(0,0);
  }
  function restart(data) {
    Pilot.validate(data);
    initial=clone(data);input=clone(data);selected=0;
    $('kind').textContent=data.synthetic?'Fictional data':'Imported data';
    $('outcome').textContent='Outcome · '+data.outcome;
    $('product').textContent=data.product;
    $('which').innerHTML=input.segments.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('');
    error();clearReview();controls();calculate();route();
  }
  function download(name,txt,type) {
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([txt],{type}));
    link.download=name; link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
  }
  $('load').onclick=()=>$('upload').click();
  $('upload').onchange=async e=>{
    const f=e.target.files[0]; if(!f)return;
    try{
      if (f.size>200000)throw Error('Use a JSON file under 200 KB.');
      const next=JSON.parse(await f.text());
      restart(next); location.hash='plan';
    }catch(ex){error('Import rejected. '+ex.message);}
    finally{e.target.value='';}
  };
  $('brief').onclick=()=>download('pilot-brief.md',brief(input),'text/markdown');
  $('save').onclick=()=>download('pilot-inputs.json',JSON.stringify(input,null,2),'application/json');
  $('restore').onclick=()=>{restart(seed);location.hash='plan';};
  $('reset').onclick=()=>{input.limits=clone(initial.limits);controls();calculate();};
  $('tight').onclick=()=>{input.limits.hours=Math.floor(input.limits.hours/2);controls();calculate();};
  $('stress').onclick=()=>{input.limits.bufferPP=Math.min(100,input.limits.bufferPP+3);controls();calculate();};
  window.onhashchange=route;
  restart(seed);
})();
