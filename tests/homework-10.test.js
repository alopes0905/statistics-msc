import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { scanHTML, resolveLocalReference } from '../tools/check.js';
import { extractCodeRegion } from '../docs/assets/js/code-viewer.js';
import { boxMuller, createNormal, createUniform, MODULUS } from '../docs/homework-10/exercise-1/js/random.js';
import { gbmMoments, gbmTransition, ouMoments, ouTransition, ouEquilibrium } from '../docs/homework-10/exercise-1/js/processes.js';
import { DEFAULTS as PROCESS, MAX_WORK, runSimulation, sampleEnsemble, validateSimulation } from '../docs/homework-10/exercise-1/js/simulation.js';
import { trajectoryChart } from '../docs/homework-10/exercise-1/js/charts.js';
import { binomialPMF, independentPoissonPMF, multinomialMoments, multinomialPMF, poissonPMF } from '../docs/homework-10/exercise-2/js/distributions.js';
import { compare, DEFAULTS as RARE, poissonTail, totalVariation } from '../docs/homework-10/exercise-2/js/convergence.js';
import { marginalChart } from '../docs/homework-10/exercise-2/js/charts.js';

function close(actual, expected, tolerance = 2e-13) {
  assert.ok(Number.isFinite(actual), `Expected a finite value, got ${actual}.`);
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected} by more than ${tolerance}.`);
}
const sum = values => values.reduce((total, value) => total + value, 0);
const integers = n => Array.from({ length: n + 1 }, (_, i) => i);

test('HW10 Park–Miller streams are interior, reproducible, and seed dependent', () => {
  function prefix(seed) {
    const uniform = createUniform(seed);
    return Array.from({ length: 256 }, () => uniform());
  }
  assert.deepEqual(prefix(2026), prefix(2026));
  assert.notDeepEqual(prefix(2026), prefix(2027));
  for (const seed of [1, 2026, MODULUS - 1]) assert.ok(prefix(seed).every(value => value > 0 && value < 1));
  assert.equal(createUniform(1)(), 16807 / MODULUS);
  for (const seed of [0, MODULUS, 1.5, NaN]) assert.throws(() => createUniform(seed), RangeError);
});

test('HW10 OU stream starts after the largest GBM segment including Box–Muller pairs', () => {
  let state = 2026n;
  const firstSegment = new Set();
  for (let i = 0; i < MAX_WORK; i++) {
    state = state * 16807n % 2147483647n;
    firstSegment.add(Number(state));
  }
  assert.equal(firstSegment.size, MAX_WORK);
  const ou = createUniform(2026, MAX_WORK);
  for (let i = 0; i < 32; i++) {
    state = state * 16807n % 2147483647n;
    assert.equal(ou(), Number(state) / MODULUS);
    assert.ok(!firstSegment.has(Number(state)));
  }
  assert.ok(MAX_WORK % 2 === 0 && 2 * MAX_WORK < MODULUS - 1);
});

test('HW10 Box–Muller uses both outputs and rejects uniform endpoints', () => {
  const values = boxMuller(Math.exp(-2), 0.125);
  close(values[0], Math.SQRT2);
  close(values[1], Math.SQRT2);
  const draws = [Math.exp(-0.5), 0.5];
  let used = 0;
  const normal = createNormal(() => draws[used++]);
  close(normal(), -1);
  close(normal(), 0);
  assert.equal(used, 2);
  for (const u of [0, 1, NaN, Infinity, '0.5']) assert.throws(() => boxMuller(u, 0.5), RangeError);
  assert.throws(() => boxMuller(0.5, 0), RangeError);
});

test('HW10 seeded normal draws have mean zero and variance one within sampling errors', () => {
  const n = 50000;
  const normal = createNormal(createUniform(2026));
  const values = Array.from({ length: n }, () => normal());
  assert.ok(values.every(Number.isFinite));
  const mean = sum(values) / n;
  const variance = sum(values.map(value => (value - mean) ** 2)) / (n - 1);
  close(mean, 0, 4 / Math.sqrt(n));
  close(variance, 1, 4 * Math.sqrt(2 / (n - 1)));
});

test('HW10 GBM transition, initial point mass, expectation and second moment match independent fixtures', () => {
  const advance = gbmTransition({ ...PROCESS, initialGBM: 2, drift: 0.12, volatility: 0.4 }, 0.25);
  close(advance(2, -0.7), 1.75619086184112265);
  assert.deepEqual(gbmMoments(PROCESS, 0), { mean: 1, second: 1, variance: 0 });
  const result = gbmMoments(PROCESS, 5);
  close(result.mean, 1.64872127070012815);
  close(result.second, 4.263114515168818);
  close(result.variance, 1.54483268670977215);
  close(gbmTransition({ ...PROCESS, initialGBM: 2, drift: 0.12, volatility: 0 }, 3)(2, -10), 2 * Math.exp(0.36));
  close(gbmMoments(PROCESS, 1e-20).variance, 9e-22, 1e-36);
  assert.equal(gbmTransition(PROCESS, 0)(2, 1), 2);
  for (const config of [{ initialGBM: 0 }, { initialGBM: -1 }, { volatility: -0.01 }]) {
    assert.throws(() => gbmTransition({ ...PROCESS, ...config }, 0.01), RangeError);
  }
  assert.throws(() => gbmMoments(PROCESS, -1), RangeError);
});

test('HW10 OU transition and moments include negative states, zero diffusion and equilibrium', () => {
  const p = { ...PROCESS, initialOU: 3, level: -2, reversion: 0.75, diffusion: 0.45 };
  close(ouTransition(p, 0.2)(3, 1.25), 2.53735852247492014);
  assert.deepEqual(ouMoments(PROCESS, 0), { mean: 1, variance: 0 });
  const result = ouMoments(PROCESS, 5);
  close(result.mean, 1.49663102650045727);
  close(result.variance, 0.06124721925430205);
  const equilibrium = ouEquilibrium(PROCESS);
  close(equilibrium.mean, 1.5);
  close(equilibrium.variance, 0.06125);
  close(equilibrium.halfLife, Math.log(2));
  close(ouMoments(PROCESS, equilibrium.halfLife).mean, 1.25);
  const deterministic = { ...p, diffusion: 0 };
  const path = ouTransition(deterministic, 0.5);
  assert.ok(path(3, 2) < 3 && path(-3, 2) > -3);
  assert.equal(path(-2, 2), -2);
  assert.equal(ouMoments(deterministic, 1000).mean, -2);
  assert.equal(ouMoments(deterministic, 1000).variance, 0);
  assert.ok(ouTransition(p, 5)(-3, 0) < 0);
  close(ouMoments(PROCESS, 1000).variance, equilibrium.variance);
  for (const config of [{ reversion: 0 }, { diffusion: -0.1 }, { level: Infinity }]) {
    assert.throws(() => ouTransition({ ...p, ...config }, 0.1), RangeError);
  }
});

test('HW10 OU preserves a small restoring increment and variance where exp rounds to one', () => {
  const p = { ...PROCESS, initialOU: 0, level: 1, reversion: 1e-8, diffusion: 0.5 };
  const dt = 1e-10;
  assert.equal(Math.exp(-p.reversion * dt), 1);
  close(ouTransition({ ...p, diffusion: 0 }, dt)(0, 0), 1e-18, 2e-33);
  close(ouMoments(p, dt).variance, 2.5e-11, 5e-26);
});

test('HW10 independent Gaussian innovations compose into the same combined exact transitions', () => {
  const dt1 = 0.3;
  const dt2 = 0.4;
  const firstZ = 1.6;
  const secondZ = -0.7;
  const total = dt1 + dt2;
  const combinedGBM = (Math.sqrt(dt1) * firstZ + Math.sqrt(dt2) * secondZ) / Math.sqrt(total);
  const firstGBM = gbmTransition(PROCESS, dt1)(1, firstZ);
  close(gbmTransition(PROCESS, dt2)(firstGBM, secondZ), gbmTransition(PROCESS, total)(1, combinedGBM));
  const decay = dt => Math.exp(-PROCESS.reversion * dt);
  const variance = dt => 0.06125 * (1 - decay(dt) ** 2);
  close(decay(dt1) * decay(dt2), decay(total));
  close(decay(dt2) ** 2 * variance(dt1) + variance(dt2), variance(total));
  const combinedOU = (decay(dt2) * Math.sqrt(variance(dt1)) * firstZ + Math.sqrt(variance(dt2)) * secondZ) / Math.sqrt(variance(total));
  const firstOU = ouTransition(PROCESS, dt1)(1, firstZ);
  close(ouTransition(PROCESS, dt2)(firstOU, secondZ), ouTransition(PROCESS, total)(1, combinedOU));
});

test('HW10 empirical moments include every path while the plot retains a deterministic prefix', () => {
  let i = 0;
  const result = sampleEnsemble({
    initial: 0, paths: 7, theory: [{ mean: 0 }, { mean: 4 }], advance: (x, z) => x + z,
    normal: () => ++i, deterministic: false
  });
  assert.deepEqual(result.examples, [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]);
  assert.equal(i, 7);
  assert.deepEqual(result.empirical[0], { count: 7, mean: 0, variance: 0 });
  assert.deepEqual(result.empirical[1], { count: 7, mean: 4, variance: 14 / 3 });
});

test('HW10 exact-transition ensembles reproduce values and use the reserved segment per process', () => {
  const p = { ...PROCESS, steps: 3, paths: 7 };
  const result = runSimulation(p);
  assert.deepEqual(result, runSimulation(p));
  assert.notDeepEqual(result.gbm.examples, runSimulation({ ...p, seed: 2 }).gbm.examples);
  assert.deepEqual(result.times, [0, 5 / 3, 10 / 3, 5]);
  for (const [process, initial, offset, makeStep] of [
    [result.gbm, p.initialGBM, 0, gbmTransition], [result.ou, p.initialOU, MAX_WORK, ouTransition]
  ]) {
    const advance = makeStep(p, p.horizon / p.steps);
    const normal = createNormal(createUniform(p.seed, offset));
    assert.equal(process.examples.length, 5);
    for (const path of process.examples) {
      const expected = [initial];
      for (let j = 0; j < p.steps; j++) expected.push(advance(expected.at(-1), normal()));
      assert.deepEqual(path, expected);
    }
    assert.ok(process.empirical.every(point => point.count === 7));
  }
});

test('HW10 default GBM and OU terminal moments agree within justified sampling standard errors', () => {
  const result = runSimulation(PROCESS);
  const raw = r => Math.exp(0.275 * r + 0.225 * r * r);
  const mean = raw(1);
  const fourth = raw(4) - 4 * mean * raw(3) + 6 * mean ** 2 * raw(2) - 3 * mean ** 4;
  for (const [model, moment4] of [[result.gbm, fourth], [result.ou, 3 * 0.06124721925430205 ** 2]]) {
    const actual = model.empirical.at(-1);
    const theory = model.theory.at(-1);
    const n = actual.count;
    close(actual.mean, theory.mean, 4 * Math.sqrt(theory.variance / n));
    const errorVariance = (moment4 - ((n - 3) / (n - 1)) * theory.variance ** 2) / n;
    close(actual.variance, theory.variance, 4 * Math.sqrt(errorVariance));
  }
});

test('HW10 deterministic boundary paths and maximum validated run remain finite', () => {
  const exact = runSimulation({ ...PROCESS, paths: 7, steps: 20, volatility: 0, diffusion: 0, initialOU: -3, level: -2 });
  for (const process of [exact.gbm, exact.ou]) {
    assert.equal(process.examples.length, 5);
    assert.ok(process.empirical.every(({ variance }, i) => variance === 0 && process.examples[0][i] === process.theory[i].mean));
  }
  const narrow = runSimulation({ ...PROCESS, steps: 4, paths: 2, initialGBM: 100, drift: 1e-8, volatility: 0 });
  assert.match(trajectoryChart(narrow.times, narrow.gbm, 'GBM'), /State − \(100\)/);
  for (const patch of [{ steps: 0 }, { paths: 1 }, { horizon: Infinity }, { horizon: 11 }, { paths: 5000 }, { seed: 0 }]) {
    assert.throws(() => validateSimulation({ ...PROCESS, ...patch }), RangeError);
  }
  const max = runSimulation({ ...PROCESS, horizon: 10, paths: 4000, steps: 250, drift: 1, volatility: 1, diffusion: 5 });
  assert.equal(max.times.length, 251);
  assert.ok(max.gbm.examples.flat().every(value => Number.isFinite(value) && value > 0));
  for (const [name, process] of [['GBM', max.gbm], ['OU', max.ou]]) {
    assert.ok(process.empirical.every(({ count, mean, variance }) => count === 4000 && Number.isFinite(mean) && Number.isFinite(variance)));
    const chart = trajectoryChart(max.times, process, name);
    assert.equal([...chart.matchAll(/class="trajectory"/g)].length, 5);
    assert.match(chart, /class="reference-line"/);
    assert.match(chart, /class="empirical-line"/);
    if (name === 'OU') assert.match(chart, /class="level-line"/);
    assert.doesNotMatch(chart, /Infinity|NaN/);
  }
});

const REFERENCES = [
  [10, 0.08505, 0.052198869211291027, 0.08640888220275922, 0.17183508936736901],
  [30, 0.06639257009144475, 0.015740850042168875, 0.026181087910275824, 0.04509126129576368],
  [100, 0.06221416110466031, 0.004572241827581655, 0.007606966535549889, 0.012598451630973732],
  [300, 0.06115298696003264, 0.001510442185976678, 0.002512988234225063, 0.004119215849130491],
  [1000, 0.06079367223475709, 0.000451720004597485, 0.0007515439417281065, 0.001227569940487523],
  [10000, 0.06065668880716714, 0.00004511777688272568, 0.00007506403273358507, 0.0001224440448281312]
];

test('HW10 Poisson, binomial and joint PMFs match combinatorial or high-precision reference masses', () => {
  close(poissonPMF(2, 2), 0.27067056647322538);
  close(poissonPMF(3, 3), 0.22404180765538774);
  close(poissonPMF(5, 5), 0.17546736976785071);
  close(binomialPMF(10, 2, 2), 45 * 0.2 ** 2 * 0.8 ** 8);
  close(binomialPMF(10, 3, 3), 120 * 0.3 ** 3 * 0.7 ** 7);
  close(binomialPMF(10, 5, 5), 252 / 1024);
  close(independentPoissonPMF([2, 3], [2, 3]), 0.060641522991769204);
  for (const [n, mass] of REFERENCES) close(multinomialPMF(n, [2, 3], [2, 3]), mass);
});

test('HW10 joint PMF normalizes and yields both binomial marginals and the binomial aggregate', () => {
  for (const [n, a, b] of [[10, 2, 3], [5, 2, 3], [7, 0, 1.5], [6, 0, 0]]) {
    const counts = integers(n);
    const joint = counts.map(i => counts.map(j => multinomialPMF(n, [a, b], [i, j])));
    close(sum(joint.flat()), 1);
    for (const k of counts) {
      close(sum(joint[k]), binomialPMF(n, a, k));
      close(sum(joint.map(row => row[k])), binomialPMF(n, b, k));
      close(sum(integers(k).map(i => joint[i][k - i])), binomialPMF(n, a + b, k));
    }
  }
  close(sum(integers(100).map(k => poissonPMF(5, k))), 1);
  close(multinomialPMF(3, [0.5, 0.5, 0.5], [1, 1, 1]), 1 / 36);
});

test('HW10 mass functions handle zero, impossible and near-certain outcomes without invalid probabilities', () => {
  assert.equal(poissonPMF(0, 0), 1);
  assert.equal(poissonPMF(0, 1), 0);
  assert.equal(poissonPMF(3, -1), 0);
  assert.equal(binomialPMF(10, 2, 11), 0);
  assert.equal(multinomialPMF(5, [2, 3], [1, 3]), 0);
  assert.equal(multinomialPMF(5, [0, 3], [1, 0]), 0);
  assert.equal(multinomialPMF(40, [40], [40]), 1);
  const almostCertain = binomialPMF(40, 40 - 2 ** -47, 40);
  assert.ok(almostCertain < 1 && almostCertain >= 1 - 2 ** -46);
  for (const density of [binomialPMF(10000, 40, 10000), multinomialPMF(5, [2, 3], [0, 5]), poissonPMF(40, 10000)]) {
    assert.ok(Number.isFinite(density) && density >= 0 && density <= 1);
  }
});

test('HW10 the numerical comparison validates trials, rates, counts, and tiny invalid residuals', () => {
  for (const config of [{ trials: 4 }, { trials: 3.5 }, { trials: 10001 }, { rate2: 21 }, { rate1: -1 }, { rate1: Infinity }, { count1: 31 }, { count2: -1 }]) {
    assert.throws(() => compare({ ...RARE, ...config }, 'first'), RangeError);
  }
  assert.throws(() => multinomialPMF(1, [1, 1e-20], [1, 0]), RangeError);
  assert.throws(() => poissonPMF(1, 0.5), RangeError);
  assert.throws(() => multinomialPMF(4, [1], [1, 2]), RangeError);
  assert.throws(() => totalVariation(3, 4), RangeError);
});

test('HW10 multinomial moments preserve fixed means and finite-n covariances diminish', () => {
  for (const [n] of REFERENCES) {
    const model = multinomialMoments(n, [2, 3]);
    assert.deepEqual(model.means, [2, 3]);
    close(model.variances[0], 2 - 4 / n);
    close(model.variances[1], 3 - 9 / n);
    close(model.covariance[0][1], -6 / n);
    close(model.covariance[1][0], -6 / n);
    close(model.aggregate.variance, 5 - 25 / n);
  }
  assert.equal(multinomialMoments(5, [2, 3]).aggregate.variance, 0);
});

test('HW10 total variation includes the infinite Poisson tail and matches high-precision fixtures', () => {
  const pointMass = totalVariation(1, 1);
  close(pointMass.distance, 1 - Math.exp(-1));
  close(pointMass.tail, 1 - 2 * Math.exp(-1));
  assert.deepEqual(totalVariation(10, 0), { distance: 0, tail: 0, remainderBound: 0 });
  for (const [n, , first, second, aggregate] of REFERENCES) {
    for (const [rate, reference] of [[2, first], [3, second], [5, aggregate]]) {
      const result = totalVariation(n, rate);
      close(result.distance, reference, 3e-14);
      assert.ok(result.distance >= 0 && result.distance <= 1 && result.tail >= 0);
      assert.ok(result.remainderBound >= 0 && result.remainderBound < 1e-15);
    }
  }
  assert.ok(totalVariation(40, 40 - 2 ** -47).distance > 0.93);
  assert.ok(poissonTail(5, 30).mass > 0);
});

test('HW10 nondefault joint, marginal and aggregate Poisson convergence persists', () => {
  for (const [a, b, i, j] of [[0, 1.5, 0, 2], [0.4, 7, 1, 4], [9, 0.75, 5, 1], [18, 20, 15, 20]]) {
    const target = independentPoissonPMF([a, b], [i, j]);
    const first = multinomialPMF(50, [a, b], [i, j]);
    const last = multinomialPMF(10000, [a, b], [i, j]);
    assert.ok(Math.abs(last - target) < Math.abs(first - target));
    assert.ok(Math.abs(last - target) / target < 0.002);
    assert.ok(totalVariation(10000, a + b).distance < totalVariation(50, a + b).distance);
    assert.ok(totalVariation(10000, b).distance < 0.01);
  }
});

test('HW10 numerical experiment retains rates, shared support, chart tail disclosure and integer coordinates', () => {
  const selected = compare(RARE, 'aggregate');
  const large = compare({ ...RARE, trials: 10000 }, 'aggregate');
  assert.equal(selected.maximum, large.maximum);
  assert.equal(selected.rate, 5);
  assert.ok(selected.limitTail.mass > 0);
  assert.equal(selected.finiteTail.mass, 0);
  assert.ok(large.finiteTail.mass > 0);
  assert.deepEqual(selected.rows.map(row => row.n), [10, 30, 100, 300, 1000]);
  assert.equal(large.rows.at(-1).n, 10000);
  const svg = marginalChart(selected);
  assert.deepEqual([...svg.matchAll(/data-count="(\d+)"/g)].map(match => Number(match[1])), integers(selected.maximum));
  assert.doesNotMatch(svg, /NaN|Infinity/);
  assert.match(svg, /class="limit-stem"/);
  assert.match(svg, /<desc>/);
  const first = selected.series[5];
  close(first.finite, 252 / 1024);
  close(first.limit, 0.17546736976785071);
  assert.equal(compare({ ...RARE, rate1: 0, rate2: 0 }, 'first').series[0].finite, 1);
});

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('HW10 worked equality distributions and independent normal tails match the proof report', async () => {
  const markov = [[0, 0.8], [10, 0.2]];
  const mean = sum(markov.map(([x, p]) => x * p));
  assert.equal(mean / 10, sum(markov.filter(([x]) => x >= 10).map(([, p]) => p)));
  close(Math.exp(-3), 0.04978706836786394);
  const chebyshev = [[-2, 1 / 8], [0, 3 / 4], [2, 1 / 8]];
  assert.equal(sum(chebyshev.map(([x, p]) => x * p)), 0);
  assert.equal(sum(chebyshev.map(([x, p]) => x ** 2 * p)), 1);
  assert.equal(sum(chebyshev.filter(([x]) => Math.abs(x) >= 2).map(([, p]) => p)), 1 / 4);
  assert.equal(sum(chebyshev.filter(([x]) => Math.abs(x) < 2).map(([, p]) => p)), 3 / 4);
  const page = await read('docs/homework-10/exercise-3/index.html');
  const tails = [...page.matchAll(/<tr><th scope="row">\d<\/th><td>[^<]+<\/td><td>([^<]+)/g)].map(match => Number(match[1]));
  const expected = [0.3173105078629141, 0.04550026389635843, 0.0026997960632601913, 6.334248366623992e-5];
  assert.equal(tails.length, expected.length);
  for (const [i, value] of tails.entries()) {
    close(value, expected[i], i === 3 ? 5e-12 : 5e-10);
    assert.ok(value <= 1 / (i + 1) ** 2);
  }
  for (const condition of ['nonnegative almost surely', 'finite variance', 'absolutely continuous', 'equality', 'convergence in probability', '1−1/k²']) {
    assert.ok(page.includes(condition), condition);
  }
});

test('HW10 homepage card, landing, navigation, four-section reports and executed excerpts resolve', async () => {
  const home = scanHTML(await read('docs/index.html'));
  const cards = home.filter(tag => tag.attributes.get('class') === 'homework-card');
  assert.equal(cards.filter(tag => tag.attributes.get('href') === './homework-10/').length, 1);
  const landing = await read('docs/homework-10/index.html');
  assert.equal(scanHTML(landing).filter(tag => tag.attributes.get('class') === 'homework-card').length, 3);
  for (const i of [1, 2, 3]) {
    assert.ok(landing.includes(`href="./exercise-${i}/"`));
    const path = `homework-10/exercise-${i}/index.html`;
    assert.equal(resolveLocalReference(`./exercise-${i}/`, 'homework-10/index.html').path, path);
    const page = await read(`docs/${path}`);
    assert.equal([...page.matchAll(/class="section-number"/g)].length, 4);
    assert.match(page, /id="references"/);
    for (const j of [1, 2, 3].filter(j => j !== i)) assert.ok(page.includes(`href="../exercise-${j}/"`));
    const tags = scanHTML(page);
    const viewers = tags.filter(tag => tag.attributes.has('data-source'));
    assert.equal(viewers.length, i === 3 ? 0 : 3);
    for (const tag of viewers) {
      const source = resolveLocalReference(tag.attributes.get('data-source'), path);
      const js = await read(`docs/${source.path}`);
      assert.match(extractCodeRegion(js, tag.attributes.get('data-region')), /export function/);
    }
    for (const tag of tags.filter(tag => tag.name === 'script')) assert.doesNotMatch(tag.attributes.get('src'), /^https?:/);
  }
});
