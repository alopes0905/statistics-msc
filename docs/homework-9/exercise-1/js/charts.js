import { linePath, plot, position } from '../../shared/plot.js';
import { exponentialPDF, exponentialCDF, erlangPDF, erlangCDF } from './distributions.js';

export function trajectoryChart(examples) {
  const maximum = Math.max(...examples.map(example => example.arrivals.at(-1)));
  const count = examples[0].arrivals.length;
  return plot({
    title: 'Three simulated counting processes',
    description: 'Each jump marks one arrival. Each line ends at its twentieth arrival.',
    xAxis: { range: [0, maximum], title: 'Time' },
    yAxis: { range: [0, count], title: 'Arrival count', ticks: [0, 0.25, 0.5, 0.75, 1] },
    marks: (x, y) => examples.map(({ arrivals }, i) => {
      const steps = arrivals.map((value, j) => `H${position(x(value))}V${position(y(j + 1))}`).join('');
      return `<path class="trajectory path-${i + 1}" d="M${position(x(0))} ${position(y(0))}${steps}"/>`;
    }).join('')
  });
}

export function distributionChart(kind, mode, summary, rate, index) {
  const cumulative = mode === 'cdf';
  const arrival = kind === 'arrivals';
  const theoretical = arrival ? (cumulative ? erlangCDF : erlangPDF) : (cumulative ? exponentialCDF : exponentialPDF);
  const points = Array.from({ length: 161 }, (_, i) => {
    const t = summary.maximum * (i / 160);
    return [t, theoretical(t, rate, index)];
  });
  const { histogram, steps } = summary;
  const height = cumulative ? 1 : 1.08 * Math.max(...histogram.densities, ...points.map(([, p]) => p));
  const title = arrival ? `Arrival time T at index ${index}` : `Waiting time W at index ${index}`;
  return plot({
    title: `${title}, ${cumulative ? 'cumulative probability' : 'density'}`,
    description: cumulative ?
      'The empirical cumulative distribution is a right-continuous step curve. The dashed curve shows the theoretical distribution.' :
      'Bars show the normalized empirical histogram. The dashed curve shows the theoretical density.',
    xAxis: { range: [0, summary.maximum], title: 'Time' },
    yAxis: { range: [0, height], title: cumulative ? 'Cumulative probability' : 'Density' },
    marks: (x, y) => {
      const empirical = cumulative ?
        `<path class="empirical-line" d="M${position(x(0))} ${position(y(0))}${steps.map(({ value, after }) =>
          `H${position(x(value))}V${position(y(after))}`).join('')}H${position(x(summary.maximum))}"/>` :
        histogram.densities.map((density, i) => `<rect class="histogram-bar" x="${position(x(i * histogram.width))}" y="${position(y(density))}" width="${position(x(histogram.width) - x(0))}" height="${position(y(0) - y(density))}"/>`).join('');
      return empirical + `<path class="reference-line" d="${linePath(points, x, y)}"/>`;
    }
  });
}
