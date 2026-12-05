"use client";

import { useState } from "react";
import { DEFAULT_CONFIG, runExperiment, type ExperimentConfig, type Summary } from "../lib/mixture-experiment.mjs";

function Histogram({ title, data, total, limit, radius, max, color }: {
  title: string; data: Summary; total: number; limit: number; radius: number; max: number; color: string;
}) {
  const width = 300, height = 112, top = 8, bottom = 92;
  const scale = (x: number) => width * (x + limit) / (2 * limit);
  const binWidth = width / data.counts.length;
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{(100 * data.midpointCount / total).toFixed(1)}%</p>
      <p className="text-xs text-slate-500">Midpoint band · {data.midpointCount}/{total} samples</p>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title} histogram, ${data.midpointCount} samples in midpoint band`} className="mt-4 w-full">
        <rect x={scale(-radius)} y={top} width={scale(radius) - scale(-radius)} height={bottom - top} fill="#fef3c7" />
        {data.counts.map((n, i) => <rect key={i} x={i * binWidth} y={bottom - n / max * (bottom - top)} width={Math.max(0, binWidth - 0.5)} height={n / max * (bottom - top)} fill={color} />)}
        <line x1={0} x2={width} y1={bottom} y2={bottom} stroke="#94a3b8" />
        <text x={1} y={107} fontSize={10} fill="#475569">{(-limit).toFixed(1)}</text>
        <text x={width / 2} y={107} fontSize={10} textAnchor="middle" fill="#475569">0</text>
        <text x={width - 1} y={107} fontSize={10} textAnchor="end" fill="#475569">{limit.toFixed(1)}</text>
      </svg>
      <p className="text-xs text-slate-500">{data.outside} outside plot range (included in denominator)</p>
    </div>
  );
}

export default function MixtureExperiment() {
  const [config, setConfig] = useState<ExperimentConfig>({ ...DEFAULT_CONFIG });
  const [result, setResult] = useState(() => runExperiment());
  const [error, setError] = useState("");
  const max = Math.max(1, ...result.target.counts, ...result.deterministic.counts, ...result.stochastic.counts);
  const dirty = Object.keys(config).some(key => config[key as keyof ExperimentConfig] !== result.config[key as keyof ExperimentConfig]);
  function run() {
    try { setResult(runExperiment(config)); setError(""); }
    catch (err) { setError(err instanceof Error ? err.message : "Experiment failed"); }
  }
  return (
    <section id="mixture-lab" className="px-6 py-16" aria-labelledby="mixture-lab-title">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-teal-700">Reproducible numerical demo</p>
          <h2 id="mixture-lab-title" className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Explore reverse diffusion</h2>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">Compare deterministic DDIM (η=0) and stochastic DDPM-style updates (η=1) on a one-dimensional, equally weighted two-Gaussian mixture. Both receive the same exact forward-marginal samples and analytic posterior-mean denoiser. Change the number of steps or the separation and rerun with the same seed.</p>
        </div>
        <form className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-3" onSubmit={e => { e.preventDefault(); run(); }}>
          {([
            ["seed", "Seed", 0, 4294967295, 1], ["samples", "Samples", 64, 8192, 1],
            ["steps", "Reverse steps", 2, 128, 1], ["separation", "Mode separation", 1, 8, "any"],
            ["sigma", "Component std. dev.", 0.15, 1, "any"],
          ] as const).map(([key, label, min, max, step]) => (
            <label key={key} className="flex flex-col gap-1 text-sm font-medium text-slate-700">{label}
              <input required type="number" min={min} max={max} step={step} value={Number.isFinite(config[key]) ? config[key] : ""} onChange={e => setConfig(c => ({ ...c, [key]: e.target.valueAsNumber }))} className="rounded-md border border-slate-300 bg-white px-3 py-2 font-normal" />
            </label>
          ))}
          <button type="submit" className="self-end rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">Run experiment</button>
          {error && <p role="alert" className="text-sm text-rose-700 sm:col-span-3">{error}</p>}
          {dirty && <p className="text-xs text-slate-600 sm:col-span-3">Inputs changed; charts show the last completed run.</p>}
        </form>
        <div aria-live="polite" className="text-sm text-slate-600">Run: seed {result.config.seed}, {result.config.samples} samples, {result.config.steps} steps, separation {result.config.separation}, σ={result.config.sigma}. Yellow band: |x| ≤ {result.radius.toFixed(3)}. All charts share the same bin and count scales.</div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Histogram title="Target reference" data={result.target} total={result.config.samples} limit={result.limit} radius={result.radius} max={max} color="#64748b" />
          <Histogram title="DDIM · η=0" data={result.deterministic} total={result.config.samples} limit={result.limit} radius={result.radius} max={max} color="#e11d48" />
          <Histogram title="DDPM-style · η=1" data={result.stochastic} total={result.config.samples} limit={result.limit} radius={result.radius} max={max} color="#0d9488" />
        </div>
        <p className="text-xs leading-relaxed text-slate-500">This is an independent teaching experiment, not a reproduction of the paper. Midpoint-band occupancy is a geometric proxy, not the paper&apos;s hallucination metric; even true samples may occupy the band. The stochastic update uses a Gaussian reverse approximation, and results depend on the schedule, parameters and finite sample size. No ordering is assumed or guaranteed.</p>
      </div>
    </section>
  );
}
