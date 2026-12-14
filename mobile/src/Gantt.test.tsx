import { render, screen } from '@testing-library/react-native';
import { streetWorks } from './neighborhood.ts';
import { delayed } from './fixtures.ts';
import { Gantt } from './Gantt.tsx';

const today = new Date(2026, 11, 14);

describe('Gantt', () => {
  it('draws one bar per work with its dates', async () => {
    const street = streetWorks('ordu-caddesi', delayed, today);
    await render(<Gantt street={street} today={today} />);
    expect(screen.getAllByRole('progressbar')).toHaveLength(street.works.length);
    expect(screen.getByLabelText(/^Nihai asfalt: /)).toBeTruthy();
  });

  it('marks today while works are running', async () => {
    await render(<Gantt street={streetWorks('ordu-caddesi', delayed, today)} today={today} />);
    expect(screen.getByText('Bugün')).toBeTruthy();
  });

  it('hides the today marker outside the plan', async () => {
    await render(<Gantt street={streetWorks('13-subat-caddesi', delayed, today)} today={today} />);
    expect(screen.queryByText('Bugün')).toBeNull();
  });
});
