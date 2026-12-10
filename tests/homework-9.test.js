import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { scanHTML, resolveLocalReference } from '../tools/check.js';
import { extractCodeRegion } from '../docs/assets/js/code-viewer.js';
import { exponentialPDF, exponentialCDF, erlangPDF, erlangCDF, theoreticalMoments } from '../docs/homework-9/exercise-1/js/distributions.js';
import { blockTrajectory, compareSample, DEFAULTS, empiricalCDF, histogram, runComparison, runSimulation, samplePoissonOne, simulate, simulateBlocks } from '../docs/homework-9/exercise-1/js/simulation.js';
import { distributionChart, trajectoryChart } from '../docs/homework-9/exercise-1/js/charts.js';
import { PRESETS, parsePairedCSV } from '../docs/homework-9/exercise-2/js/dataset.js';
import { analyzeRegression, fittedDeviation, predict } from '../docs/homework-9/exercise-2/js/regression.js';
import { regressionChart, regressionGeometry } from '../docs/homework-9/exercise-2/js/charts.js';

function close(actual, expected, tolerance = 2e-13) {
  assert.ok(Number.isFinite(actual), `Expected a finite value, got ${actual}.`);
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected} by more than ${tolerance}.`);
}
function closeArray(actual, expected, tolerance) {
  assert.equal(actual.length, expected.length);
  for (const [i, value] of actual.entries()) close(value, expected[i], tolerance);
}

test('HW9 exponential probabilities, density, boundaries and both theoretical moments', () => {
  close(exponentialPDF(0.5, 2), 0.7357588823428846);
  close(exponentialCDF(0.5, 2), 0.6321205588285577);
  close(exponentialCDF(1e-20, 2), 2e-20, 1e-35);
  for (const time of [-Infinity, -1, -Number.MIN_VALUE]) {
    assert.equal(exponentialPDF(time, 0.1), 0);
    assert.equal(exponentialCDF(time, 0.1), 0);
  }
  assert.equal(exponentialPDF(0, 3), 3);
  assert.equal(exponentialCDF(0, 3), 0);
  assert.equal(exponentialPDF(Infinity, 3), 0);
  assert.equal(exponentialCDF(Infinity, 3), 1);
  assert.deepEqual(theoreticalMoments(2), { mean: 0.5, variance: 0.25 });
  assert.deepEqual(theoreticalMoments(2, 5), { mean: 2.5, variance: 1.25 });
});

test('HW9 Erlang density and CDF agree with independent 180-digit decimal fixtures', () => {
  // Decimal exponentiation and the full finite incomplete-gamma sum, with 180 digits.
  for (const [t, rate, k, cdf, pdf] of [
    [1e-6, 2, 5, 2.6666622222260317e-31, 1.3333306666693333e-24],
    [0.2, 2, 20, 3.088176214056269e-27, 3.0294055513559246e-25],
    [2.5, 2, 5, 0.5595067149347876, 0.3509347395357014],
    [6, 2, 5, 0.992399609318933, 0.010617198946551146],
    [10, 2, 20, 0.52974273316076, 0.17767063478417044],
    [20, 2, 5, 0.99999999999949795356811709, 9.0631557446220565e-13],
    [52, 0.5, 20, 0.9031791502075174, 0.016095796221318896]
  ]) {
    close(erlangCDF(t, rate, k), cdf, 5e-14 * cdf);
    close(erlangPDF(t, rate, k), pdf, 5e-14 * pdf);
  }
  close(1 - erlangCDF(20, 2, 5), 5.02046431882911e-13, Number.EPSILON);
});

test('HW9 Erlang CDFs are bounded and nondecreasing across supported shapes and rates', () => {
  for (const rate of [0.1, 2, 10]) {
    for (let k = 1; k <= 20; k++) {
      let previous = 0;
      const times = [-Infinity, -1, 0, 1e-300, ...Array.from({ length: 700 }, (_, i) => (i + 1) / (5 * rate)), Number.MAX_VALUE, Infinity];
      for (const t of times) {
        const cdf = erlangCDF(t, rate, k);
        const pdf = erlangPDF(t, rate, k);
        assert.ok(cdf >= previous && cdf <= 1, `rate ${rate}, shape ${k}, time ${t}`);
        assert.ok(Number.isFinite(pdf) && pdf >= 0);
        if (k === 1) {
          assert.equal(cdf, exponentialCDF(t, rate));
          assert.equal(pdf, exponentialPDF(t, rate));
        }
        previous = cdf;
      }
    }
  }
  assert.equal(erlangPDF(0, 2, 5), 0);
  assert.equal(erlangCDF(0, 2, 5), 0);
  assert.equal(erlangCDF(Infinity, 2, 5), 1);
  // Probe at the scale of adjacent binary64 numbers around both endpoint
  // transitions and the center, where switching formulas can cause reversals.
  for (let k = 2; k <= 20; k++) {
    for (const center of [2 ** -56, k / 2, k, 2 * k, 128]) {
      let previous = 0;
      for (let i = -30; i <= 30; i++) {
        const cdf = erlangCDF(center + i * Number.EPSILON * center, 1, k);
        assert.ok(cdf >= previous, `shape ${k}, near ${center}`);
        previous = cdf;
      }
    }
  }
});

test('HW9 distribution and simulation domains reject invalid values', () => {
  for (const rate of [0, -1, 0.01, 11, Infinity, NaN, '2']) {
    assert.throws(() => exponentialCDF(1, rate), RangeError);
    assert.throws(() => erlangPDF(1, rate, 4), RangeError);
    assert.throws(() => simulate({ ...DEFAULTS, rate }), RangeError);
  }
  for (const index of [0, -1, 1.5, 21, null]) {
    assert.throws(() => erlangCDF(1, 2, index), RangeError);
    assert.throws(() => simulate({ ...DEFAULTS, index }), RangeError);
  }
  for (const patch of [{ count: 99 }, { count: 10001 }, { count: 100.5 }, { seed: 0 }, { seed: 2147483647 }]) {
    assert.throws(() => simulate({ ...DEFAULTS, ...patch }), RangeError);
  }
  assert.throws(() => exponentialPDF(NaN, 2), RangeError);
});

test('HW9 sampled paths agree with an independent BigInt recurrence and select only the fixed index', () => {
  const options = { ...DEFAULTS, count: 100, rate: 10, index: 20 };
  const actual = simulate(options);
  assert.deepEqual(actual, simulate(options));
  assert.notDeepEqual(actual, simulate({ ...options, seed: 1 }));
  let state = 2026n;
  const modulus = 2147483647n;
  for (let i = 0; i < options.count; i++) {
    let time = 0;
    let timeTolerance = 0;
    for (let j = 0; j < 20; j++) {
      state = (state * 16807n) % modulus;
      const gap = Number(modulus - state) / Number(modulus);
      const delay = Math.log(1 / gap) / options.rate;
      // The reference divides the integer complement directly. Rounding U first
      // can perturb log(1−U) by about ulp(U)/(1−U).
      const delayTolerance = 2 * Number.EPSILON / (gap * options.rate);
      const next = time + delay;
      assert.ok(next > time);
      time = next;
      timeTolerance += delayTolerance + 2 * Number.EPSILON * time;
      if (i < 3) {
        const path = actual.examples[i];
        close(path.waiting[j], delay, delayTolerance);
        close(path.arrivals[j], time, timeTolerance);
        assert.ok(path.waiting[j] > 0 && path.arrivals[j] > (path.arrivals[j - 1] ?? 0));
      }
      if (j === 19) {
        close(actual.waiting[i], delay, delayTolerance);
        close(actual.arrivals[i], time, timeTolerance);
      }
    }
  }
  assert.equal(actual.waiting.length, options.count);
  assert.equal(actual.arrivals.length, options.count);
  const first = simulate({ ...options, index: 1 });
  assert.deepEqual(first.waiting, first.arrivals);
  assert.deepEqual(first.examples, actual.examples);
});

test('HW9 maximum supported run remains finite and returns all selected observations', () => {
  for (const rate of [0.1, 10]) {
    const { waiting, arrivals } = runSimulation({ ...DEFAULTS, rate, count: 10000, index: 20, seed: 2147483646 });
    for (const summary of [waiting, arrivals]) {
      assert.equal(summary.count, 10000);
      assert.equal(summary.histogram.outside, 0);
      assert.ok(Number.isFinite(summary.variance) && summary.variance > 0);
      assert.ok(summary.distance >= 0 && summary.distance <= 1);
      const integral = summary.histogram.densities.reduce((a, b) => a + b, 0) * summary.histogram.width;
      close(integral, 1);
    }
  }
});

function fixtureUniform(seed) {
  let state = BigInt(seed);
  return () => {
    state = state * 16807n % 2147483647n;
    return Number(state) / 2147483647;
  };
}

test('HW9 Poisson(1) product sampling handles threshold and draw endpoints', () => {
  assert.equal(samplePoissonOne(() => 0.2), 0);
  assert.equal(samplePoissonOne(() => Math.exp(-1)), 0);
  assert.equal(samplePoissonOne(() => 0.5), 1);
  const draws = [1 - Number.EPSILON, 0.2];
  assert.equal(samplePoissonOne(() => draws.shift()), 1);
  for (const invalid of [0, 1, NaN, Infinity, -0.5]) {
    assert.throws(() => samplePoissonOne(() => invalid), /strictly between/);
  }
});

test('HW9 Poisson(1) sampler reproduces integer draws, moments and leading masses', () => {
  const n = 100000;
  const uniform = fixtureUniform(2026);
  const sample = Array.from({ length: n }, () => samplePoissonOne(uniform));
  const alternate = fixtureUniform(137);
  const repeat = fixtureUniform(2026);
  assert.deepEqual(sample.slice(0, 128), Array.from({ length: 128 }, () => samplePoissonOne(repeat)));
  assert.notDeepEqual(sample.slice(0, 128), Array.from({ length: 128 }, () => samplePoissonOne(alternate)));
  assert.ok(sample.every(count => Number.isInteger(count) && count >= 0));
  const mean = sample.reduce((sum, count) => sum + count, 0) / n;
  const variance = sample.reduce((sum, count) => sum + (count - mean) ** 2, 0) / (n - 1);
  close(mean, 1, 4 / Math.sqrt(n));
  close(variance, 1, 4 * Math.sqrt((4 - (n - 3) / (n - 1)) / n));
  for (const [k, probability] of [[0, Math.exp(-1)], [1, Math.exp(-1)], [2, Math.exp(-1) / 2]]) {
    const proportion = sample.filter(value => value === k).length / n;
    close(proportion, probability, 4 * Math.sqrt(probability * (1 - probability) / n));
  }
});

test('HW9 count blocks skip empty intervals and sort every position before retaining the final prefix', () => {
  const uniforms = [
    0.2,                         // Block 0: empty.
    0.9, 0.9, 0.4, 0.75, 0.25,  // Block 1: count 2, positions presented in descending order.
    0.9, 0.9, 0.9, 0.4, 0.9, 0.6, 0.1 // Block 2: count 3, keep the last-drawn position first.
  ];
  let draws = 0;
  const { arrivals, waiting } = blockTrajectory(() => uniforms[draws++], 2, 3);
  assert.equal(draws, uniforms.length);
  closeArray(arrivals, [0.625, 0.875, 1.05]);
  closeArray(waiting, [0.625, 0.25, 0.175]);
  const tied = [0.9, 0.9, 0.4, 0.25, 0.25];
  assert.throws(() => blockTrajectory(() => tied.shift(), 1, 2), /cannot be distinguished/);
});

test('HW9 count trajectories use their reserved stream, rate scaling and the selected prefix', () => {
  const options = { ...DEFAULTS, count: 100, length: 8, index: 4 };
  const actual = simulateBlocks(options);
  assert.deepEqual(actual, simulateBlocks(options));
  assert.notDeepEqual(actual, simulateBlocks({ ...options, seed: 2027 }));
  assert.notDeepEqual(actual, simulate(options));

  // Verify the starting state by advancing a separate generator the full jump.
  const reference = fixtureUniform(options.seed);
  for (let i = 0; i < 10000000; i++) reference();
  assert.deepEqual(actual.examples[0], blockTrajectory(reference, options.rate, options.length));

  for (const [index, path] of actual.examples.entries()) {
    assert.equal(path.arrivals.length, 8);
    assert.equal(path.waiting.length, 8);
    assert.equal(actual.arrivals[index], path.arrivals[3]);
    assert.equal(actual.waiting[index], path.waiting[3]);
    path.arrivals.forEach((time, j) => {
      assert.ok(time > (path.arrivals[j - 1] ?? 0));
      close(path.waiting[j], time - (path.arrivals[j - 1] ?? 0), 0);
    });
  }
  const rates = [0.1, 10].map(rate => simulateBlocks({ ...options, rate }));
  for (const key of ['waiting', 'arrivals']) closeArray(rates[0][key], rates[1][key].map(t => t * 100), 3e-13);
  const first = simulateBlocks({ ...options, index: 1 });
  assert.deepEqual(first.waiting, first.arrivals);
  assert.deepEqual(first.examples, actual.examples);
});

test('HW9 both simulations enforce the path-length and kth-arrival bounds', () => {
  for (const simulator of [simulate, simulateBlocks]) {
    for (const length of [0, 1.5, 21, NaN]) assert.throws(() => simulator({ ...DEFAULTS, length }), /per path/);
    assert.throws(() => simulator({ ...DEFAULTS, length: 3, index: 4 }), /must be at most K/);
    assert.throws(() => simulator({ ...DEFAULTS, rate: 0 }), /Rate/);
    const one = simulator({ ...DEFAULTS, count: 100, length: 1, index: 1 });
    assert.deepEqual(one.waiting, one.arrivals);
    assert.equal(one.examples[0].arrivals.length, 1);
  }
});

test('HW9 count construction matches the exponential and Erlang moments at the largest supported run', () => {
  const { exponential, blocks } = runComparison({ ...DEFAULTS, count: 10000, rate: 1.3, index: 20 });
  for (const [kind, shape] of [['waiting', 1], ['arrivals', 20]]) {
    const { count, variance, theory, mean, distance, histogram, maximum } = blocks[kind];
    assert.equal(count, 10000);
    assert.deepEqual(theory, exponential[kind].theory);
    assert.equal(maximum, exponential[kind].maximum);
    assert.equal(histogram.width, exponential[kind].histogram.width);
    for (const result of [blocks, exponential]) {
      assert.equal(result[kind].histogram.outside, 0);
      close(result[kind].histogram.densities.reduce((a, b) => a + b, 0) * histogram.width, 1);
    }
    const meanSE = Math.sqrt(theory.variance / count);
    const varianceSE = theory.variance * Math.sqrt(((3 + 6 / shape) - (count - 3) / (count - 1)) / count);
    close(mean, theory.mean, 4 * meanSE);
    close(variance, theory.variance, 4 * varianceSE);
    assert.ok(distance < Math.sqrt(Math.log(200) / (2 * count)));
  }
});

test('HW9 shared chart scales preserve Method A summaries and identical theoretical overlays', () => {
  const prior = runSimulation(DEFAULTS);
  const { exponential, blocks } = runComparison(DEFAULTS);
  for (const kind of ['waiting', 'arrivals']) {
    for (const field of ['mean', 'variance', 'distance', 'steps']) assert.deepEqual(exponential[kind][field], prior[kind][field]);
    const densityPeak = Math.max(...exponential[kind].histogram.densities, ...blocks[kind].histogram.densities);
    for (const mode of ['pdf', 'cdf']) {
      const a = distributionChart(kind, mode, exponential[kind], DEFAULTS.rate, DEFAULTS.index, { densityPeak, method: 'Method A' });
      const b = distributionChart(kind, mode, blocks[kind], DEFAULTS.rate, DEFAULTS.index, { densityPeak, method: 'Method B' });
      const path = /class="reference-line" d="([^"]+)"/;
      assert.equal(a.match(path)[1], b.match(path)[1]);
      assert.match(b, /aria-label="[^"]*Method B/);
      assert.notEqual(a.replaceAll('Method A', 'Method B'), b);
    }
  }
});

test('HW9 histogram integrates to the displayed fraction without renormalizing excluded values', () => {
  const sample = [0.5, 1, 1, 2, 4];
  assert.deepEqual(histogram(sample, 2, 2), { width: 1, outside: 1, densities: [1 / 5, 3 / 5] });
  assert.deepEqual(histogram(sample, 2, 4), { width: 2, outside: 0, densities: [0.3, 0.2] });
});

test('HW9 means, sample variance and right-continuous empirical CDF distance use the complete sample', () => {
  const sorted = [1, 1, 3, 3];
  assert.deepEqual(empiricalCDF(sorted), [
    { value: 1, before: 0, after: 0.5 },
    { value: 3, before: 0.5, after: 1 }
  ]);
  const summary = compareSample([3, 1, 3, 1], x => Math.max(0, Math.min(1, x / 5)), { mean: 2.5, variance: 25 / 12 });
  close(summary.mean, 2);
  close(summary.variance, 4 / 3);
  close(summary.meanError, 0.5);
  close(summary.varianceError, 0.75);
  close(summary.distance, 0.4); // The largest gap is after the jump at 3: 1 − 3/5.
});

test('HW9 default fixed-seed moments and CDFs fall within justified sampling tolerances', () => {
  const { waiting, arrivals } = runSimulation(DEFAULTS);
  close(waiting.mean, 0.511406310163917);
  close(arrivals.mean, 2.5303264598662634);
  for (const [summary, shape] of [[waiting, 1], [arrivals, DEFAULTS.index]]) {
    const { count, theory } = summary;
    const meanSE = Math.sqrt(theory.variance / count);
    const fourthMoment = (3 + 6 / shape) * theory.variance ** 2;
    const varianceSE = Math.sqrt((fourthMoment - ((count - 3) / (count - 1)) * theory.variance ** 2) / count);
    assert.ok(summary.meanError < 3 * meanSE);
    assert.ok(summary.varianceError < 3 * varianceSE);
    const dkw99 = Math.sqrt(Math.log(200) / (2 * count));
    assert.ok(summary.distance < dkw99);
  }
});

test('HW9 probability plots use actual paths, all jumps and both empirical views', () => {
  const result = runSimulation({ ...DEFAULTS, count: 100 });
  const paths = trajectoryChart(result.examples);
  const steps = [...paths.matchAll(/class="trajectory path-\d" d="([^"]+)"/g)].map(match => match[1]);
  assert.equal(steps.length, 3);
  assert.ok(steps.every(path => [...path.matchAll(/V/g)].length === 20 && path.endsWith('V30.00')));
  for (const kind of ['waiting', 'arrivals']) {
    const density = distributionChart(kind, 'pdf', result[kind], 2, 5);
    const cdf = distributionChart(kind, 'cdf', result[kind], 2, 5);
    assert.equal([...density.matchAll(/class="histogram-bar"/g)].length, 24);
    assert.match(cdf, /class="empirical-line" d="M[\d. ]+H[\d.]+V/);
    for (const svg of [paths, density, cdf]) {
      assert.match(svg, /role="img".*aria-label=/);
      assert.match(svg, /<desc>/);
      assert.doesNotMatch(svg, /NaN|Infinity/);
    }
  }
});

const preset = name => parsePairedCSV(PRESETS[name]);
const worked = () => analyzeRegression(preset('worked'));

test('HW9 worked forward fits satisfy hand-solved coefficients, residuals and squared sums', () => {
  const { yOnX, r, rSquared } = worked();
  const { linear, quadratic } = yOnX;
  closeArray(linear.conventional, [5, 1]);
  closeArray(quadratic.conventional, [3, 1, 1]);
  assert.deepEqual(quadratic.display, [3, 1, 1]);
  closeArray(preset('worked').map(([x]) => predict(quadratic, x)), [5, 3, 3, 5, 9]);
  closeArray(quadratic.residuals, [1, -2, 0, 2, -1]);
  closeArray([linear.sst, linear.sse, linear.ssr], [34, 24, 10]);
  closeArray([quadratic.sst, quadratic.sse, quadratic.ssr], [34, 10, 24]);
  closeArray([r, rSquared, linear.rSquared, quadratic.rSquared, yOnX.projection], [10 / Math.sqrt(340), 5 / 17, 5 / 17, 12 / 17, 7 / 17]);
  assert.ok(quadratic.scaledErrors.every(value => value <= quadratic.tolerance));
  close(quadratic.decompositionError, 0, quadratic.tolerance);
});

test('HW9 reverse worked fit agrees with exact rational solutions of independent normal equations', () => {
  const { xOnY } = worked();
  const { linear, quadratic } = xOnY;
  // Reverse design: Gram rows [5,25,159], [25,159,1099], [159,1099,7875]; RHS [0,10,104].
  closeArray(linear.conventional, [-25 / 17, 5 / 17]);
  closeArray(quadratic.conventional, [1709 / 4279, -4285 / 4279, 620 / 4279]);
  closeArray(preset('worked').map(([, y]) => predict(quadratic, y)), [-1681 / 4279, -1956 / 4279, -506 / 389, 2094 / 4279, 7109 / 4279]);
  closeArray([linear.sse, quadratic.sse, quadratic.ssr], [120 / 17, 21160 / 4279, 21630 / 4279]);
  close(quadratic.rSquared, 2163 / 4279);
  close(xOnY.projection, 2163 / 4279 - 5 / 17);
  assert.ok(quadratic.scaledErrors.every(value => value <= quadratic.tolerance));
});

test('HW9 perfect quadratic gives r = 0, forward R² = 1 and an undefined fitted correlation in reverse', () => {
  const result = analyzeRegression(preset('quadratic'));
  assert.equal(result.r, 0);
  assert.equal(result.yOnX.linear.rSquared, 0);
  assert.equal(result.yOnX.quadratic.rSquared, 1);
  assert.equal(result.xOnY.quadratic.rSquared, 0);
  assert.equal(result.xOnY.quadratic.fittedCorrelationSquared, null);
  assert.deepEqual(result.xOnY.quadratic.fitted, [0, 0, 0, 0, 0]);
  closeArray(result.yOnX.quadratic.conventional, [0, 0, 1]);
});

test('HW9 perfect and nonperfect linear equality are distinct examples', () => {
  const exact = analyzeRegression(preset('linear'));
  const imperfect = analyzeRegression(preset('equality'));
  for (const [result, r2, sse] of [[exact, 1, 0], [imperfect, 0.5, 10]]) {
    closeArray(result.yOnX.quadratic.conventional, [5, result === exact ? 2 : 1, 0]);
    closeArray([result.rSquared, result.yOnX.linear.rSquared, result.yOnX.quadratic.rSquared], [r2, r2, r2]);
    close(result.yOnX.projection, 0);
    close(result.yOnX.quadratic.sse, sse);
  }
  closeArray(imperfect.yOnX.quadratic.residuals, [1, -2, 0, 2, -1]);
});

test('HW9 Pearson baseline, extra projection, decomposition and fitted-response correlation agree independently', () => {
  for (const key of Object.keys(PRESETS)) {
    const result = analyzeRegression(preset(key));
    for (const { linear, quadratic, projection } of [result.yOnX, result.xOnY]) {
      close(linear.rSquared, result.rSquared, linear.tolerance);
      assert.ok(quadratic.rSquared + quadratic.tolerance >= linear.rSquared);
      close(quadratic.rSquared - result.rSquared, projection, quadratic.tolerance);
      close(quadratic.decompositionError, 0, quadratic.tolerance);
      if (quadratic.fittedCorrelationSquared !== null) close(quadratic.fittedCorrelationSquared, quadratic.rSquared, quadratic.tolerance);
    }
  }
});

test('HW9 rank one, true rank two, exactly identified quadratic and constant response are distinguished', () => {
  const constant = analyzeRegression([[2, 1], [2, 3], [2, 5]]);
  assert.equal(constant.r, null);
  assert.equal(constant.yOnX.status, 'constant');
  assert.equal(constant.yOnX.quadratic.conventional, null);
  assert.equal(constant.yOnX.quadratic.rSquared, 0);
  assert.equal(predict(constant.yOnX.quadratic, 2), 3);
  assert.equal(predict(constant.yOnX.quadratic, 3), null);
  assert.equal(constant.xOnY.quadratic.rSquared, null);
  assert.equal(constant.xOnY.quadratic.sse, 0);
  const redundant = analyzeRegression([[1, 3], [1, 5], [2, 8], [2, 10]]).yOnX;
  assert.equal(redundant.status, 'redundant');
  assert.equal(redundant.projection, null);
  closeArray(redundant.quadratic.fitted.map(v => v + 6.5), [4, 4, 9, 9]);
  close(redundant.quadratic.sse, 4);
  const interpolation = analyzeRegression([[0, 1], [1, 6], [2, 17]]).yOnX;
  assert.equal(interpolation.status, 'full');
  closeArray(interpolation.quadratic.conventional, [1, 2, 3]);
  close(interpolation.quadratic.sse, 0);
  assert.equal(interpolation.quadratic.rSquared, 1);
});

test('HW9 predictor translation and positive or negative rescaling preserve fitted values', () => {
  const original = preset('worked');
  for (const [shift, scale] of [[0, 3], [13, -2], [-(2 ** 48), 0.0625], [2 ** 48, -0.0625]]) {
    const points = original.map(([x, y]) => [shift + x * scale, y]);
    const result = analyzeRegression(points);
    close(result.r, Math.sign(scale) * 10 / Math.sqrt(340));
    const { quadratic } = result.yOnX;
    close(quadratic.rSquared, 12 / 17);
    closeArray(points.map(([x]) => predict(quadratic, x)), [5, 3, 3, 5, 9]);
    if (Math.abs(shift) > 1e14) assert.equal(quadratic.reliable, false);
  }
});

test('HW9 dual large offsets retain small residuals through the authoritative normalized model', () => {
  const a = 2 ** 48;
  const points = preset('worked').map(([x, y]) => [a + x * 0.0625, -a + y * 0.0625]);
  const fit = analyzeRegression(points).yOnX.quadratic;
  assert.equal(fit.reliable, false);
  closeArray(fit.residuals, [1, -2, 0, 2, -1].map(value => value * 0.0625));
  closeArray(points.map(([x]) => predict(fit, x)), [5, 3, 3, 5, 9].map(y => -a + y * 0.0625), 0);
  close(fit.sse, 10 * 0.0625 ** 2);
  close(fit.rSquared, 12 / 17);
  assert.throws(() => predict(fit, Infinity), RangeError);
});

test('HW9 numerically near-rank-deficient designs retain their linear model', () => {
  const result = analyzeRegression([[0, 0], [1e-12, 1], [1, 1]]);
  assert.equal(result.yOnX.distinct, 3);
  assert.equal(result.yOnX.status, 'ill-conditioned');
  assert.equal(result.yOnX.quadratic, null);
  close(result.yOnX.linear.rSquared, result.rSquared);
  const resolved = analyzeRegression([[0, 0], [1e-4, 1], [1, 1]]).yOnX;
  assert.equal(resolved.status, 'full');
  close(resolved.quadratic.rSquared, 1);
  closeArray([0, 1e-4, 1].map(x => predict(resolved.quadratic, x)), [0, 1, 1], 2e-11);
});

test('HW9 regression CSV accepts the established syntax and rejects malformed or unsafe rows', () => {
  assert.deepEqual(parsePairedCSV('X,Y\r\n-1.25,2e5\n-1.25,2e5\n3,4'), [[-1.25, 2e5], [-1.25, 2e5], [3, 4]]);
  for (const csv of ['X,Y\n0,0', '1,2,3\n2,3', '1,NaN\n2,3', '1,2e-999\n2,3', '1,2e16\n2,3']) {
    assert.throws(() => parsePairedCSV(csv), RangeError);
  }
  assert.throws(() => analyzeRegression([[1, 2], [Infinity, 3]]), RangeError);
});

test('HW9 chart curves use actual fits and reverse residuals are horizontal on X–Y axes', () => {
  const result = worked();
  for (const reversed of [false, true]) {
    const direction = reversed ? result.xOnY : result.yOnX;
    const geometry = regressionGeometry(result, reversed, true);
    for (const [fit, segments] of [[direction.linear, geometry.line], [direction.quadratic, geometry.curve]]) {
      const index = Number(reversed);
      const values = segments.map(point => point[index]);
      close(Math.min(...values), Math.min(...fit.predictor.deviations));
      close(Math.max(...values), Math.max(...fit.predictor.deviations));
      for (const point of segments) close(point[1 - index], fittedDeviation(fit, point[index]));
    }
    for (const [[point, fitted], i] of geometry.residuals.map((segment, i) => [segment, i])) {
      assert.equal(point[Number(reversed)], fitted[Number(reversed)]);
      close(fitted[Number(!reversed)], direction.quadratic.fitted[i]);
    }
    const svg = regressionChart(result, reversed, true);
    assert.match(svg, /class="reference-line"/);
    assert.match(svg, /class="empirical-line"/);
    assert.match(svg, reversed ? /Horizontal residuals/ : /Vertical residuals/);
    assert.doesNotMatch(svg, /NaN|Infinity/);
  }
});

test('HW9 degenerate and large-offset plots remain finite and expose relative axes', () => {
  const a = 2 ** 48;
  for (const points of [[[2, 2], [2, 2]], [[0, 0], [1e-12, 1], [1, 1]], [[a, -a], [a + 0.0625, -a + 0.0625], [a + 0.125, -a]]]) {
    const result = analyzeRegression(points);
    const svg = regressionChart(result, false, true);
    assert.match(svg, /role="img".*aria-label=/);
    assert.doesNotMatch(svg, /NaN|Infinity/);
    if (points[0][0] === a) assert.match(svg, /X − \(281474976710656\)/);
    else assert.doesNotMatch(svg, /class="empirical-line"/);
  }
});

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
test('HW9 landing, all three reports, relative routes and executed source regions resolve', async () => {
  const home = scanHTML(await read('docs/index.html'));
  const cards = home.filter(tag => tag.attributes.get('class') === 'homework-card');
  assert.equal(cards.filter(tag => tag.attributes.get('href') === './homework-9/').length, 1);
  const landing = await read('docs/homework-9/index.html');
  for (const [slug, exposed] of [['exercise-1', 4], ['exercise-2', 2], ['supplement-1b', 0]]) {
    assert.ok(landing.includes(`href="./${slug}/"`));
    const path = `homework-9/${slug}/index.html`;
    assert.equal(resolveLocalReference(`./${slug}/`, 'homework-9/index.html').path, path);
    const page = await read(`docs/${path}`);
    assert.equal([...page.matchAll(/class="section-number"/g)].length, 4);
    assert.match(page, /id="references"/);
    assert.match(page, /href="\.\.\/">/);
    const tags = scanHTML(page);
    const viewers = tags.filter(tag => tag.attributes.has('data-source'));
    assert.equal(viewers.length, exposed);
    for (const tag of viewers) {
      const source = resolveLocalReference(tag.attributes.get('data-source'), path);
      const js = await read(`docs/${source.path}`);
      assert.match(extractCodeRegion(js, tag.attributes.get('data-region')), /export function/);
    }
    for (const tag of tags.filter(tag => tag.name === 'script')) assert.doesNotMatch(tag.attributes.get('src'), /^https?:/);
  }
});
