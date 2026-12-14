import { onTime, quietStreet } from './fixtures.ts';
import { checkPermit, distanceToStreet, PERMIT_BUFFER_M, type LatLng } from './permits.ts';

const today = new Date(2026, 10, 21);
const street = onTime.streets[0]; // its line runs east along latitude 39.746
const metresNorth = (m: number): LatLng => [39.746 + m / 111_320, 39.501];

describe('distanceToStreet', () => {
  it('measures the distance to the street line in metres', () => {
    expect(distanceToStreet(metresNorth(0), street)).toBeCloseTo(0, 1);
    expect(distanceToStreet(metresNorth(15), street)).toBeCloseTo(15, 0);
  });

  it('measures past a line end to the end point', () => {
    expect(distanceToStreet([39.746, 39.503], street)).toBeGreaterThan(80);
  });

  it('is infinite for a street with no geometry', () => {
    expect(distanceToStreet(metresNorth(0), { ...street, lines: [] })).toBe(Infinity);
  });
});

describe('checkPermit', () => {
  it('returns the registered work within the buffer of a street with works', () => {
    const permit = checkPermit(metresNorth(PERMIT_BUFFER_M - 5), onTime, today);
    expect(permit?.road.id).toBe('demo-sokak');
    expect(permit?.work.status).toBe('active');
    expect(permit?.work.job.id).toBe('kanalizasyon');
  });

  it('returns null outside the buffer, on a street without works, or once all works are done', () => {
    expect(checkPermit(metresNorth(PERMIT_BUFFER_M + 10), onTime, today)).toBeNull();
    expect(checkPermit(quietStreet.lines[0][0], onTime, today)).toBeNull();
    expect(checkPermit(metresNorth(0), onTime, new Date(2026, 11, 14))).toBeNull();
  });
});
