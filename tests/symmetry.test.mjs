import fs from 'node:fs';
import assert from 'node:assert/strict';
import {molecularCharacters,multiply3,compositionPlot} from '../app/web/assets/symmetry-analysis.js';
import {sampleKPath,getKPath} from '../app/web/src/core/kpaths.js';
import {littleGroupAtK} from '../app/web/src/core/symmetry.js';
const molecules=JSON.parse(fs.readFileSync(new URL('../app/web/data/molecules.json',import.meta.url))).molecules;
const groups=JSON.parse(fs.readFileSync(new URL('../app/web/data/pointgroups.json',import.meta.url)));
let operations=0,products=0;
for(const molecule of molecules){
 const E={Q:[[1,0,0],[0,1,0],[0,0,1]],det:1,mapping:molecule.atoms.map((_,i)=>i)};
 const chars=molecularCharacters(molecule,E),dimensions=molecule.atoms.length===1?0:3*molecule.atoms.length-(chars.linear?5:6);
 assert.equal(chars.vibration,dimensions,molecule.id+' dimensions');
 assert.equal(chars.vibration,molecule.representationAudit.vibrationalDimensions,molecule.id+' audited vibrational count');
 for(const op of molecule.operations){
  const c=molecularCharacters(molecule,op);assert.ok(Number.isFinite(c.vibration));
  for(let i=0;i<molecule.atoms.length;i++){
   const p=op.Q.map(row=>row.reduce((sum,x,k)=>sum+x*molecule.atoms[i].p[k],0));
   assert.ok(Math.hypot(...p.map((x,k)=>x-molecule.atoms[op.mapping[i]].p[k]))<2e-3,molecule.id+' permutation matches Qr');
  }
  operations++;
 }
}
const parse=x=>x.includes('sqrt')?(x.startsWith('-')?-1:1)*Math.sqrt(3)/Number(x.split('/')[1]):x.includes('/')?Number(x.split('/')[0])/Number(x.split('/')[1]):Number(x);
for(const g of Object.values(groups))for(let a=0;a<g.order;a++)for(let b=0;b<g.order;b++){
 const A=g.elements[a].Q.map(r=>r.map(parse)),B=g.elements[b].Q.map(r=>r.map(parse)),expected=g.elements[g.product[a][b]].Q.map(r=>r.map(parse));
 assert.ok(multiply3(A,B).every((row,i)=>row.every((x,j)=>Math.abs(x-expected[i][j])<1e-7)));
 assert.equal(compositionPlot(A,B).gap<1e-7,g.product[a][b]===g.product[b][a]);products++;
}
const moleculeCase=(id,symbol,expected)=>{
 const m=molecules.find(m=>m.id===id),op=m.operations.find(op=>op.symbol===symbol),value=molecularCharacters(m,op);
 for(const [key,v]of Object.entries(expected))assert.ok(Math.abs(value[key]-v)<1e-8,id+' '+symbol+' '+key);
 return{id,symbol,...Object.fromEntries(Object.keys(expected).map(key=>[key,value[key]]))};
};
const cases=[moleculeCase('h2o','σ(xz)',{displacement:3,rotation:-1,vibration:3}),moleculeCase('co2','E',{rotation:2,vibration:4}),moleculeCase('co2','i',{rotation:2,vibration:-2}),moleculeCase('ch4','S₄',{rotation:1,vibration:-1})];
const cubic=[[1,0,0],[0,1,0],[0,0,1]],path=getKPath('cubic-P');
const littleGroups=[[0,0,48],[0,.4,8],[0,1,16],[3,1,48]].map(([segment,t,expected])=>{
 const sample=sampleKPath(path,segment,t),order=littleGroupAtK(cubic,sample.q).order;assert.equal(order,expected);return{segment,t,q:sample.q,order};
});
const report={pass:true,molecules:molecules.length,representativeOperations:operations,exactGroupProducts:products,cases,littleGroups};
console.log(JSON.stringify(report));
