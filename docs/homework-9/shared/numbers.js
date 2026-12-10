export function sumBy(values, term) {
  let total = 0;
  let correction = 0;
  for (let i = 0; i < values.length; i++) {
    const value = term(values[i], i);
    const next = total + value;
    correction += Math.abs(total) >= Math.abs(value) ? (total - next) + value : (value - next) + total;
    total = next;
  }
  return total + correction;
}

export function dot(a, b) {
  return sumBy(a, (value, i) => value * b[i]);
}

export function centered(values) {
  const anchor = values.reduce((a, b) => Math.abs(a) <= Math.abs(b) ? a : b);
  const meanOffset = sumBy(values, value => value - anchor) / values.length;
  const deviations = values.map(value => (value - anchor) - meanOffset);
  return { anchor, meanOffset, mean: anchor + meanOffset, deviations, ss: dot(deviations, deviations) };
}

export function format(value, digits = 7) {
  if (value === null) return 'Undefined';
  return typeof value === 'number' ? Number(value.toPrecision(digits)).toString() : value;
}
