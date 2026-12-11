import { linePath, plot } from '../../../homework-9/shared/plot.js';

export function trajectoryChart(times, process, title) {
  const { examples, theory, empirical, equilibrium } = process;
  const paths = examples.map(path => ({ values: path, style: 'trajectory' }));
  paths.push({ values: empirical.map(p => p.mean), style: 'empirical-line' });
  paths.push({ values: theory.map(p => p.mean), style: 'reference-line' });
  if (equilibrium) paths.push({ values: times.map(() => equilibrium.mean), style: 'level-line' });
  const all = paths.flatMap(path => path.values);
  const low = Math.min(...all);
  const high = Math.max(...all);
  const span = high - low;
  const padding = span === 0 ? Math.max(0.01, Math.abs(low) * 0.06) : span * 0.08;
  const initial = examples[0][0];
  // Show deviations when absolute labels would round several distinct ticks to the same value.
  const origin = span > 0 && Math.abs(initial) > 200 * span ? initial : 0;
  return plot({
    title: `${title} paths and expectations`,
    description: `The first ${examples.length} simulated paths, empirical mean and theoretical mean.${equilibrium ? ' The dotted line shows the long-run mean.' : ''} Each panel uses a separate state scale.`,
    xAxis: { range: [0, times.at(-1)], title: 'Time', ticks: [0, 0.25, 0.5, 0.75, 1] },
    yAxis: { range: [low - origin - padding, high - origin + padding], title: origin ? `State − (${initial})` : 'State' },
    marks: (x, y) => paths.map(({ values, style }) =>
      `<path class="${style}" d="${linePath(values.map((value, i) => [times[i], value - origin]), x, y)}"/>`).join('')
  });
}
