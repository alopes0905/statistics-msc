import { plot, position } from '../../../homework-9/shared/plot.js';

export function marginalChart({ series, maximum }) {
  const step = Math.ceil(maximum / 7);
  const ticks = Array.from({ length: Math.floor(maximum / step) + 1 }, (_, i) => i * step);
  if (maximum - ticks.at(-1) >= step / 2) ticks.push(maximum);
  return plot({
    title: 'Finite binomial and limiting Poisson probabilities',
    description: 'Filled bars represent the finite binomial probabilities. Dotted stems with circles represent limiting Poisson probabilities at the same integer counts.',
    xAxis: { range: [-0.5, maximum + 0.5], title: 'Count', ticks: ticks.map(k => (k + 0.5) / (maximum + 1)), labelValue: Math.round },
    yAxis: { range: [0, 1], title: 'Probability', ticks: [0, 0.25, 0.5, 0.75, 1] },
    marks: (x, y) => series.map(({ k, finite, limit }) => {
      const width = x(0.28) - x(-0.28);
      return `<rect class="pmf-bar" data-count="${k}" x="${position(x(k) - width / 2)}" y="${position(y(finite))}" width="${position(width)}" height="${position(y(0) - y(finite))}"/>` +
        (limit === 0 ? '' : `<path class="limit-stem" d="M${position(x(k))} ${position(y(0))}V${position(y(limit))}"/><circle class="limit-point" cx="${position(x(k))}" cy="${position(y(limit))}" r="2.5"/>`);
    }).join('')
  });
}
