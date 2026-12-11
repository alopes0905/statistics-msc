# Statistics Lab · Statistics MSc

An independent coursework website for the Statistics course in an MSc in Cybersecurity. Each homework links to a standalone report or a landing page with exercise reports. Reports combine the problem, mathematical reasoning, original JavaScript implementation, interactive demonstration, verification, and sources.

**Homework 5 is implemented and verified; publication is pending.** The site is [Statistics Lab](https://alopes0905.github.io/statistics-msc/), with [Homework 1.1](https://alopes0905.github.io/statistics-msc/homework-01/), [Homework 1.2](https://alopes0905.github.io/statistics-msc/homework-02/), and [Homework 2](https://alopes0905.github.io/statistics-msc/homework-2/) at their own URLs. The reusable template remains outside the publishing directory.

Homework 1.1 implements the professor’s [elliptic-curve assignment](https://github.com/alopes0905/statistics-msc/issues/1): repeated point addition on y² = x³ + 7 (mod 17), valid base/scalar selection, intermediate multiples, and a manual discrete SVG visualization. Its exhaustive subgroup experiment covers coordinate and bit frequencies, Pearson correlations, and adjacent-scalar Hamming distances, with explicit limitations. For G = (1, 5), k = 6, the calculated **toy public key is (5, 8)**; G has order 9, while the full curve has 18 elements.

The page has four sections: interactive demonstration, mathematical explanation, statistical exploration, and implementation/conclusions. Core source excerpts and statistical summaries are visible; supporting code and detailed datasets are expandable.

Local page: `/homework-01/` (or `/statistics-msc/homework-01/` with the project-subpath preview). Published page: [Homework 1.1](https://alopes0905.github.io/statistics-msc/homework-01/). This is an educational small-field implementation, not Ethereum-compatible cryptography.

Homework 1.2, **From Mnemonic to Ethereum Address**, implements the professor's [wallet derivation assignment](https://github.com/alopes0905/statistics-msc/issues/2). Its four sections explain BIP-39, BIP-32/BIP-44, secp256k1, Keccak-256, EIP-55, their distinct roles, and historical context. Two original JavaScript demonstrations calculate mnemonic entropy/checksum layouts and count character categories in official EIP-55 examples. The page does not generate wallets or verify arbitrary address checksums.

Local page: `/homework-02/` (or `/statistics-msc/homework-02/` with the project-subpath preview). Published page: [Homework 1.2](https://alopes0905.github.io/statistics-msc/homework-02/). GitHub Pages deployment has completed; browser verification is recorded separately from publication. The existing `npm run check` and `npm test` commands include Homework 1.2.

## Coursework numbering and Homework 2

The first two assignments are **Homework 1.1** and **Homework 1.2**. Their legacy directories stay unchanged to preserve submitted URLs and hash anchors. The original assignment issue links remain intact; their historical titles are not rewritten.

| Course label | Subject | Page path |
|---|---|---|
| Homework 1.1 | Elliptic-Curve Scalar Multiplication | `/homework-01/` |
| Homework 1.2 | From Mnemonic to Ethereum Address | `/homework-02/` |
| Homework 2 | ECC Encryption, Caesar Cipher & Cryptanalysis | `/homework-2/` |

Homework 2 implements authentic secp256k1 with BigInt, distinct from Homework 1.1’s modulo-17 curve. The educational hybrid uses ECDH, native HKDF-SHA-256, and AES-256-GCM, with secure full-domain ephemeral scalars and a deliberately restricted receiver key (default d = 37, K = 256; K ≤ 4,096). Payloads contain the public ephemeral point, salt, IV, and authenticated ciphertext. Both encryption schemes use the same message; the default Caesar example is `MEET ME AT NOON → PHHW PH DW QRRQ` at shift 3.

The statistical attack learns English frequencies from the bundled *Alice’s Adventures in Wonderland* (107,785 ASCII letters) and evaluates against the separate *Through the Looking-Glass* (119,699 letters). Each of six lengths uses 20 deterministic, nonoverlapping windows and all 26 shifts. Actual recovery is 494/520 (95%) at 20 letters and 520/520 (100%) at 50, 100, 300, 1,000, and 3,000 letters: 3,094/3,120 overall. Changing shifts repeats the same histogram problem, so the 520 trials per length are dependent, with only 20 distinct passages. An observed short-text failure and within-author/language-model limitations are explained on the page. A background worker recomputes every trial without blocking the controls. Corpus sources, full notices, byte checksums, and sampling details are in [the data record](docs/homework-2/data/README.md).

The ECC attack takes only public Q, K, and the intercepted payload, enumerates candidate public points, recovers the private scalar, and uses it to authenticate and decrypt the current ciphertext. Default d = 37 takes exactly 37 comparisons. The page contrasts that restricted search with full-domain exhaustive search and generic discrete-logarithm complexity. This is an educational construction with exposed small keys and variable-time arithmetic, unsuitable for real secrets.

Local preview: `/statistics-msc/homework-2/`. Published URL (HTTP 200 and report content verified on 23 October 2026):

`https://alopes0905.github.io/statistics-msc/homework-2/`

Homework 2 is published. It requires a modern browser with BigInt and Web Crypto, served over HTTPS or localhost. All runtime resources, including both texts, are local; there are no dependencies to install.

## Homework 3 — Stochastic penetration models

Homework 3 models n systems/steps per attacker and m attacker trajectories with iid Bernoulli(p) or symmetric Rademacher increments. It computes each attacker’s total Sₙ, average Sₙ/n, and normalized total Sₙ/√n from the same path prefixes. Exact theoretical moments are shown beside empirical means and unbiased sample variances (denominator m−1, using Welford’s method).

Controls select the model, Bernoulli p, m = 100/500/1,000, maximum n = 100/500/1,000/2,000, epsilon, and seed. Compared n values follow [10, 50, 100, 500, 1,000, 2,000] up to that maximum. Defaults are Rademacher, m = 1,000, maximum n = 2,000, epsilon = 0.1, seed = 2026; Bernoulli defaults to p = 0.35. The simulation is capped at 2,000,000 increments and runs in a cancellable worker. Editing parameters clears stale results.

The original JavaScript implements the Park–Miller 16807 PRNG, with a fixed disjoint block of 2,000 draws per attacker and exact jump-ahead initialization. This preserves prefixes as m or n changes. It is a deterministic approximation to the iid model, with finite-period limitations; it is not cryptographic randomness. Only the first 20 paths are drawn (visually downsampled); every statistic uses all simulated attackers and increments.

The page includes three lattice-aligned density histograms, variance comparisons across n, empirical LLN deviation probabilities with capped Chebyshev bounds, and three Rademacher histograms overlaid with N(0,1) density. Descriptive empirical-CDF distances use the validated A&S normal-CDF approximation, without p-values. Bernoulli’s uncentered p√n drift is explicitly distinguished and never receives a standard-normal overlay. A separate aggregate T sums all attacker scores. Native SVG charts have numerical table alternatives; four excerpts load the executed source.

The experiment illustrates probability theory under idealized independence, not calibrated intrusion-risk forecasting. Real attacks may be dependent, heterogeneous, or adaptive. Increasing m improves Monte Carlo precision without changing the one-attacker theoretical law; increasing n changes that law.

Homework 3 is published. HTTP 200 and the expected report were verified on 9 November 2026. Published URL:

`https://alopes0905.github.io/statistics-msc/homework-3/`

## Homework 4 — Welford recurrences and sampling statistics

Homework 4 introduces a single submission page with two standalone exercise links. Multi-exercise assignments use one homepage card and a homework landing page, rather than separate homepage cards per exercise. Earlier homework URLs and labels are preserved.

- **Exercise 1** derives Knuth’s mean update, Welford’s centered sum-of-squares recurrence and the unbiased sample-variance recurrence. The three-line core loads from the executed shared module; a small running-statistics table verifies `[2,4,4,4,5,5,7,9]` (mean 5, SS 32, sample variance 32/7). Empty means and sample variances for n < 2 are explicitly undefined.
- **Exercise 2** assigns iid discrete-uniform scores on 0–10 (mean 5, variance 10, fourth central moment 178). Each hacker uses the same `docs/homework-4/shared/welford.js` implementation. The experiment reports averages of sample means and sample variances, histograms and variabilities across hackers, with exact benchmarks 10/n and [78+200/(n−1)]/n. Sample variances concentrate around **10**; their variability tends to zero.

Defaults are m = 1,000, maximum n = 1,000, seed 2026; checkpoints are [2,5,10,20,50,100,500,1000]. The worker uses Park–Miller streams with fixed disjoint 1,000-draw blocks and equal-size integer score buckets. All checkpoint statistics reuse the same hacker prefixes. Changing m or n preserves existing paths. This reproducible simulation approximates iid sampling and does not model calibrated intrusion risk.

One reference run gives, at n = 1,000, average sample mean 5.007095 and average sample variance 10.003132. Across-hacker variances of these individual estimators are 0.009460 and 0.081799 (theory 0.01 and 0.078200). These are measured finite-run outcomes, not fixed output constants.

Run `npm run check` and `npm test` locally. Independent tests use two-pass calculations, exact worked prefixes, exhaustive n = 2 and n = 3 samples, stream allocation, prefix reuse, boundaries and histogram counts. No dependencies are required. The score simulation and inference explanations are separate from Homework 3, whose implementation stays unchanged.

Homework 4 is published. HTTP 200 and the expected landing page were verified on 9 November 2026. URLs:

- Submission: `https://alopes0905.github.io/statistics-msc/homework-4/`
- Exercise 1: `https://alopes0905.github.io/statistics-msc/homework-4/exercise-1/`
- Exercise 2: `https://alopes0905.github.io/statistics-msc/homework-4/exercise-2/`

## Homework 5 — Integration and the normal CDF

One homepage card links to `/homework-5/`, with two standalone exercise pages. Earlier assignment paths and labels are preserved. Homework 5 is implemented and verified; its published URL needs checking after deployment.

- **Exercise 1** compares tagged domain sums (midpoint by default; optional left/right) with value-axis integration of genuine superlevel lengths M(t). The functions are x², sin(x), a step with values 1 and 3, |x−½|, an indicator, 1/√x and sinc on their documented domains. Analytical preimages are derived explicitly; sinc uses bounded bisection with every iteration/evaluation counted. No histogram of sampled values supplies the Lebesgue measures.
- **Pathologies and limits:** Dirichlet’s rational/irrational sample families are symbolic or exact-index constructions, with nonconvergent Riemann behavior and Lebesgue integral zero. Thomae uses integer GCD reduction and the measure-zero discontinuity criterion. The unbounded 1/√x example distinguishes improper Riemann integration, finite value cutoff T, quadrature error and exact omitted tail 1/T.
- **Exercise 2** implements composite Simpson, a recurrent erf series and the main tail-stable hybrid. On |x|≤2 it uses the central series; for 2<|x|≤10 it directly integrates the positive transformed tail with a generated/cached 32-point Gauss–Legendre rule on [0,8]. Both CDF and survival probabilities are retained. The erf identities and the differential-algebra form of Liouville’s theorem are derived/explained separately from numerical evaluation.

References include NIST’s five-decimal normal table, DLMF definitions/series/quadrature, ETSU’s lecture notes, Churchill’s Liouville discussion and MathWorld. Independently generated 80-decimal-digit comparison data and their precision/reproduction are recorded in [the reference-data record](docs/homework-5/data/README.md). Neither numerical CDF implementation imports reference answers. mpmath was used only in an isolated offline verification environment; the project and website have zero external dependencies.

Reference checks give Φ(−8) = 6.220960574271802e−16 and Φ(−10) = 7.61985302416055e−24 from the JavaScript hybrid. Observed relative small-tail error over 31 stored points stays below 4e−15 in the checked Node/Chrome runs; a separate 1,001-point high-precision check across [−10,10] found about 1.3e−14. These are measured validation results, not a universal roundoff theorem. Positive Φ(10) rounds to one while its complementary probability remains available.

Both exercises compute convergence tables, actual operation counts and warmed median timings in cancellable workers. Timings depend on the machine and browser. Domain/range comparisons disclose the extra analytical information and enclosure work; CDF work comparisons use matched absolute or small-tail-relative accuracy. Parameters, iterations and partition counts are bounded. Edits clear stale results. Run `npm run check` and `npm test`; no installation is required.

Intended URLs after publication:

- Submission: `https://alopes0905.github.io/statistics-msc/homework-5/`
- Exercise 1: `https://alopes0905.github.io/statistics-msc/homework-5/exercise-1/`
- Exercise 2: `https://alopes0905.github.io/statistics-msc/homework-5/exercise-2/`

## Homework 6 — Statistical independence

One homepage card links directly to `/homework-6/`. This single-exercise report is implemented and verified; its public URL needs verification after deployment.

The synthetic cybersecurity dataset consists of six weighted `(X, F, Count)` records, not real penetration measurements. The contingency-table constructor also accepts raw `{X,F}` observations, arbitrary text or numeric category labels, repeated pairs and zero cells. CSV supports headers `X,F` or `X,F,Count`, quoted commas/newlines and doubled quotes. Input is bounded to 1,000,000 characters, 10,000 records and 20 categories per variable. Counts and their positive grand total must be safe integers; zero marginal categories are rejected explicitly, never silently removed. Weighted rows are aggregated without expansion.

The report derives joint/marginal frequencies, both conditional directions and expected counts `Eᵢⱼ = RᵢCⱼ/N`. All expected margins are checked numerically. It calculates the uncorrected Pearson statistic, per-cell contributions, signed Pearson residuals, `df = (r−1)(c−1)` and Cramér’s V. A single native SVG chart displays F given X; the full numerical tables remain available. Edits clear stale results, and α changes only the inference.

Default observed rows are `[30,10]`, `[20,20]`, `[10,30]`: row totals 40 each, column totals 60 each, N = 120. Conditional success proportions are 75%, 50%, 25%, versus marginal 50%. All six expected counts equal 20; contributions are `[5,5]`, `[0,0]`, `[5,5]`. Thus **χ² = 20, df = 2, p = exp(−10) ≈ 0.0000453999297625, V ≈ 0.4082482905**. At α = 0.05 the example rejects H₀, illustrating association rather than establishing causality or a real-world security finding.

The dependency-free p-value is the chi-square survival `Q(df/2,χ²/2)`: a convergent lower-gamma series in its safe region and a directly evaluated upper-tail continued fraction elsewhere, normalized with shifted Stirling log-gamma. Iterations/convergence and finite parameters are checked. Supported df are 1–1,000; the category limit requires at most 361. Log probabilities survive floating-point underflow; the UI reports an inequality rather than mathematical zero. References are Penn State, NIST and DLMF; no reference answers are imported by the numerical core.

Expected-count diagnostics report the minimum, cells/percentage below 5 and cells below 1. The page conservatively flags any expected count below 5 and also explains the broader no-count-below-1 / at-least-80%-at-5 guideline. Sparse examples retain descriptive results but qualify the asymptotic p-value and decision; Fisher’s exact test is mentioned for suitable small 2×2 tables. Sampling design and independent observational units cannot be established from the CSV alone. Failure to reject H₀ does not prove independence; statistical significance and effect size answer different questions.

Verification uses hand-checked tables, factorial/half-integer identities, critical values, independent finite-sum formulas for even df and the separately implemented HW5 normal-tail recurrence for odd df. Tiny-tail tests use relative error, not an absolute tolerance that would accept zero. The exactly factorizing preset gives χ² = 0, p = 1, V = 0; the sparse preset has E = 0.5 in every cell and a prominent approximation warning. Run `npm run check` and `npm test`; headless Chrome verification covered the homepage and HW6 at 320, 390, 768 and 1440 pixels in light/dark themes, native 200% zoom, keyboard navigation, CSV/presets/α changes, malformed input, stale clearing, long labels, a 20×20 table, source loading and no-JavaScript fallback. No page overflow, browser errors, failed resources or external runtime calls were found. Safari, Firefox and assistive-technology testing were not performed. The full suite passes **248 tests** (220 existing and 28 new); `npm run check` passes 13 pages, 76 resources and 60 JavaScript syntax checks. All previous homework implementations and shared assets are preserved.

Intended public URL after publication: `https://alopes0905.github.io/statistics-msc/homework-6/`.

## Homework 7 — Modes of convergence and Bayesian inference

The homepage links to one Homework 7 landing page. The two exercises have separate reports and share the same navigation, stylesheet and SVG and table helpers.

- **Exercise 1** compares almost sure, mean-square, probability and distribution convergence. The general implications are a.s. → probability → distribution and L² → probability → distribution. The shrinking spike and dyadic typewriter sequence show that a.s. and L² are incomparable. Alternating the sign of a single Rademacher variable preserves its law without convergence in probability to that variable. The report distinguishes the WLLN, SLLN and CLT and derives the √n scale from variance additivity, including the covariance terms that matter under dependence.
- **Exercise 2** derives conditional probability, total probability and Bayes’ theorem. The alert example separates prevalence, sensitivity and false-positive rate from the positive and negative posteriors. Defaults (0.02, 0.90, 0.05) give P(+) = 0.067, P(A | +) = 180/670 and P(A | −) = 20/9330. The hypothetical confusion matrix contains expected counts. The Beta–Binomial example updates Beta(2,8) with 7 successes in 20 trials to Beta(9,21), whose mean and one-step predictive probability are both 0.30. The sequential and batch updates agree under the common conditional Bernoulli model. For the same data, Beta(1,1), Beta(2,8) and Beta(20,80) give posterior means 8/22, 0.30 and 0.225.

Exercise 1 uses a worker and fixed blocks of 1,000 Park–Miller draws. With Bernoulli p = 0.35, 1,000 trajectories and seed 2026, the n = 1,000 checkpoint gives mean 0.349498 and empirical MSE 0.000217676, compared with theoretical MSE 0.0002275. At n = 20, the inclusive deviation fraction for ε = 0.1 is 0.473. Integer sums and exact decimal thresholds keep equality cases in that count. The table reports variance across trajectories with denominator m−1, while empirical MSE uses m. The three plots show the first paths, MSE and a density-scaled histogram with a normal reference. Finite simulation and the PRNG grid approximate the mathematical model.

The separate analytical comparison uses σ² = 1 and 0 ≤ ρ ≤ 1. At fixed ρ > 0, the standard error approaches √ρ, and the variance of the √n-scaled error grows as 1+(n−1)ρ. The chart compares this with the independent 1/√n rate on a logarithmic sample-size axis. At ρ = 0.10 and n = 1,000 the two standard deviations are 0.31764760 and 0.03162278, respectively.

The Bayesian results use the current inputs. Impossible evidence yields an undefined posterior. Very small evidence products use log rescaling for the posterior. Detector rates and attempted-success probabilities are hypothetical. Prior choice, representative observations and conditional independence affect the interpretation.

The Beta chart overlays the prior and posterior densities with the likelihood rescaled to unit area as Beta(s+1,n−s+1). Densities use log B(a,b) from the log-gamma identity, a shifted Stirling expansion, and `Math.log1p(-x)` in the log-density. The plot accepts shapes from 0.5 to 128, with an opposite shape of at most 20 for a divergent endpoint. It omits the interval within 0.005 of each divergent endpoint on the affected curve and labels the omission. Outside these limits, the chart compares means and the observed proportion while keeping the numerical results. The formulas follow the [NIST beta integral](https://dlmf.nist.gov/5.12.E1) and [log-gamma expansion](https://dlmf.nist.gov/5.11.E1).

Verification passed all 273 tests and `npm run check`. New checks cover the analytical variance, exact Beta normalizers, numerical integration, finite SVG coordinates and plot fallback. Chrome verified both refinements with keyboard input, light and dark themes, 320/390/768/1440 px viewports and native 200% zoom.

URLs after publication:

- Submission: `https://alopes0905.github.io/statistics-msc/homework-7/`
- Exercise 1: `https://alopes0905.github.io/statistics-msc/homework-7/exercise-1/`
- Exercise 2: `https://alopes0905.github.io/statistics-msc/homework-7/exercise-2/`

## Homework 8 — Correlation and linear regression

The report derives population covariance and sample Pearson r, then solves both ordinary least-squares problems using derivatives, the normal equations and a completed square. The same scatterplot displays both fits and the common centroid. Its residual selector shows vertical errors for Y on X or horizontal errors for X on Y.

The synthetic workload and alert pairs are (1,8), (2,6), (3,12), (4,10) and (5,14). The means are (3,10), the centered sums are Sxx = 10, Syy = 40 and Sxy = 16, and the sample covariance is 4. The coefficients give ŷ = 5.2 + 1.6x and x̂ = −1 + 0.4y. Their SSE values are 14.4 and 3.6. Both R² values and the slope product equal r² = 0.64. The square root of the product is |r|. The common slope sign recovers r = 0.8 for the default and r = −0.8 for the reflected preset.

The independence proof factors the joint law under finite second moments, yielding Cov(X,Y) = 0 and zero population correlation when both variances are positive. Equal masses on X = −2, −1, 0, 1, 2 with Y = X² give zero covariance despite dependence. The corresponding preset shows a quadratic pattern and horizontal and vertical fits.

Four presets reproduce [Anscombe’s original quartet](https://doi.org/10.1080/00031305.1973.10478966). The existing regression engine calculates the table and each Y-on-X line. All panels use X from 0 to 20 and Y from 0 to 14. Their nearly equal numerical summaries accompany different scatter patterns. Without the observation at (19, 12.50), Dataset IV has a constant predictor.

The JavaScript uses anchored, compensated two-pass moments. Both intercepts sum the anchor and mean-offset contributions separately. For X = 2⁴⁸ and 2⁴⁸ + 0.0625 with Y = 1 and 2, the Y-on-X intercept is −4503599627370495 and the slope is 16. The displayed equation uses round-trip anchors and offsets when the conventional equation or its rounded coefficients lose accuracy relative to the response spread. Residuals and fit quality use centered values before rounding predictions back to original units. Binary64 can still lose digits in products and conventional intercept evaluation, and it cannot represent every exact fitted value.

CSV accepts 2–1,000 pairs, up to 80,000 characters, with optional X,Y header. Nonzero magnitudes must fall between 10⁻¹² and 10¹⁵. Constant predictors leave coefficients non-identifiable, although the fitted response mean and SSE at the observed predictor value are available. Correlation is undefined if either variable is constant, and R² is undefined if the response is constant.

`npm run check` passes, and all 300 tests pass on Node.js 22 and 24. Checks include exact large-offset predictions, independently calculated Anscombe statistics, degenerate datasets, signed correlation and plot geometry. Chrome verified the homepage and report at 320/390/768/1440 px, at native 200% zoom and in both themes. Browser checks covered keyboard navigation, all presets, custom and invalid input, both residual directions, the anchored equations, the quartet and the source excerpts.

Intended submission URL after publication: `https://alopes0905.github.io/statistics-msc/homework-8/`.

## Homework 9 — Poisson processes, quadratic regression and inequalities

Exercise 1 uses independent Poisson increments to derive the conditional order-statistic law and the joint density of the first arrivals. A unit-Jacobian transformation proves that the waits are iid Exponential(λ). Differentiating the Poisson tail gives the Gamma/Erlang law for the kth arrival.

A worker runs both constructions from separate segments of the seeded Park–Miller stream. Method A samples exponential gaps by inverse transform. Method B uses Knuth’s Poisson(1) counts in blocks of width 1/λ, then sorts the uniform positions within each block. It generates every position in the final block before retaining the first K arrivals. Neither construction uses a fixed observation horizon. The default is λ = 2, M = 5,000, K = 20, k = 5 and seed 2026. A selector switches methods while retaining common plot scales and histogram bins. Normalized histograms, empirical CDFs, means, sample variances and descriptive Kolmogorov–Smirnov distances use the full samples. The Erlang density uses logs and the CDF uses positive Poisson tail sums with a common reference mass.

Exercise 2 derives all three normal equations and fits the two directions separately using anchored moments, normalized predictors and Householder QR. It verifies SST = SSR + SSE, the increase over linear R², and R² = Corr(response, fitted response)² where defined. In the full-rank model, quadratic R² equals Pearson r² exactly when the response is orthogonal to the part of the quadratic predictor outside the linear model. The same CSV limits as Homework 8 apply. The report distinguishes constant and redundant predictors from numerical rank loss and displays normalized equations when conventional coefficients are unreliable.

Supplement 1.B proves Cauchy–Schwarz with its equality case, bounds Pearson’s r and proves Hölder’s inequality via Young’s inequality.

`npm run check` passes. All 330 tests pass on Node.js 22 and 24, including 30 Homework 9 tests. Chrome passed 60 local layout checks covering the homepage, all four Homework 9 pages and both simulation views at 320/390/768/1440 px, native 200% zoom and both themes. Browser checks also covered keyboard navigation, path-length validation, worker cancellation and repeatability, regression edge cases and executed-source excerpts.

Intended submission URL after publication: `https://alopes0905.github.io/statistics-msc/homework-9/`.

## Homework 10 — Stochastic processes, Poisson limits and probability inequalities

Exercise 1 derives the exact GBM transition by applying Itô’s formula to log S and the exact OU transition by an integrating factor and Itô isometry. It compares simulated paths, expectations, and sample variances, and distinguishes the invariant OU law from the behavior of individual paths. A worker uses Box–Muller normals from non-overlapping seeded Park–Miller segments and updates Welford moments across the full ensembles. The default uses T = 5, 250 steps, 2,000 paths per process and seed 2026. Bounds are T from 0.01 to 10, 1–250 steps, 2–5,000 paths and at most 1,000,000 updates per process. GBM allows S₀ in [0.01,100], μ in [−1,1] and σ in [0,1]. OU allows X₀ and θ in [−100,100], κ in [10⁻⁸,20] and η in [0,5]. The plotted paths sample an exact transition on the observation grid under ideal draws and arithmetic. Connecting lines and finite-ensemble estimates are numerical illustrations.

Exercise 2 proves the joint multinomial limit for λᵢ/n rare-event probabilities and a residual category. The limiting PMF factorizes into independent Poisson masses. The marginal binomial and aggregate limits follow as special cases. The experiment keeps rates fixed across trial counts and uses stable log probabilities, discrete plots and the marginal total variation distance. The distance includes all binomial counts through n and adds the positive Poisson tail with a geometric remainder bound. The chart separately reports probability outside its displayed support.

Exercise 3 gives indicator, sum and integral proofs of Markov’s inequality, derives Chebyshev’s inequality and its continuous form, and verifies sharpness using finite-support examples. It compares standard normal tails with Chebyshev’s bounds and derives the finite-variance weak law from the variance of the sample mean.

`npm run check` passes. All 352 tests pass on Node.js 22 and 24, including 22 Homework 10 tests. Chrome passed 50 local layout checks across the homepage and Homework 10 pages at 320/390/768/1440 px, native 200% zoom and both themes. Interaction checks covered seed and parameter changes, zero diffusion, negative OU states, worker cancellation, marginal category switching, zero rates, the probability boundary and executed-source excerpts.

Intended submission URL after publication: `https://alopes0905.github.io/statistics-msc/homework-10/`.

## Academic constraints

- Use modern standard JavaScript with ES modules; modules are strict by specification. Prefer `const`, use `let` when needed, and never use `var`.
- Implement statistical algorithms from scratch, with general inputs and independent mathematical reasoning. Do not use third-party statistical, numerical, or visualization libraries.
- Do not use Python, R, MATLAB, SAS, or other external languages to implement or generate statistical solutions.
- Show and explain important implementation code directly on each homework page.
- Quote accurately and attribute sources. Follow the professor’s academic-integrity requirements and independently explain all submitted work.

Assessment consists of weekly homework and a final written project/thesis. An oral exam is generally required for requested grades above 27/30 and may also be required at the professor’s discretion. Late homework incurs a one-point penalty. Homework URLs are submitted in the Excel spreadsheet provided by the professor. Confirm assignment-specific directions against the actual brief.

## Technology and structure

The website is static HTML5, CSS3, and vanilla JavaScript. It uses system fonts, native browser APIs, and no external runtime resources. Future graphs must use native SVG or Canvas. Development and testing use Node.js built-ins, with no dependencies, installation, framework, bundler, or build step.

Shared CSS custom properties define colors, typography, spacing, borders, radii, shadows, and container widths. The two layout breakpoints, `56rem` and `40rem`, use literal media-query values because native CSS custom properties cannot define media-query thresholds. Light/dark appearance follows the operating system; reduced motion and print layouts are supported.

```text
docs/                         GitHub Pages publishing directory
  .nojekyll                   Disable Jekyll processing
  index.html                  Course landing page and homework list
  assets/
    favicon.svg               Local site icon
    css/main.css              Shared design system, themes, code blocks
    css/home.css              Minimal homepage layout
    js/site.js                Shared progressive enhancement
    js/code-viewer.js         Source extraction, loading, and copying
  homework-01/                Homework 1.1; legacy published path
    index.html                Elliptic-curve report and interactive demonstration
    style.css                 Assignment layout, tables, and discrete SVG styling
    js/statistics.js           Pure field, point, and statistical algorithms
    js/app.js                  Input validation, DOM rendering, and step controls
  homework-02/                Homework 1.2; legacy published path
    index.html                Mnemonic-to-address report and two statistical demos
    style.css                 Assignment presentation
    js/statistics.js           BIP-39 layouts and EIP-55 character counts
    js/app.js                  Selector handling and results
  homework-2/                 Actual Homework 2
    index.html                Four-section report and interactive demonstrations
    style.css                 Scoped layout, inputs, tables, and outputs
    js/ecc.js                  BigInt secp256k1 and restricted-key enumeration
    js/hybrid.js               ECDH/HKDF/AES-GCM and recovered-key decryption
    js/caesar.js               Validated ASCII Caesar encryption/decryption
    js/cryptanalysis.js        Corpus counts, chi-square ranking, length experiments
    js/experiment-worker.js    Background execution of the six experiment lengths
    js/app.js                  DOM controls and results; no private-key attack shortcut
    data/alice.txt             Training text with original publisher notices
    data/looking-glass.txt     Separate evaluation text with original notices
    data/README.md             Provenance, rights, checksums, and sampling method
  homework-3/                 Stochastic penetration models, LLN and CLT
    index.html                Four-section academic report and controls
    style.css                 Scoped report layout and accessible SVG styling
    js/simulation.js          Seeded streams and shared attacker prefixes
    js/statistics.js          Exact moments, sample statistics, histograms, LLN/CLT
    js/charts.js              Native SVG plots with density-scaled comparisons
    js/app.js                 DOM rendering, input validation, and worker lifecycle
    js/simulation-worker.js   Bounded background simulation
  homework-4/                 One submission landing page, two exercise reports
    index.html                Exercise cards; one card on the course homepage
    style.css                 Shared, scoped Homework 4 presentation
    shared/welford.js          Validated three-line online accumulator
    exercise-1/index.html     Derivation and worked running-statistics table
    exercise-1/js/app.js      Small finite-number example and DOM rendering
    exercise-2/index.html     Sampling experiment and inferential interpretation
    exercise-2/js/            Simulation, theory, SVG charts, worker and UI
  homework-5/                 Two-exercise integration and normal-CDF submission
    index.html                Exercise cards; one card on the course homepage
    style.css                 Scoped Homework 5 presentation
    shared/                   Compensated sums, timings, SVG axes and worker UI
    exercise-1/index.html     Integration principles and preimage derivations
    exercise-1/js/            Functions, domain/range rules, experiments, charts and UI
    exercise-2/index.html     CDF theory, numerical methods and reference comparisons
    exercise-2/js/            Original CDF algorithms, quadrature, experiments and UI
    data/normal-reference.js  Separate high-precision/NIST comparison data
    data/README.md            Sources, precision and independent reproduction
  homework-6/                 Single report: categorical independence and chi-square
    index.html                Four sections, editable CSV, tables and interpretation
    style.css                 Scoped report and conditional-proportions chart styles
    js/dataset.js             Strict CSV parsing, bounds and contingency construction
    js/statistics.js          Frequencies, Pearson statistic, diagnostics and interpretation
    js/chi-square.js          Gamma survival probability and log-gamma normalization
    js/charts.js              Accessible native SVG conditional-proportions chart
    js/app.js                 Safe DOM rendering, alpha changes and stale clearing
  homework-7/                 Convergence modes and Bayesian inference
    index.html                Landing page with two exercise links
    style.css                 Scoped report and chart layout
    shared/                   Native SVG charts and presentation helpers
    exercise-1/               Convergence, seeded prefix simulation and worker
    exercise-2/               Bayesian report, alert and Beta update modules
  homework-8/                 Correlation, directional OLS and independence
    index.html                Report and paired CSV analysis
    style.css                 Scoped report layout and scatterplot styles
    js/                       CSV validation, centered regression, SVG and controls
templates/homework/           Unpublished reusable assignment template
  index.html                  Academic structure and example form
  style.css                   Assignment presentation
  js/statistics.js            Empty module for future pure algorithms
  js/app.js                   Template input validation and UI
tests/                        Native tests, including homeworks 1.1, 1.2 and 2–8
tools/
  dev-server.js               Loopback static server and template preview
  check.js                    Syntax, links, assets, and structural checks
.github/workflows/ci.yml       Checks and tests; no deployment
package.json                  Native tooling commands; no dependencies
```

## Local development

Use a supported **Node.js 22 or 24 LTS** runtime and its bundled npm. CI exercises both lines. No `npm install` is required. Open a terminal in this repository:

```sh
npm run dev
```

Open the printed URL, normally `http://127.0.0.1:4173/`. The server binds only to `127.0.0.1` and serves `docs/`. Stop it with Ctrl+C. It serves appropriate MIME types, handles GET/HEAD and missing files, rejects traversal and escaping symlinks, and avoids browser caching during development. Open pages over HTTP; opening HTML as `file://` does not support this module/fetch workflow reliably.

To exercise the GitHub Pages project subpath:

```sh
npm run dev -- --base-path /statistics-msc/
```

To inspect the unpublished template without putting it in `docs/`:

```sh
npm run dev -- --template --base-path /statistics-msc/
```

Open the printed template URL, normally `http://127.0.0.1:4173/statistics-msc/homework-template/`. This mode stages a temporary snapshot of the site and template, then removes it when the server stops. **Restart it after editing files.** Normal development serves live files. Use `--port 4174` if the default port is occupied.

## Verification

```sh
npm run check
npm test
```

`check` checks JavaScript syntax, relative local links and fragments, stylesheet/script references, CSS URLs, module imports, source region names, selected semantic/labeling invariants, and absence of package dependencies. It resolves the template as if copied to `docs/homework-NN/`, under a simulated project subpath. It also flags selected prohibited JavaScript patterns. Its small HTML scanner and pattern checks are **not a complete HTML validator, linter, or security audit**; they complement review and browser checks.

`test` uses `node:test` and `node:assert/strict`. It covers source extraction and fetch failures, template input validation, damaged project fixtures, actual HTTP serving, MIME types, copied-template paths, redirects, traversal, and escaping symlinks. Homework 1.1 adds independent mathematical and statistical acceptance tests, all toy-group associativity cases, generalization to a second curve, and strict private-scalar input tests. HTTP tests need permission to open temporary loopback ports. A restricted execution sandbox may require approval; tests must not be skipped to claim a passing result.

The CI workflow runs these same commands on pushes to `main` and pull requests targeting `main`, using official [checkout](https://github.com/actions/checkout) and [setup-node](https://github.com/actions/setup-node) actions with read-only repository permission. It installs nothing, requires no secrets, and does not deploy. If the default branch changes, update both branch filters and the Pages source.

### Foundation verification record

- `npm run check` passed; `npm test` passed all 26 tests on Node.js 22.22.2.
- Local headless Chrome checked both pages at 320, 390, 768, and 1440 CSS pixels without page overflow. Desktop, mobile, and dark-theme screenshots were inspected.
- Browser checks exercised source loading and missing-file feedback, valid/invalid input feedback, result clearing/reset, the copy handler with a test clipboard, actual text-selection fallback, dark mode, reduced motion, and keyboard skip-link focus. No uncaught page exceptions or external page requests were observed.
- Native clipboard permission, screen-reader output, Safari/Firefox, and 200% zoom still need manual verification. Local automated checks used Node.js 22.22.2; the GitHub Actions workflow checks Node.js 22 and 24 after each push. Review its result in the repository’s Actions tab. Pages publication and the public URLs must be verified after manual configuration.

This records the earlier foundation review. Assignment-specific verification is recorded separately below.

### Homework 1.1 verification record

- `npm run check` passed: 3 pages including the virtual template, 14 resources, and 13 JavaScript syntax checks. `npm test` passed all 46 tests on Node.js 22.22.2: 26 existing tests and 20 Homework 1.1 tests.
- Mathematical tests check the supplied sequence through 10G, all 18 group elements, closure/commutativity/associativity, exceptional additions, orders 2/3/6/9/18, a second curve over F₅, and arithmetic at the supported p = 997 boundary. Statistical and input tests cover exact domains, frequencies, bits, distances, correlation, and degenerate cases.
- Local headless Chrome checked landing/homework layouts at 320, 390, 768, and 1440 CSS pixels with no page overflow. It exercised all 17 bases and all 165 valid base/scalar combinations, explicit scalar resets, invalid-input feedback, full-cycle stepping through O, four source excerpts, expandable tables/code, anchor navigation, keyboard controls, dark mode, reduced motion, print controls, and the no-JavaScript fallback. No uncaught exceptions, console errors, failed resources, or external page requests were observed. Desktop/mobile/light/dark screenshots were inspected.
- Copying was checked with a test clipboard and actual text-selection fallback. Native clipboard permission, screen-reader output, Safari/Firefox, and actual 200% browser zoom remain manual checks; automated narrow-viewport reflow is only an approximation of zoom. Verify the deployed homework URL after publication and follow the professor’s submission rules.

The pure core supports nonsingular small prime fields with 5 ≤ p ≤ 997 and nonnegative scalars up to 10,000. It is educational Number arithmetic with repeated addition, not production cryptography. Statistical conclusions describe the enumerated subgroup and encoding; they do not establish randomness or security.

### Homework 2 verification record

- `npm run check` passed: 5 pages including the virtual template, 30 resources, and 23 JavaScript syntax checks. `npm test` passed all 107 tests (65 existing plus 42 new Homework 2 tests), with no skips.
- Independent Node/OpenSSL checks cover secp256k1 multiples, ECDH symmetry, and an exact deterministic hybrid payload using native HKDF and AES-GCM. Additional cases cover nG = O, malformed points/scalars/payloads, wrong keys, authentication failure, fresh randomness, empty/Unicode/bounded inputs, and missing Web Crypto.
- Statistical tests check hand-calculated counts and scores, all Caesar shifts, numerical ties, real held-out recovery, corpus checksums, independent histogram scoring of the measured results, and reproducibility. Search tests cover d = 1, 37, 256, and 4,096, unsuccessful bounded searches, and actual decryption from public information alone.
- Integration checks retain both legacy page paths, all three homepage links, real source excerpts, local corpus loading, and serving beneath the GitHub Pages project subpath. Existing mathematical modules and tests remain unchanged; the old homepage-link assertion now includes the third assignment.
- Local Chrome checked Homework 2 at 320, 390, 768, 1,024, 1,440, and 1,920 CSS pixels in light/dark themes, both initially and with results/details expanded. No page-wide overflow occurred. Desktop/mobile and native 200% zoom screenshots were inspected; zoom was confirmed by a 1,440-pixel window, 720 CSS-pixel viewport, and device pixel ratio 2.
- Browser checks exercised both ciphers, fresh encryption, exact Unicode/empty/leading-U+FEFF recovery, invalid inputs, key changes, both attacks, all 3,120 worker trials, four source excerpts, sidebar links, keyboard skip navigation, and missing-Web-Crypto/no-JavaScript behavior. Both legacy homework controls and homepage navigation still work. Normal loading produced no uncaught exceptions, console errors, failed resources, or external runtime requests.
- Both existing published homework URLs returned HTTP 200 on 15 October 2026. Homework 2’s own published URL was subsequently verified with HTTP 200 and the expected report content on 23 October 2026. This review used Chrome, not Safari or Firefox; screen-reader behavior and native clipboard permissions were not tested in this run.

### Homework 3 verification record

- `npm run check` passed: 6 pages including the virtual template, 37 resources, and 29 JavaScript syntax checks. `npm test` passed all 133 tests: 107 existing and 26 new Homework 3 tests, without skips.
- Numerical checks compare Park–Miller output with the published 10,000-step vector and an independent BigInt recurrence, verify stream separation and prefix reuse, and check hand-worked scores, exact moments, two-pass variance calculations, strict LLN boundaries, histogram area, lattice parity, aggregation, and reference normal PDF/CDF values. Both largest supported model runs (2,000,000 increments each) completed successfully.
- With m = 1,000, seed = 2026, and epsilon = 0.1, Rademacher empirical deviation probabilities were 0.757, 0.489, 0.283, 0.024, 0.001, 0 for n = 10, 50, 100, 500, 1,000, 2,000. Bernoulli(p = 0.35) gave 0.527, 0.154, 0.023, 0, 0, 0. Zero here is an observed fraction, not a claim that the true event is impossible.
- Rademacher descriptive CDF distances for n = 10, 100, 1,000 were 0.1330, 0.0457, 0.0638. The nonmonotonicity is retained and explained. The normalized sample variances were 0.966445, 0.963914, 1.03378, against theoretical variance 1.
- Local Chrome checked 320, 390, 768, 1,024, 1,440, and 1,920 CSS pixels in light/dark themes, expanded source/tables, and native 200% browser zoom (1,440-pixel window, 720 CSS-pixel viewport, device pixel ratio 2). Desktop, mobile, and zoom screenshots were inspected; no page-wide overflow was observed.
- Browser flows exercised both models, p = 0/0.35/1, model switching, m/n/epsilon changes, seed reproduction, all trajectory metrics and distributions, cancellation, stale-job protection, invalid inputs, unavailable-worker feedback, four real excerpts, keyboard skip navigation, sidebar/homepage navigation, no-JavaScript content, and the previous three assignments. Normal loading produced no console errors, uncaught exceptions, failed resources, or external runtime requests. The default Chrome run completed in about 122 ms on the development machine; performance depends on the device.
- All existing homework files and shared assets remain unchanged. Two old homepage-link assertions were updated only to include the fourth card. Safari/Firefox, screen-reader output, and native clipboard permissions were not tested in this run. Homework 3 still needs publication and verification at its deployed URL.

### Homework 4 verification record

- `npm run check` passed: 9 pages including the virtual template, 48 resources and 37 JavaScript syntax checks. `npm test` passed all 174 tests (142 existing and 32 new), with no skips.
- Independent two-pass calculations verify every worked prefix, large-offset stability and the actual hacker estimates. Exhaustive enumeration of all 121 n = 2 samples and 1,331 n = 3 samples verifies both unbiased targets and the exact fourth-moment variability formula. Tests also cover stream allocation, path-prefix reuse, n/m/seed boundaries and histogram counts.
- Local headless Chrome checked the homepage, Homework 4 landing page and both exercises at 320, 390, 768 and 1,440 CSS pixels in light/dark themes without page overflow. Native 200% browser zoom was verified in both themes (1,440-pixel window, 720 CSS-pixel viewport, device pixel ratio 2). Desktop, mobile and zoom screenshots were inspected.
- Browser checks exercised the exercise links, source excerpts, worked examples, validation, both trajectory modes, histogram n selection, seed reruns, m/n changes, cancellation and stale-result clearing. Plot markers match the full-precision simulation output; histogram counts sum to m. All four earlier homework pages also loaded without page overflow. No page exceptions, console errors, failed resources or external runtime requests occurred. Only earlier homepage-navigation expectations changed in existing tests.
- This verification used Chrome; Safari/Firefox, screen-reader output and native clipboard permission were not tested in this run. Homework 4 has not been deployed; its public URL still needs verification after publication.


### Homework 5 verification record

- `npm run check` passed: 12 pages including the virtual template, 69 resources and 54 JavaScript syntax checks. `npm test` passed all 220 tests (174 existing, 46 new), without skips.
- Independent cases check actual domain nodes/widths, analytical and numerically inverted preimages, range enclosures and counts, strict step boundaries, sinc roots and work, singular cutoff/tail accounting, exact rational reduction and symbolic pathological families. Quadrature tests check cubic Simpson exactness and all monomials through degree 63 for the generated 32-point Gauss rule.
- CDF tests use separate high-precision references and relative tolerances that reject zero at −8 and −10. Additional checks cover erf coefficients/stopping, branch transitions, symmetry, monotonicity, derivatives, truncation bounds, 64-node refinement, saturation and the unrepaired baseline limitations. An independent 1,001-point high-precision check across [−10,10] found maximum relative small-tail error about 1.3e−14.
- Local headless Chrome checked the homepage, Homework 5 landing and both exercises at 320, 390, 768 and 1,440 CSS pixels in light/dark themes, without page overflow. Native 200% zoom passed in both themes (1,440-pixel window, 720 CSS-pixel viewport, device pixel ratio 2). Desktop, mobile and zoom screenshots were inspected.
- Browser checks exercised all seven functions, preimage/cost tables, partition/rule/cutoff changes, singular and pathological cases, zero-error plots, CDF central/extreme inputs, independent-reference and unreferenced-input feedback, repeatability excluding timings, cancellation/stale results, source excerpts, navigation and keyboard skip-link operation. Unavailable-worker and no-JavaScript behavior were checked. All five earlier homeworks, including both Homework 4 exercises, also loaded. No uncaught exceptions, console errors, failed resources or external runtime requests occurred.
- This review used Chrome. Safari/Firefox, screen-reader output and native clipboard permissions were not tested in this run. Homework 5’s public URL needs verification after deployment. Homeworks 3 and 4 returned HTTP 200 with their expected content on 9 November 2026, superseding the earlier publication-pending wording in their historical records above.

## Add a homework after its release

1. Read the professor’s actual brief and identify its mathematical requirements. Start a local branch if useful.
2. Copy the template into the next assignment directory. Confirm that the target does not already exist before copying:

   ```sh
   cp -R templates/homework docs/homework-NN
   ```

3. Replace the homework number, title, metadata, breadcrumb, summary, all bracketed placeholders, source labels, and footer. Fill in the actual statement, objectives, reasoning, assumptions, formulas, algorithm explanation, verification, interpretation, limitations, and references. Remove the unpublished notice and `noindex` metadata only when the assignment is ready to publish. Remove the template-only input example and replace it with the actual demonstration.
4. Implement pure mathematical functions in `docs/homework-NN/js/statistics.js`. Keep DOM access, input controls, event handlers, rendering, and graphs in `js/app.js`. Import the required functions there using relative ES module paths.
5. Create `tests/homework-NN.test.js`, importing the pure functions directly. Run checks and tests, then inspect the actual assignment in the browser.
6. Append a real homework card in `docs/index.html`, using the pattern below. Link assignments only when they are ready.
7. Review, commit, and push when you choose to publish. Do not push an unfinished template into the branch serving Pages: branch publication includes everything in `docs/`, even if it is not linked from the landing page.

Replace `NN` with the actual course assignment identifier and choose an unused path. The legacy `homework-01` and `homework-02` directories already serve Homework 1.1 and 1.2; actual Homework 2 uses `homework-2`. Shared resource links in the template already work at that depth; no username or domain needs editing.

### Mathematical module contracts

For each future export, document accepted input types, required assumptions, output shape, validation behavior, invalid and degenerate cases, and precision considerations. Avoid DOM access, global mutable state, hardcoded exercise data, and hidden rounding. Return consistent results; distinguish presentation formatting from mathematical computation. Add abstractions only when actual assignments justify them.

Use semantic HTML for simple notation and native MathML for structured formulas. Define symbols in nearby prose. Check formula rendering in the browsers used for submission. Use SVG or Canvas for charts, with text descriptions and accessible result/table equivalents; Canvas pixels alone are not accessible.

### Display the actual implementation

Reserve standalone marker lines in the source file:

```js
// #region descriptive-name
// Place the actual implementation here, with a clear function contract.
// #endregion descriptive-name
```

Region names start with a letter and contain letters, digits, underscores, or hyphens. Every opening marker needs a matching named closing marker. Regions must not nest or repeat. Marker lines are reserved: do not embed them inside multiline strings or comments. Formatting is preserved, with line endings normalized to LF.

Reuse the template’s source block. Set `data-source="./js/statistics.js"` and `data-region="descriptive-name"`, update its visible label and caption, and keep the direct source-file link. Add a nearby explanation connecting the code to the mathematics. Multiple separately labelled source blocks are supported.

The viewer loads relative files from the same HTTP(S) origin, refuses redirects, extracts the named region deterministically, and uses `textContent`. It never evaluates source. Missing, duplicate, or malformed markers and loading failures have explicit feedback. The copy button uses the Clipboard API; when access is unavailable, it selects the code for manual copying. Without JavaScript, the direct source link remains usable. Do not maintain a second handwritten copy of the implementation in HTML.

### Write homework tests

Use `tests/homework-NN.test.js` with imports from `node:test`, `node:assert/strict`, and that assignment’s `statistics.js`. The native runner discovers these files through `npm test`.

Derive expected values independently of the implementation. Cover known mathematical results, invalid inputs, boundary and degenerate cases, numerical precision, relevant invariants, generalization to different inputs, and regressions. Justify tolerances from the algorithm’s numerical behavior; do not compare floating-point results through arbitrary rounding. The webpage’s verification section must report the cases and outcomes actually checked. Prompt 0 intentionally contains no mathematical test results.

### Link the completed homework

Add one card per completed homework inside the homepage’s `.homework-list`. A homework with multiple exercises links to its own landing page, which contains one card per exercise:

```html
<a class="homework-card" href="./homework-01/">
  <h3>Homework 1.1</h3>
  <p>[Actual assigned title]</p>
  <span class="homework-arrow" aria-hidden="true">→</span>
</a>
```

This is a documentation pattern, not an assignment. Replace its bracketed content before use. Do not add fabricated titles, deadlines, grades, or results. Keep paths relative: `./homework-01/` on the landing page and `../` back from an assignment. Domain-root paths such as `/assets/` break project sites.

## Configure GitHub Pages manually

The site is configured through GitHub Pages to publish `docs/` from `main`. Pushing changes to that branch triggers publication. The following settings describe the existing branch-based setup or future reconfiguration.

In the repository on GitHub:

1. **Settings → Pages**.
2. Under **Build and deployment**, set **Source → Deploy from a branch**.
3. Set **Branch → main** (or the actual default branch).
4. Set **Folder → /docs**.
5. Select **Save**.
6. Wait for the Pages build/deployment to succeed and use the URL displayed by GitHub. Check the Actions page if publication fails.

These steps follow the official [GitHub Pages publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Pages availability for private repositories depends on the account plan; consult those settings rather than assuming access. No custom deployment workflow is needed.

The project site address is:

```text
https://alopes0905.github.io/statistics-msc/
```

Homework 1.1’s URL is:

```text
https://alopes0905.github.io/statistics-msc/homework-01/
```

Use the actual URL shown in Pages settings if a custom domain or another configuration changes it. Subsequent pushes to the selected Pages branch publish changes in `docs/`. The check/test workflow does not gate or perform that branch-based deployment, so run both commands before pushing.

### Verify the published submission

Open the individual assignment URL directly in a fresh browser session. Confirm HTTPS, correct title/content, working navigation and assets, readable formulas, source excerpts and copying, invalid-input feedback, valid results, and accessible chart/table alternatives. Check the browser console and network panel for errors or unexpected external requests. Verify on a narrow phone-sized viewport, at 200% zoom, with keyboard navigation, and in light/dark modes. Test with reduced motion and inspect the page without JavaScript: prose and direct source links should remain readable. Only then enter the individual homework URL in the professor’s Excel sheet before the deadline.

## Sources and submission checklist

Cite claims near their explanation. Give author, title, publication date or version, relevant page/section, and a working URL where available in the references. Clearly mark quotations; distinguish the assignment’s derivation, implementation, and interpretation from external material. Record only sources actually used.

- [ ] Correct mathematical results and a clear derivation with explicit assumptions.
- [ ] Original, general JavaScript algorithms with deliberate invalid/degenerate behavior.
- [ ] Meaningful tests pass; precision and limitations are explained.
- [ ] Responsive webpage works from its direct URL with accessible controls and results.
- [ ] Important source excerpts match the implementation and are explained on the page.
- [ ] Quotations and sources are accurately attributed.
- [ ] Pages deployment succeeded and the published homework was verified.
- [ ] Correct individual URL entered in the professor’s spreadsheet before the deadline.
- [ ] You can independently explain every submitted method and line of important code.
