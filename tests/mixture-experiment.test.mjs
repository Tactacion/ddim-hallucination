import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, random, posteriorMean, reverseStep, histogram, runExperiment } from '../app/lib/mixture-experiment.mjs';

const near = (a, b, tol = 1e-12) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);
test('seeded RNG is repeatable, bounded and has distinct seeds', () => {
  const a = random(42), b = random(42), c = random(43);
  const xs = Array.from({length:100}, a);
  assert.deepEqual(xs, Array.from({length:100}, b));
  assert.notDeepEqual(xs, Array.from({length:100}, c));
  assert.ok(xs.every(x => x > 0 && x < 1));
});
test('posterior agrees with independently evaluated Bayes mixture', () => {
  for (const a of [0.01, 0.2, 0.9, 0.999]) for (const x of [-3, -0.2, 0, 0.4, 3]) {
    const sigma = 0.35, m = 2, v = a*sigma*sigma+1-a;
    const weights = [-m,m].map(mu => Math.exp(-((x-Math.sqrt(a)*mu)**2)/(2*v)));
    const means = [-m,m].map(mu => mu+Math.sqrt(a)*sigma*sigma/v*(x-Math.sqrt(a)*mu));
    near(posteriorMean(x,a,2*m,sigma), (weights[0]*means[0]+weights[1]*means[1])/(weights[0]+weights[1]));
  }
});
test('posterior is odd and numerically stable for extreme inputs', () => {
  for (const x of [0, 1, 1000]) {
    near(posteriorMean(-x,0.98,8,0.15), -posteriorMean(x,0.98,8,0.15));
    assert.ok(Number.isFinite(posteriorMean(x,0.98,8,0.15)));
  }
});
test('eta zero ignores injected noise; eta one has correct noise coefficient', () => {
  const args = [0.7,0.2,0.6,4,0.35];
  near(reverseStep(...args,0,-100), reverseStep(...args,0,100));
  near(reverseStep(...args,1,1)-reverseStep(...args,1,0), Math.sqrt((1-0.6)/(1-0.2)*(1-0.2/0.6)));
});
test('final step is posterior mean for both samplers', () => {
  for (const eta of [0,1]) near(reverseStep(0.7,0.8,1,4,0.35,eta,10), posteriorMean(0.7,0.8,4,0.35));
});
test('histogram preserves counts including exact endpoints and tails', () => {
  assert.deepEqual(histogram([-3,-2,-1,0,1,2,3],2,4), {counts:[1,1,1,2],outside:2});
});
test('full experiment is reproducible and changed seed changes outcomes', () => {
  const c = {...DEFAULT_CONFIG,samples:256};
  assert.deepEqual(runExperiment(c),runExperiment(c));
  assert.notDeepEqual(runExperiment(c).target,runExperiment({...c,seed:43}).target);
});
test('changing steps does not change target reference', () => {
  const c = {...DEFAULT_CONFIG,samples:256};
  assert.deepEqual(runExperiment({...c,steps:2}).target,runExperiment({...c,steps:128}).target);
});
test('all counts conserved across narrow and overlapping mixtures', () => {
  for (const separation of [1,8]) for (const sigma of [0.15,1]) for (const steps of [2,128]) {
    const r = runExperiment({seed:0,samples:128,separation,sigma,steps});
    for (const s of [r.target,r.deterministic,r.stochastic]) {
      assert.equal(s.counts.reduce((a,b)=>a+b,0)+s.outside,128);
      assert.ok(s.midpointCount>=0 && s.midpointCount<=128);
      assert.ok(s.counts.every(Number.isInteger));
    }
  }
});
test('invalid values are rejected before running', () => {
  for (const config of [{seed:-1},{steps:0},{samples:1e6},{separation:NaN},{sigma:0},{steps:2.5}]) assert.throws(()=>runExperiment(config),RangeError);
});
