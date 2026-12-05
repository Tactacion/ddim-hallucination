export interface ExperimentConfig {
  seed: number; samples: number; steps: number; separation: number; sigma: number;
}
export interface Histogram { counts: number[]; outside: number }
export interface Summary extends Histogram { midpointCount: number }
export interface ExperimentResult {
  config: ExperimentConfig; radius: number; limit: number;
  target: Summary; deterministic: Summary; stochastic: Summary;
}
export const DEFAULT_CONFIG: Readonly<ExperimentConfig>;
export function random(seed: number): () => number;
export function posteriorMean(x: number, a: number, separation: number, sigma: number): number;
export function reverseStep(x: number, a: number, nextA: number, separation: number, sigma: number, eta: number, z?: number): number;
export function histogram(xs: number[], limit: number, bins?: number): Histogram;
export function runExperiment(config?: Partial<ExperimentConfig>): ExperimentResult;
