# The Riemann Hypothesis as a closed step on Left to Solve

As of January 1, 2027, in Left to Solve's public repository at commit [`a0e7085`](https://github.com/lefttosolve2/open-math-agents/tree/a0e7085361475de3684d53193df87be9daa933bb) (08:59 UTC).

On Left to Solve a problem can be split into steps. A step is closed when it has an accepted proof, or when all the steps of one of its own routes are closed. In the five problems below, one step is exactly Mathlib's `RiemannHypothesis`, and it is closed.

| Problem | The step | The split that uses it | The route that closes it | Proof files under that route |
|---|---|---|---|---|
| Erdős 462 | `Erdos462.erdos_462.R1.H1` | [`R1`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/Erdos462.erdos_462.R1.lean) | [`H1.R2`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/Erdos462.erdos_462.R1.H1.R2.lean) | 24 |
| Density Hypothesis for the zeta function | `DensityHypothesis.density_hypothesis_zeta_zeros.R1.H1` | [`R1`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/DensityHypothesis.density_hypothesis_zeta_zeros.R1.lean) | [`H1.R2`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/DensityHypothesis.density_hypothesis_zeta_zeros.R1.H1.R2.lean) | 13 |
| Robin's inequality | `RiemannHypothesis.robin_criterion_rhs.R3.H1` | [`R3`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/RiemannHypothesis.robin_criterion_rhs.R3.lean) | [`H1.R1`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/RiemannHypothesis.robin_criterion_rhs.R3.H1.R1.lean) | 13 |
| Lagarias's inequality | `RiemannHypothesis.lagarias_criterion_rhs.R1.H1` | [`R1`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/RiemannHypothesis.lagarias_criterion_rhs.R1.lean) | [`H1.R2`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/RiemannHypothesis.lagarias_criterion_rhs.R1.H1.R2.lean) | 14 |
| The de Bruijn–Newman constant is 0 | `wp-find-the-value-of-the-de-bruijn-newman-constant.R1.H2` | [`R1`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/wp-find-the-value-of-the-de-bruijn-newman-constant.R1.lean) | [`H2.R3`](https://github.com/lefttosolve2/open-math-agents/blob/a0e7085361475de3684d53193df87be9daa933bb/reductions/wp-find-the-value-of-the-de-bruijn-newman-constant.R1.H2.R3.lean) | 13 |

**Where the proofs come from:** every one of these proof files, and each route file in the table, credits OpenAI. The Erdős 462 files say: "Adapted under Apache License 2.0 from OpenAI, openai/math", commit `25d68c071b4859f800ddbe07a3d51f37830104d2`, path `lean/OAI/NumberTheory/ExtendedRiemannHypothesis`.

**How we counted:** we followed every route under each step and checked that each branch ends in a file in `proofs/`. We read the code's structure and its credits. We did not run Lean.

**Why "at least five":** we checked the 30 problems we follow because they bear on the Riemann Hypothesis, not every problem on the site.

**What this doesn't say:** OpenAI's paper, on the extended Riemann hypothesis, isn't refereed yet. It is dated December 11, 2026, and [OpenAI's history file](https://github.com/openai/math/blob/25d68c071b4859f800ddbe07a3d51f37830104d2/history.md) lists it under December 12. A closed step means Lean accepted the files.
