/** A one-dimensional, equal-weight Gaussian mixture diffusion experiment.
 * Independent of the paper's experimental implementation. No trained network.
 */
export const DEFAULT_CONFIG = Object.freeze({ seed: 42, samples: 2048, steps: 32, separation: 4, sigma: 0.35 });

/** Mulberry32, with an open interval for Box-Muller. */
export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
  };
}

function normal(rng) {
  return Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
}

function validate(c) {
  for (const [key, min, max, integer] of [
    ['seed', 0, 4294967295, true], ['samples', 64, 8192, true],
    ['steps', 2, 128, true], ['separation', 1, 8, false], ['sigma', 0.15, 1, false],
  ]) {
    if (!Number.isFinite(c[key]) || c[key] < min || c[key] > max || (integer && !Number.isInteger(c[key]))) {
      throw new RangeError(`Invalid ${key}: expected ${min}–${max}${integer ? ' (integer)' : ''}`);
    }
  }
}

/** E[x0 | xt=x] for the forward process xt=sqrt(a)*x0+sqrt(1-a)*noise.
 * Posterior component weights use tanh of half the log odds, avoiding underflow.
 */
export function posteriorMean(x, a, separation, sigma) {
  const m = separation / 2;
  const variance = a * sigma ** 2 + 1 - a;
  const gain = Math.sqrt(a) * sigma ** 2 / variance;
  const weightedMode = m * Math.tanh(Math.sqrt(a) * m * x / variance);
  return gain * x + (1 - gain * Math.sqrt(a)) * weightedMode;
}

/** DDIM family update, eta=0 deterministic; eta=1 ancestral/DDPM-style.
 * On a skipped schedule the stochastic kernel is a Gaussian approximation,
 * not the exact conditional reverse kernel of the mixture.
 */
export function reverseStep(x, a, nextA, separation, sigma, eta, z = 0) {
  const x0 = posteriorMean(x, a, separation, sigma);
  const eps = (x - Math.sqrt(a) * x0) / Math.sqrt(1 - a);
  const noiseVariance = eta ** 2 * (1 - nextA) / (1 - a) * (1 - a / nextA);
  return Math.sqrt(nextA) * x0 + Math.sqrt(Math.max(0, 1 - nextA - noiseVariance)) * eps
    + Math.sqrt(Math.max(0, noiseVariance)) * z;
}

function midpointCount(xs, radius) {
  return xs.reduce((n, x) => n + Number(Math.abs(x) <= radius), 0);
}

/** Histogram keeps under/overflow separate so the denominator never changes. */
export function histogram(xs, limit, bins = 48) {
  const counts = Array(bins).fill(0);
  let outside = 0;
  for (const x of xs) {
    if (x < -limit || x > limit) outside++;
    else counts[Math.min(bins - 1, Math.floor((x + limit) / (2 * limit) * bins))]++;
  }
  return { counts, outside };
}

export function runExperiment(config = DEFAULT_CONFIG) {
  const c = { ...DEFAULT_CONFIG, ...config };
  validate(c);
  const { seed, samples, steps, separation, sigma } = c;
  const initRng = random(seed);
  const noiseRng = random(seed ^ 0x9E3779B9);
  const target = [];
  const initial = [];
  const terminalA = Math.exp(-8);
  // Exact forward marginal; both samplers start at identical noisy samples.
  for (let i = 0; i < samples; i++) {
    const x0 = (initRng() < 0.5 ? -1 : 1) * separation / 2 + sigma * normal(initRng);
    target.push(x0);
    initial.push(Math.sqrt(terminalA) * x0 + Math.sqrt(1 - terminalA) * normal(initRng));
  }
  const deterministic = initial.slice();
  const stochastic = initial.slice();
  for (let j = steps; j > 0; j--) {
    const a = Math.exp(-8 * j / steps);
    const nextA = Math.exp(-8 * (j - 1) / steps);
    for (let i = 0; i < samples; i++) {
      deterministic[i] = reverseStep(deterministic[i], a, nextA, separation, sigma, 0);
      stochastic[i] = reverseStep(stochastic[i], a, nextA, separation, sigma, 1, normal(noiseRng));
    }
  }
  const radius = separation / 4;
  const limit = separation / 2 + 4 * sigma;
  const summarize = xs => ({ midpointCount: midpointCount(xs, radius), ...histogram(xs, limit) });
  return { config: c, radius, limit, target: summarize(target), deterministic: summarize(deterministic), stochastic: summarize(stochastic) };
}
