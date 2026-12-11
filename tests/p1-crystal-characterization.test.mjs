// P1 regression and invariant tests for the crystal / characterization fixes.
// Synthetic data only; no files are written outside os.tmpdir().
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,stat,rm,rename} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

import {LatticeError,det3,inverse3} from '../app/web/src/core/lattice-math.js';
import {latticePointGroup} from '../app/web/src/core/symmetry.js';
import {structurePointGroup,inv3} from '../app/web/src/core/model.js';
import {nearestShell,coordinationShell,wignerSeitzData,cellVolume,toV3} from '../app/web/src/core/geometry.js';
import {commitDependencyStage,withInstallLock} from '../app/scripts/setup.mjs';
import {radial,radialDistribution,sampleOrbital} from '../app/web/assets/orbital-core.mjs';
import {finiteCluster,debyeIntensity,radialPairDensity,pairDensity,computeCharacterization} from '../app/web/assets/materials-characterization-core.mjs';
import {carrierTransport,voltageForCurrent,solveCurrent,impedanceAt} from '../app/web/assets/materials-transport-core.mjs';
import {referenceMatches,deriveComparisonReference,referenceLegend} from '../app/web/assets/comparison-reference.js';
import {classifyCellMetric,validCellMetric} from '../app/web/assets/crystal-metric.mjs';

const require=createRequire(import.meta.url);
const regularSolution=require('../app/web/assets/regular-solution-core.js');
const molecular=require('../app/web/assets/molecular-geometry.js');

// Resolve ConvexGeometry through the core module so the test can build the
// convex hull without adding a dependency at the repository root.
const coreRequire=createRequire(new URL('../app/web/src/core/geometry.js',import.meta.url));
const {ConvexGeometry}=await import(pathToFileURL(coreRequire.resolve('three/addons/geometries/ConvexGeometry.js')).href);
function polyhedronVolume(vertices){
  const geometry=new ConvexGeometry(vertices);
  const positions=geometry.getAttribute('position');
  let sum=0;
  for(let i=0;i<positions.count;i+=3){
    const ax=positions.getX(i),ay=positions.getY(i),az=positions.getZ(i);
    const bx=positions.getX(i+1),by=positions.getY(i+1),bz=positions.getZ(i+1);
    const cx=positions.getX(i+2),cy=positions.getY(i+2),cz=positions.getZ(i+2);
    sum+=ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx);
  }
  return Math.abs(sum)/6;
}
const changeBasis=(vectors,U)=>[0,1,2].map(j=>vectors[0].map((_,i)=>vectors.reduce((s,v,k)=>s+U[k][j]*v[i],0)));
const operationKey=operation=>JSON.stringify(operation.M)+'|'+operation.det;
const sortedOperationKeys=group=>group.operations.map(operationKey).sort();

test('ML-01 lattice point group is invariant under unimodular basis changes',()=>{
  const bases={
    cubic:[[1,0,0],[0,1,0],[0,0,1]],
    fcc:[[0,.5,.5],[.5,0,.5],[.5,.5,0]],
    hex:[[1,0,0],[-.5,Math.sqrt(3)/2,0],[0,0,1.6]],
    triclinic:[[1,0,0],[.23,.97,0],[.11,.05,1.3]]
  };
  const changes=[
    [[1,2,0],[0,1,0],[0,0,1]],
    [[0,1,0],[1,0,0],[0,0,-1]],
    [[1,1,1],[0,1,1],[0,0,1]]
  ];
  for(const [name,vectors] of Object.entries(bases)){
    const reference=latticePointGroup(vectors);
    for(const U of changes){
      assert.equal(det3(U),Math.round(det3(U)),''+name+': change of basis must be unimodular');
      const transformed=latticePointGroup(changeBasis(vectors,U));
      assert.equal(transformed.order,reference.order,name+': point-group order under a unimodular basis change');
      assert.equal(transformed.proper,reference.proper,name+': proper operations under a unimodular basis change');
      assert.equal(transformed.improper,reference.improper,name+': improper operations under a unimodular basis change');
    }
  }
  assert.equal(latticePointGroup(bases.cubic).order,48);
  assert.equal(latticePointGroup(bases.hex).order,24);
  assert.equal(latticePointGroup(bases.triclinic).order,2);
});

test('ML-02 point-group cache keys carry tolerance and are scale invariant',()=>{
  const hex=[[1,0,0],[-.5,Math.sqrt(3)/2,0],[0,0,1.6]];
  const reference=latticePointGroup(hex);
  for(const scale of [1e-6,1e6]){
    const scaled=latticePointGroup(hex.map(v=>v.map(x=>x*scale)));
    assert.equal(scaled.order,24,'uniform scaling must not change the point group');
    assert.deepEqual(sortedOperationKeys(scaled),sortedOperationKeys(reference),'scaled lattice yields the same integer operations');
  }
  // Near-hexagonal metric: a tight tolerance sees orthorhombic, a loose one
  // restores the hexagonal group. Sharing one cache entry would make the
  // second call wrongly return the first answer.
  const angle=119.99*Math.PI/180;
  const perturbed=[[1,0,0],[Math.cos(angle),Math.sin(angle),0],[0,0,1.7]];
  const tight=latticePointGroup(perturbed,1e-9);
  const loose=latticePointGroup(perturbed,1e-3);
  const tightAgain=latticePointGroup(perturbed,1e-9);
  assert.equal(tight.order,8);
  assert.equal(loose.order,24);
  assert.equal(tightAgain.order,8);
  assert.notEqual(tight.order,loose.order);
});

test('ML-03 singular bases are rejected relative to numerical scale',()=>{
  const code=expected=>error=>error instanceof LatticeError&&error.code===expected;
  assert.throws(()=>inverse3([[1,1,0],[1,1,0],[0,0,1]]),code('singular'));
  assert.throws(()=>inverse3([[0,0,0],[0,1,0],[0,0,1]]),code('singular'));
  assert.throws(()=>inverse3([[NaN,0,0],[0,1,0],[0,0,1]]),code('non-finite'));
  // det = 1 but ||A|| = 1e9: the determinant is negligible relative to the
  // basis scale, so the relative criterion (not a fixed absolute cutoff)
  // rejects it as numerically singular.
  assert.throws(()=>inverse3([[1,1e9,0],[0,1,0],[0,0,1]]),code('singular'));
  assert.throws(()=>latticePointGroup([[0,0,0],[0,1,0],[0,0,1]]),LatticeError);
  // The singularity threshold is relative to ||A||^3, so a uniformly scaled
  // but perfectly regular cell must remain invertible.
  const good=[[2,0,0],[0,3,0],[0,0,4]];
  const inverse=inverse3(good);
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(inverse[i][j]-(i===j?1/good[i][i]:0))<1e-15);
  const tiny=good.map(row=>row.map(x=>x*1e-6));
  assert.ok(Math.abs(inverse3(tiny)[0][0]-.5e6)<1e-6*1e6);
  // The UI-facing helper keeps its old contract: null instead of throwing.
  assert.equal(inv3([[1,1,0],[1,1,0],[0,0,1]]),null);
  assert.ok(Math.abs(inv3(good)[2][2]-.25)<1e-15);
});

test('ML-04 structure point-group cache includes lattice content and tolerance',()=>{
  const cubic={id:'sc',primitive:[[1,0,0],[0,1,0],[0,0,1]]};
  const tetragonal={id:'sc',primitive:[[1,0,0],[0,1,0],[0,0,1.4]]};
  // Same structure id and same lattice id, different cells.
  const tetragonalGroup=structurePointGroup(tetragonal,'sc');
  const cubicGroup=structurePointGroup(cubic,'sc');
  assert.equal(tetragonalGroup.order,16);
  assert.equal(cubicGroup.order,48);
  const defaultTolerance=structurePointGroup(cubic,'sc',2e-6);
  const strictTolerance=structurePointGroup(cubic,'sc',1e-9);
  assert.notEqual(defaultTolerance,strictTolerance,'the witness tolerance must be part of the cache key');
  assert.equal(defaultTolerance.order,48);
  assert.equal(strictTolerance.order,48);
});

test('ML-05 dependency installation commits atomically and locks exclusively',async()=>{
  const directory=await mkdtemp(path.join(os.tmpdir(),'mlab-stage-'));
  const target=path.join(directory,'deps');
  const stage=path.join(directory,'stage');
  try{
    await mkdir(path.join(target,'three'),{recursive:true});
    await writeFile(path.join(target,'three','x.js'),'old');
    await mkdir(path.join(stage,'three'),{recursive:true});
    await writeFile(path.join(stage,'three','x.js'),'new');
    const committed=await commitDependencyStage(stage,{target,requiredFiles:['three/x.js']});
    assert.equal(committed.committed,true);
    assert.equal(await readFile(path.join(target,'three','x.js'),'utf8'),'new');
    await assert.rejects(stat(stage),{code:'ENOENT'});

    // A failing final rename must restore the previous tree instead of
    // deleting it first.
    await mkdir(path.join(stage,'three'),{recursive:true});
    await writeFile(path.join(stage,'three','x.js'),'newer');
    const failingOps={
      stat,rm,
      rename:async(from,to)=>{
        if(path.resolve(from)===path.resolve(stage)){
          const error=new Error('simulated rename failure');
          error.code='EIO';
          throw error;
        }
        return rename(from,to);
      }
    };
    await assert.rejects(commitDependencyStage(stage,{target,requiredFiles:['three/x.js'],ops:failingOps}),/simulated rename failure/);
    assert.equal(await readFile(path.join(target,'three','x.js'),'utf8'),'new','old tree must be restored on failure');
    assert.equal(await readFile(path.join(stage,'three','x.js'),'utf8'),'newer','staging tree is left untouched');

    // A stage without the required files never touches the live tree.
    const emptyStage=path.join(directory,'empty');
    await mkdir(emptyStage);
    await assert.rejects(commitDependencyStage(emptyStage,{target,requiredFiles:['three/x.js']}),/Missing dependency/);
    assert.equal(await readFile(path.join(target,'three','x.js'),'utf8'),'new');
  }finally{
    await rm(directory,{recursive:true,force:true});
  }

  const lockDirectory=await mkdtemp(path.join(os.tmpdir(),'mlab-lock-'));
  const lock=path.join(lockDirectory,'deps.lock');
  try{
    await writeFile(lock,'held');
    await assert.rejects(withInstallLock(async()=>1,lock),/already running/);
    await rm(lock);
    let runs=0;
    const value=await withInstallLock(async()=>{runs++;return 42;},lock);
    assert.equal(value,42);
    assert.equal(runs,1);
    await assert.rejects(stat(lock),{code:'ENOENT'});
    await assert.rejects(withInstallLock(async()=>{throw new Error('inside');},lock),/inside/);
    await assert.rejects(stat(lock),{code:'ENOENT'},'the lock is released even when the operation throws');
  }finally{
    await rm(lockDirectory,{recursive:true,force:true});
  }
});

test('ML-08 nearest-neighbour shell of a sheared cell is complete',()=>{
  const vectors=[[1,0,0],[10,1,0],[0,0,1]];
  const shell=nearestShell(vectors);
  assert.equal(shell.length,7,'the origin plus six nearest neighbours');
  const keys=shell.slice(1).map(v=>v.toArray().map(x=>Math.round(x*1e9)/1e9).join(',')).sort();
  assert.deepEqual(keys,['-1,0,0','0,-1,0','0,0,-1','0,0,1','0,1,0','1,0,0']);
  for(const vector of shell.slice(1))assert.ok(Math.abs(vector.length()-1)<1e-12);
  assert.ok(Math.abs(cellVolume(vectors)-1)<1e-12,'the sheared cell is a unit simple-cubic cell');
});

test('ML-09 Wigner-Seitz construction is certified by half-space coverage',()=>{
  const inside=(plane,vertex,relative=1e-6)=>plane.n.dot(vertex)<=plane.c+plane.c*relative+1e-9;
  const fcc=[[0,.5,.5],[.5,0,.5],[.5,.5,0]];
  const fccWs=wignerSeitzData(fcc);
  assert.equal(fccWs.certified,true);
  assert.equal(fccWs.vertices.length,14);
  assert.equal(fccWs.activePlanes.length,12);
  for(const plane of fccWs.candidatePlanes)assert.ok(plane.distance<=fccWs.cutoff*(1+1e-9),'candidate planes respect the certified cutoff');
  for(const plane of fccWs.activePlanes)for(const vertex of fccWs.vertices)assert.ok(inside(plane,vertex),'every vertex lies inside every active half-space');
  assert.ok(Math.abs(polyhedronVolume(fccWs.vertices)-Math.abs(det3([[0,.5,.5],[.5,0,.5],[.5,.5,0]])))<1e-9*0.25);

  const hexagonal=[[1,0,0],[-.5,Math.sqrt(3)/2,0],[0,0,1.6]];
  const hexagonalWs=wignerSeitzData(hexagonal);
  assert.equal(hexagonalWs.vertices.length,12);
  assert.equal(hexagonalWs.activePlanes.length,8);
  const hexagonalVolume=cellVolume(hexagonal);
  assert.ok(Math.abs(polyhedronVolume(hexagonalWs.vertices)-hexagonalVolume)<1e-7*hexagonalVolume,'Wigner-Seitz volume equals the primitive cell volume');
  for(const plane of hexagonalWs.activePlanes)for(const vertex of hexagonalWs.vertices)assert.ok(inside(plane,vertex));

  // A strongly sheared description of the same simple-cubic lattice must give
  // the same cube, even though the old fixed neighbour range missed it.
  const shearedWs=wignerSeitzData([[1,0,0],[10,1,0],[0,0,1]]);
  assert.equal(shearedWs.vertices.length,8);
  assert.equal(shearedWs.activePlanes.length,6);
  for(const vertex of shearedWs.vertices){
    assert.ok(Math.abs(Math.abs(vertex.x)-.5)<1e-9);
    assert.ok(Math.abs(Math.abs(vertex.y)-.5)<1e-9);
    assert.ok(Math.abs(Math.abs(vertex.z)-.5)<1e-9);
  }
  assert.ok(Math.abs(polyhedronVolume(shearedWs.vertices)-1)<1e-9);
});

test('ML-10 coordination shell refuses to borrow another species shell',()=>{
  const atoms=[
    {label:'A',position:toV3([0,0,0])},
    {label:'B',position:toV3([1,0,0])},
    {label:'B',position:toV3([-1,0,0])}
  ];
  assert.equal(coordinationShell(atoms,'B'),null,'no B atom sits at the origin');
  const shell=coordinationShell(atoms,'A');
  assert.ok(shell);
  assert.equal(shell.center.label,'A');
  assert.equal(shell.neighbors.length,2);
  assert.ok(Math.abs(shell.distance-1)<1e-12);
  const offCentre=[{label:'A',position:toV3([1,0,0])},{label:'A',position:toV3([2,0,0])}];
  assert.equal(coordinationShell(offCentre,null),null,'no atom at the origin');
});

test('ML-11 invalid quantum numbers fail loudly instead of producing NaN',()=>{
  assert.equal(radial(1,1,1),0,'legacy radial contract for l >= n');
  assert.equal(radial(2,-1,1),0);
  assert.throws(()=>radialDistribution(0,0),RangeError);
  assert.throws(()=>radialDistribution(2,2),RangeError);
  assert.throws(()=>radialDistribution(1,0,{steps:1}),RangeError);
  assert.throws(()=>radialDistribution(1,0,{max:Number.POSITIVE_INFINITY}),RangeError);
  const distribution=radialDistribution(1,0);
  assert.ok(Number.isFinite(distribution.total)&&distribution.total>0);
  for(const value of distribution.cdf)assert.ok(Number.isFinite(value)&&value>=0&&value<=1);
  assert.ok(Math.abs(distribution.cdf[distribution.cdf.length-1]-1)<1e-12);
  assert.throws(()=>sampleOrbital(1,'dxy'),RangeError,'orbital l must match the principal quantum number');
  assert.throws(()=>sampleOrbital(1,'unknown'),RangeError);
  assert.throws(()=>sampleOrbital(1,'s',0),RangeError);
});

test('ML-12 characterization kernels validate their domain and freeze caches',()=>{
  assert.throws(()=>finiteCluster('diamond',5),RangeError);
  assert.throws(()=>finiteCluster('fcc',0),RangeError);
  assert.throws(()=>finiteCluster('fcc',2.5),RangeError);
  const cluster=finiteCluster('fcc',2);
  assert.ok(Object.isFrozen(cluster));
  assert.equal(finiteCluster('fcc',2),cluster,'cached clusters are shared and immutable');
  assert.throws(()=>debyeIntensity(cluster,NaN),RangeError);
  assert.equal(radialPairDensity(NaN,.4,.01),0);
  assert.equal(radialPairDensity(.4,Number.POSITIVE_INFINITY,.01),0);
  assert.throws(()=>pairDensity(cluster,.4,-1,.01),RangeError);
  assert.throws(()=>computeCharacterization({cells:9}),RangeError);
  assert.throws(()=>computeCharacterization({a:NaN}),RangeError);
  assert.throws(()=>computeCharacterization({u:-.1}),RangeError);
  const first=computeCharacterization({cells:2,a:.4,u:.01,q:27.2,r:.55});
  const second=computeCharacterization({cells:2,a:.4,u:.01,q:27.2,r:.55});
  assert.ok(Object.isFrozen(first.spectrum));
  assert.equal(first.spectrum,second.spectrum,'the cached spectrum keeps its identity');
  assert.ok(Number.isFinite(first.selected.total)&&Number.isFinite(first.selectedPair));
});

test('ML-13 transport solvers reject non-physical parameters',()=>{
  assert.throws(()=>carrierTransport(NaN,.1),RangeError);
  assert.throws(()=>carrierTransport(0,.1),RangeError);
  assert.throws(()=>carrierTransport(900,1.2),RangeError);
  assert.throws(()=>carrierTransport(900,.1,'plasma'),RangeError);
  assert.throws(()=>voltageForCurrent(.1,1,0,300),RangeError);
  assert.throws(()=>voltageForCurrent(.1,-1,1,300),RangeError);
  const blocked=solveCurrent(.3,1,0,300);
  assert.equal(blocked.j,0);
  assert.equal(blocked.blocked,true);
  assert.equal(blocked.residual,null);
  assert.throws(()=>solveCurrent(Number.POSITIVE_INFINITY,1,1,300),RangeError);
  assert.throws(()=>solveCurrent(.3,1,1,0),RangeError);
  const carrier=carrierTransport(900,.08,'reference');
  const solution=solveCurrent(.3,1e-4,carrier.j0,900);
  assert.ok(Number.isFinite(solution.j)&&solution.j>0);
  assert.ok(Math.abs(solution.residual)<1e-9);
  assert.equal(solution.iterations,72);
  assert.throws(()=>impedanceAt(-1,1,1),RangeError);
  assert.throws(()=>impedanceAt(10,-1,1),RangeError);
  const finite=impedanceAt(10,1,4,.2);
  assert.ok(Number.isFinite(finite.real)&&Number.isFinite(finite.imag));
  assert.ok(finite.real>=1&&finite.imag<=0,'passive response stays in the right half-plane');
  const highFrequency=impedanceAt(1e300,1,1,.2);
  assert.ok(Number.isFinite(highFrequency.real)&&Number.isFinite(highFrequency.imag),'the infinite-frequency limit stays finite');
  assert.equal(highFrequency.real,1);
  assert.equal(highFrequency.imag,0);
});

test('ML-14 regular-solution binodal solves narrow coexistence roots',()=>{
  const derivative=(x,a)=>Math.log(x/(1-x))+a*(1-2*x);
  for(const a of [2+1e-6,2.5,3,10]){
    const left=regularSolution.binodalLeftFromRatio(a);
    assert.ok(left>0&&left<.5,'binodal composition must lie on the left of the critical point');
    assert.ok(Math.abs(derivative(left,a))<1e-10,'g-prime vanishes at the binodal composition (a='+a+')');
    const pair=regularSolution.binodalFromRatio(a);
    assert.ok(Math.abs(pair.left+pair.right-1)<1e-15);
    assert.ok(Math.abs(derivative(pair.right,a))<1e-10);
    assert.ok(Math.abs(Math.abs(pair.orderParameter)-Math.abs(Math.log(left/(1-left))))<1e-12);
  }
  const narrow=regularSolution.binodalLeftFromRatio(2+1e-6);
  assert.ok(narrow>.49,'a nearly critical mixture has its binodal next to x = 1/2');
  assert.equal(regularSolution.binodalLeftFromRatio(2),null);
  assert.equal(regularSolution.binodalLeftFromRatio(1.9),null);
  assert.equal(regularSolution.binodalLeftFromTemperatureRatio(1),null);
  assert.throws(()=>regularSolution.binodalLeftFromTemperatureRatio(0),RangeError);
  assert.throws(()=>regularSolution.binodalLeft(900,NaN),RangeError);
  const theta=.55;
  const fromTheta=regularSolution.binodalLeftFromTemperatureRatio(theta);
  assert.ok(Math.abs(derivative(fromTheta,2/theta))<1e-10,'temperature-ratio path uses a = 2/theta');
});

test('ML-15 molecular angles return null on degenerate configurations',()=>{
  const point=(x,y,z)=>[x,y,z];
  assert.equal(molecular.bondAngle(point(0,0,0),point(0,0,0),point(1,0,0)),null,'coincident atom');
  assert.equal(molecular.bondAngle(point(0,0,0),point(1,0,0),point(1,0,0)),null,'zero bond vector');
  assert.ok(Math.abs(molecular.bondAngle(point(-1,0,0),point(0,0,0),point(1,0,0))-180)<1e-12);
  assert.ok(Math.abs(molecular.bondAngle(point(0,1,0),point(0,0,0),point(1,0,0))-90)<1e-12);
  const bent=molecular.bondAngle(point(1,0,0),point(0,0,0),point(1,1,0));
  assert.ok(Math.abs(bent-45)<1e-12);
  assert.ok(Math.abs(molecular.bondAngle(point(-1e6,0,0),point(0,0,0),point(0,1e6,0))-90)<1e-12,'scale invariant');
  assert.equal(molecular.dihedralAngle(point(1,0,0),point(0,0,0),point(1,0,0),point(0,1,0)),null,'collinear neighbours leave the torsion undefined');
  assert.equal(molecular.dihedralAngle(point(0,0,0),point(0,0,0),point(1,0,0),point(0,1,0)),null,'coincident first atoms');
  assert.equal(molecular.dihedralAngle(point(1,0,0),point(0,0,0),point(0,0,0),point(0,1,0)),null,'zero rotation axis');
  const torsion=molecular.dihedralAngle(point(1,0,0),point(0,0,0),point(0,0,1),point(0,1,0));
  const scaledTorsion=molecular.dihedralAngle(point(1e-3,0,0),point(0,0,0),point(0,0,1e-3),point(0,1e-3,0));
  assert.ok(Math.abs(torsion-90)<1e-12);
  assert.ok(Math.abs(scaledTorsion-torsion)<1e-9,'torsion is scale invariant');
  assert.equal(molecular.formatAngle(null),'—');
  assert.equal(molecular.formatAngle(90),'90.00°');
});

test('ML-17 diffraction reference comparison covers the whole state',()=>{
  const state={structure:'fcc',a:.4,cOverA:1,u:.012};
  assert.equal(referenceMatches(state,{...state}),true);
  assert.equal(referenceMatches(state,{...state,cOverA:.98}),false,'different c/a is not comparable');
  assert.equal(referenceMatches(state,{...state,u:.02}),false,'different internal coordinate is not comparable');
  assert.equal(referenceMatches(state,{...state,structure:'bcc'}),false,'different structure is not comparable');
  const previous={structure:'fcc',a:.4,cOverA:1,u:.012};
  const next={...previous,a:.401};
  const reference=deriveComparisonReference(previous,next,null);
  assert.equal(reference.a,.4);
  assert.equal(deriveComparisonReference(previous,previous,null),null);
  assert.equal(deriveComparisonReference(previous,{...previous,structure:'bcc'},null),null,'a structure switch drops the old outline');
  const stale={structure:'fcc',a:.39,cOverA:1,u:.012};
  assert.equal(deriveComparisonReference(previous,previous,stale),stale);
  assert.equal(deriveComparisonReference(previous,{...previous,a:.39},{structure:'fcc',a:.39,cOverA:1,u:.012}),null,'a matching reference is discarded');
  assert.equal(deriveComparisonReference(previous,{...previous,structure:'bcc'},stale),null);
  const legend=referenceLegend(.4,{structure:'fcc',cOverA:1,u:.012});
  assert.ok(legend.includes('c/a')&&legend.includes('u')&&legend.includes('fcc'),'the legend reports structure, c/a and u');
});

test('ML-38 cell-metric classification is permutation and sign invariant',()=>{
  assert.equal(classifyCellMetric(3,3,3,90,90,90),'cubic');
  assert.equal(classifyCellMetric(3,3,5,90,90,90),'tetragonal');
  assert.equal(classifyCellMetric(3,4,5,90,90,90),'orthorhombic');
  assert.equal(classifyCellMetric(1,1,1.6,90,90,120),'hexagonal');
  assert.equal(classifyCellMetric(1,1,1.6,90,90,60),'hexagonal','reversing one basis vector describes the same cell');
  assert.equal(classifyCellMetric(1.6,1,1,120,90,90),'hexagonal','axis permutation must not change the system');
  assert.equal(classifyCellMetric(1,1,1,90,90,120),'hexagonal','the accidental c == a equality must not demote the cell');
  assert.equal(classifyCellMetric(2,2,2,75,75,75),'trigonal');
  assert.equal(classifyCellMetric(2,2,2,105,105,105),'trigonal','180 - theta is the sign-flipped description');
  assert.equal(classifyCellMetric(3,4,5,90,100,90),'monoclinic');
  assert.equal(classifyCellMetric(3,4,5,80,85,95),'triclinic');
  assert.equal(classifyCellMetric(3e6,4e6,5e6,90,100,90),'monoclinic','uniform scaling must not change the system');
  assert.equal(classifyCellMetric(-1,4,5,90,90,90),'invalid');
  assert.equal(classifyCellMetric(3,4,5,90,90,180),'invalid');
  assert.equal(classifyCellMetric(3,4,5,90,90,NaN),'invalid');
  assert.equal(validCellMetric(3,4,5,90,90,90),true);
  assert.equal(validCellMetric(0,4,5,90,90,90),false);
});
