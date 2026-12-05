# Reproducible two-mode diffusion demonstration

The website's new interactive experiment is independent of the paper and its figures. It is an educational one-dimensional Gaussian mixture comparison, not a replication of a published experiment.

## Method

- Target: equal mixture of N(-d/2, sigma^2) and N(d/2, sigma^2).
- Forward marginal: x_t = sqrt(a_t) x_0 + sqrt(1-a_t) z, with a_t = exp(-8t), t in [0,1]. Both samplers share the same initial values drawn from the exact t=1 marginal. This avoids conflating prior mismatch with reverse discretization.
- The denoiser is the exact conditional mean of x_0 given x_t. In the code, the posterior mixture mean is calculated with a stable tanh expression instead of dividing two potentially underflowing likelihoods.
- For consecutive schedule entries a < a', the estimated noise is e = (x_t - sqrt(a) E[x_0|x_t])/sqrt(1-a). The next state is sqrt(a') E[x_0|x_t] + sqrt(1-a'-v) e + sqrt(v) z, where v = eta^2 (1-a')/(1-a) (1-a/a'). Compare eta=0 with eta=1. The latter is an ancestral/DDPM-style Gaussian approximation for the skipped schedule; it is not the exact reverse conditional of a Gaussian mixture.
- Independent, deterministic PRNG streams generate initial states and reverse noises. The reference sample is the original clean sample, kept constant when only step count changes.
- Midpoint occupancy is count(|x| <= d/4) / N. It is not the paper's hallucination criterion, and even the true distribution may have appreciable mass in this band. The plots use the same bin edges and counts scale; samples outside the display range are retained in the denominator.

## Reproduce from the command line

From the repository root, using Node.js 20 or newer (no extra dependencies for the numerical engine):

```sh
node --test tests/mixture-experiment.test.mjs
node --input-type=module -e 'import {runExperiment} from "./app/lib/mixture-experiment.mjs"; for (const steps of [2,8,32,128]) { const r=runExperiment({steps}); console.log(steps,r.target.midpointCount,r.deterministic.midpointCount,r.stochastic.midpointCount,r.config.samples) }'
```

The following counts were obtained with seed 42, 2048 samples, separation 4, sigma 0.35, on Node.js 22.16.0:

| Steps | Target | DDIM | DDPM-style |
| ---: | ---: | ---: | ---: |
| 2 | 4 | 1913 | 1943 |
| 8 | 4 | 314 | 386 |
| 32 | 4 | 28 | 15 |
| 128 | 4 | 3 | 3 |

The direction of the difference is not universal. These single-seed counts are descriptive, not estimates of population effects or evidence for the paper's theorems. For statistical comparisons use multiple seeds and a prespecified metric. Floating-point results can vary slightly across runtimes.

## Figure provenance

The existing `paper_fig*.png` assets are distinct from this experiment. `scripts/extract_figures.py` describes cropping rendered pages of the paper. In contrast, `scripts/figures.py` constructs synthetic midpoint samples, analytic curves and illustrative bands; these generated illustrations should not be interpreted as independently reproduced empirical measurements or confidence intervals. No existing paper results or assets were changed by this contribution.
