import { neighborhood } from './neighborhood.ts';
import { onTime, quietStreet, withSideStreet } from './fixtures.ts';
import { byDistance, checkPermit, distanceToStreet, PERMIT_BUFFER_M, type LatLng } from './permits.ts';

const today = new Date(2026, 10, 16);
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

  it('returns the work of the nearest street when two streets with works are within the buffer', () => {
    // A parallel street 15 m north with its own work, listed before the test street.
    const side = { id: 'yan-sokak', name: 'Yan Sokak', lines: street.lines.map((l) => l.map(([lat, lng]) => [lat + 15 / 111_320, lng] as LatLng)) };
    const job = { ...onTime.jobs.find((j) => j.id === 'kanalizasyon')!, id: 'yan-kanal', streetId: 'yan-sokak' };
    const slot = { ...onTime.plan.jobs.find((s) => s.jobId === 'kanalizasyon')!, jobId: 'yan-kanal' };
    const data = { ...onTime, streets: [side, ...onTime.streets], jobs: [...onTime.jobs, job], plan: { ...onTime.plan, jobs: [...onTime.plan.jobs, slot] } };
    expect(checkPermit(metresNorth(3), data, today)?.road.id).toBe('demo-sokak');
    expect(checkPermit(metresNorth(12), data, today)?.work.job.id).toBe('yan-kanal');
  });
});

describe('byDistance', () => {
  it('sorts streets nearest first and gives each its distance', () => {
    const streets = neighborhood(withSideStreet(350), today);
    expect(streets.map((s) => s.road.id)).toEqual(['demo-sokak', 'yan-sokak']);
    const near = byDistance(streets, metresNorth(400));
    expect(near.map((s) => s.road.id)).toEqual(['yan-sokak', 'demo-sokak']);
    expect(near[0].distance).toBeCloseTo(50, 0);
    expect(near[1].distance).toBeCloseTo(400, 0);
  });
});
