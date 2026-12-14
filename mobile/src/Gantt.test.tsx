import { render, screen } from '@testing-library/react-native';
import { streetWorks } from './neighborhood.ts';
import { delayed } from './fixtures.ts';
import { Gantt } from './Gantt.tsx';

const streetId = delayed.plans[0].road.id;
const testStreet = streetWorks(streetId, delayed);
const today = testStreet.works[0].start;
const after = new Date(testStreet.finish);
after.setDate(after.getDate() + 1);

describe('Gantt', () => {
  it('draws one bar per work with its dates', async () => {
    const street = streetWorks(streetId, delayed, today);
    await render(<Gantt street={street} today={today} />);
    expect(screen.getAllByRole('progressbar')).toHaveLength(street.works.length);
    expect(screen.getByLabelText(/^Nihai asfalt: /)).toBeTruthy();
  });

  it('marks today while works are running', async () => {
    await render(<Gantt street={streetWorks(streetId, delayed, today)} today={today} />);
    expect(screen.getByText('Bugün')).toBeTruthy();
  });

  it('hides the today marker outside the plan', async () => {
    await render(<Gantt street={streetWorks(streetId, delayed, after)} today={after} />);
    expect(screen.queryByText('Bugün')).toBeNull();
  });
});
