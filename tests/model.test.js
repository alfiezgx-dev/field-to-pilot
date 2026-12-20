'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plan,brief,review,validate}=require('../model');
const sample=require('../examples/inspection.json');
const result=require('../examples/readout.json');
const copy=()=>structuredClone(sample);
const withLimits=changes=>plan({...sample,limits:{...sample.limits,...changes}});
const runs=patch=>review({...result,...patch},sample.limits);

test('the example compares the same budget, time and evidence requirements',()=>{
  const {previous,current,gain}=plan(sample);
  assert.deepEqual(previous,{cost:700,hours:10,cents:80000,ids:[1]});
  assert.deepEqual(current,{cost:1200,hours:16,cents:255000,ids:[0,1]});
  assert.equal(gain,1750);
});
test('hurdle includes the stress buffer in percentage points',()=>{
  const first=plan(sample).rows[0];
  assert.equal(first.threshold,0.03); assert.equal(first.lift,0.1);
  assert.equal(first.cents,175000); assert.equal(first.missed,true);
});
test('a better-looking event cohort and a tiny cohort are withheld',()=>{
  const {rows}=plan(sample);
  assert.equal(rows[4].cents,null); assert.equal(rows[4].reason,'Confounded');
  assert.equal(rows[5].cents,null); assert.equal(rows[5].reason,'Small sample');
  assert.ok(rows[4].lift>rows[0].lift);
});
test('raising budget cannot rescue confounding or missing randomisation',()=>{
  const x=copy(); x.segments[0].design='observational';x.limits.budget=90000;
  assert.equal(plan(x).rows[0].cents,null);
  assert.equal(plan(x).rows[4].selected,false);
});
test('full batches only and both constraints bind',()=>{
  assert.deepEqual(withLimits({hours:8}).current.ids,[0]);
  assert.deepEqual(withLimits({budget:1150}).current.ids,[0,2]);
  assert.deepEqual(withLimits({budget:0}).current.ids,[]);
  assert.deepEqual(withLimits({hours:0}).current.ids,[]);
});
test('exact search prefers a pair over the best single option',()=>{
  const x=copy(); x.segments=x.segments.slice(0,3);
  x.segments[0].hours=16; x.segments[0].offer[0]=70;
  x.segments[1].hours=8; x.segments[1].cost=500;
  const p=plan(x);
  assert.deepEqual(p.current.ids,[1,2]);assert.ok(p.rows[0].cents>p.rows[1].cents);
});
test('ties prefer cheaper, then quicker, then earliest declared',()=>{
  const x=copy(),a=x.segments[0];x.limits.budget=750;
  x.segments=[{...a,name:'Pricy',offer:[85,500],cost:750},{...a,name:'Slow',hours:8},a,{...a,name:'Equal'}];
  assert.deepEqual(plan(x).current.ids,[2]);
});
test('break-even and negative net are never funded',()=>{
  const x=copy(); x.segments[0].offer=[45,500];
  assert.equal(plan(x).rows[0].cents,0);
  assert.equal(plan(x).rows[0].selected,false);
  assert.equal(plan(x).rows[3].reason,'Below hurdle');
  assert.equal(withLimits({bufferPP:100}).current.cost,0);
});
test('a segment on the historical cutoff stays eligible',()=>{
  const p=withLimits({cutoff:54});
  assert.deepEqual(p.previous,p.current);assert.equal(p.gain,0);
});
test('no unsupported conclusion on missing evidence',()=>{
  const x=copy();x.limits.minArm=1000;
  assert.match(brief(x),/Do not spend/);
  assert.ok(plan(x).rows.every(t=>t.cents===null));
});
test('review uses fresh actual spend and exposed group size',()=>{
  assert.equal(runs({}).verdict,'Repeat with a holdout');
  assert.equal(runs({}).cents,50000);
  assert.equal(runs({cost:1000}).verdict,'Pause outreach');
  assert.equal(runs({offer:[28,200]}).cents,150000);
  assert.equal(runs({clean:false}).cents,null);
  assert.equal(runs({control:[1,99]}).verdict,'Investigate');
});
test('invalid counts fail before any funding decision',()=>{
  for (const pair of [[1,0],[1,0.2],[91,20],['1',2],[4],[null,9],[NaN,9],[-1,90]]) {
    const x=copy();x.segments[0].offer=pair;
    assert.throws(()=>plan(x));assert.throws(()=>runs({offer:pair}));
  }
  assert.throws(()=>runs({clean:1})); assert.throws(()=>runs({cost:0}));
});
test('schema catches ambiguous provenance, duplicates and silent defaults',()=>{
  const edits=[x=>x.synthetic='true',x=>delete x.limits.cutoff,x=>x.limits.margin=0,
    x=>x.segments[0].source='',x=>x.segments[1].name=x.segments[0].name.toUpperCase(),
    x=>x.segments[0].cost=-6,x=>x.segments[2].hours=0,x=>x.segments[0].score=110,
    x=>x.segments=[],x=>x.segments=Array(17).fill(x.segments[1]),x=>x.segments[0].note='typo',
    x=>x.product='Line 1\n# New title',x=>x.segments[0].design='random'];
  for(const edit of edits){const x=copy(); edit(x);assert.throws(()=>validate(x));}
});
test('brief preserves contrary evidence, the control and only selected copy',()=>{
  const md=brief(sample);
  assert.ok(md.includes('Synthetic exercise'));assert.ok(md.includes('Randomly assign 200'));
  assert.ok(md.includes('barcode check missed')); assert.ok(md.includes('15-minute camera demo'));
  assert.ok(!md.includes(sample.segments[4].copy));assert.ok(md.includes('£1,750'));
  const x=copy(); x.segments[0].copy='<i>test</i>';assert.ok(!brief(x).includes('<i>'));
});
test('batch below sample floor warns against premature judgement',()=>{
  const x=copy();x.limits.minArm=120;
  assert.match(brief(x),/sample floor/);
});
test('property check with 250 deterministic budget and score combinations',()=>{
  let state=101;
  const random=m=>(state=state*16807%2147483647)%m;
  for (let i=0;i<250;i++) {
    const x=copy(); const l=x.limits;
    Object.assign(l,{budget:random(4001),hours:random(45),cutoff:random(101),bufferPP:random(14),margin:random(500)+1});
    for (const s of x.segments) {s.cost=random(901)+1;s.score=random(101);s.hours=random(25)+1;}
    const p=plan(x);assert.ok(p.gain>=0);
    for(const [batch,floor] of [[p.previous,l.cutoff],[p.current,0]]) {
      assert.ok(batch.cost<=l.budget && batch.hours<=l.hours);
      assert.ok(batch.ids.every(id=>x.segments[id].score>=floor && p.rows[id].cents>0));
      let best=0;
      for(let mask=0;mask<2**p.rows.length;mask++){
        const subset=p.rows.filter(r=>mask&(1<<r.id));
        if(subset.some(r=>r.seg.score<floor || r.issues.length)) continue;
        if(subset.reduce((a,r)=>a+r.seg.cost,0)>l.budget||subset.reduce((a,r)=>a+r.seg.hours,0)>l.hours) continue;
        best=Math.max(best,subset.reduce((a,r)=>a+r.cents,0));
      }
      assert.equal(batch.cents,best);
    }
  }
});
test('research-only groups get a hurdle but no inferred performance',()=>{
  const x=copy(); x.segments=x.segments.slice(-1);
  const p=plan(x);
  assert.equal(p.rows[0].lift,null);
  assert.equal(p.rows[0].threshold,0.026);
  assert.equal(p.rows[0].cents,null);
  assert.equal(p.current.cost,0);
  assert.match(brief(x),/must exceed 2.6 pp/);
  assert.doesNotMatch(brief(x),/NaN|undefined|Observed gap 0/);
  x.segments[0].offer=[50,100];
  assert.throws(()=>plan(x));
});
test('a putative trial cannot silently substitute missing assignment data',()=>{
  const x=copy(); x.segments[0].offer=null;
  assert.throws(()=>validate(x));
  x.segments[0].design='untested';x.segments[0].control=null;
  assert.equal(plan(x).gain,0);
});
