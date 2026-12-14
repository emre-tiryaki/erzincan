import { demoLocation, onTime } from './fixtures.ts';
import { checkPermit, pointInPolygon, type LatLng } from './permits.ts';

const today = new Date(2026, 11, 14);
const square: LatLng[] = [
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
];

describe('pointInPolygon', () => {
  it('finds a point inside', () => {
    expect(pointInPolygon([0.5, 0.5], square)).toBe(true);
  });

  it('rejects a point outside', () => {
    expect(pointInPolygon([1.5, 0.5], square)).toBe(false);
    expect(pointInPolygon([0.5, -0.1], square)).toBe(false);
  });

  it('handles a concave polygon', () => {
    const l: LatLng[] = [
      [0, 0],
      [0, 2],
      [1, 2],
      [1, 1],
      [2, 1],
      [2, 0],
    ];
    expect(pointInPolygon([0.5, 1.5], l)).toBe(true);
    expect(pointInPolygon([1.5, 1.5], l)).toBe(false);
  });
});

describe('checkPermit', () => {
  it('returns the registered work at the demo location', () => {
    const permit = checkPermit(demoLocation, onTime, today);
    expect(permit?.road.id).toBe('fevzi-pasa-caddesi');
    expect(permit?.work.status).not.toBe('done');
    expect(permit?.work.job.agencyId).toBeTruthy();
  });

  it('returns null where no excavation is registered', () => {
    expect(checkPermit([39.7596, 39.4966], onTime, today)).toBeNull(); // Ali Kemali Caddesi, no works
    expect(checkPermit([41.0, 29.0], onTime, today)).toBeNull();
  });
});
