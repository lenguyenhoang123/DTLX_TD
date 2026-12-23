import { expect, it } from 'vitest';
import { licensedVehiclesPrint } from './licensed-vehicles-print';

it('prints one cell per heading and includes quota points', () => {
  const html = licensedVehiclesPrint([{ plate_number: '51A-123.45', quota_points: 13 }]);
  expect(html.match(/<th(?:\s|>)/g)).toHaveLength(9);
  expect(html.match(/<td(?:\s|>)/g)).toHaveLength(9);
  expect(html).toContain('<td>13</td>');
});
