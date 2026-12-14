import { render, screen } from '@testing-library/react-native';
import { streetWorks } from './neighborhood.ts';
import { delayed } from './fixtures.ts';
import { Gantt } from './Gantt.tsx';

const today = new Date(2026, 10, 21); // day 7 of the test plan: works are running
const after = new Date(2027, 3, 1); // after the delayed plan ends (7 March 2027)

describe('Gantt', () => {
  it('draws one bar per work with its dates', async () => {
    const street = streetWorks('demo-sokak', delayed, today);
    await render(<Gantt street={street} today={today} />);
    expect(screen.getAllByRole('progressbar')).toHaveLength(street.works.length);
    expect(screen.getByLabelText(/^Nihai asfalt: /)).toBeTruthy();
  });

  it('marks today while works are running', async () => {
    await render(<Gantt street={streetWorks('demo-sokak', delayed, today)} today={today} />);
    expect(screen.getByText('Bugün')).toBeTruthy();
  });

  it('hides the today marker outside the plan', async () => {
    await render(<Gantt street={streetWorks('demo-sokak', delayed, after)} today={after} />);
    expect(screen.queryByText('Bugün')).toBeNull();
  });
});
