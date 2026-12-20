#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const model=require('./model');
try {
  const args=process.argv.slice(2);
  const path=args.length && !args[0].startsWith('--')?args.shift():'examples/inspection.json';
  const [style='--brief',run,...rest]=args;
  const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
  const input=model.validate(read(path));
  if (rest.length || (style==='--review' ? !run : !!run)) throw Error('Invalid arguments.');
  if (style==='--brief') process.stdout.write(model.brief(input));
  else if (style==='--json') console.log(JSON.stringify(model.plan(input),null,2));
  else if (style==='--review') console.log(JSON.stringify(model.review(read(run),input.limits),null,2));
  else throw Error('Use --brief, --json or --review results.json');
} catch (e) {
  console.error('Cannot evaluate: '+e.message);
  process.exitCode=1;
}
