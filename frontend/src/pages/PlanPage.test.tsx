import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { PlanPage } from './PlanPage.tsx';

it('draws a later dated job as its own row in the plan Gantt', () => {
  render(<PlanDataProvider value={demoPlanFixture}><PlanPage /></PlanDataProvider>);
  const row = screen.getByRole('row', { name: 'Fiber hat genişletme: gün 150–152' });
  expect(row).toHaveTextContent('İleri tarihli · ayrı kazı');
  expect(screen.getByText('İleri tarihli (ayrı kazı)')).toBeInTheDocument();
  expect(screen.queryByRole('list', { name: 'İleri tarihli işler' })).toBeNull();
});
