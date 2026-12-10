import { format } from './numbers.js';

export const byId = id => document.getElementById(id);

export function tableRows(id, rows) {
  byId(id).replaceChildren(...rows.map(([label, ...values]) => {
    const row = document.createElement('tr');
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = label;
    row.append(heading);
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = format(value);
      row.append(cell);
    }
    return row;
  }));
}

export function showPlot(id, markup) {
  const svg = new DOMParser().parseFromString(markup, 'image/svg+xml').documentElement;
  byId(id).replaceChildren(document.importNode(svg, true));
}
