import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { demoDelay } from '../../../shared/test-data.ts';
import { PlanDataProvider } from '../plan-data.tsx';
import { demoPlanFixture } from '../plan-fixture.ts';
import { OptionsPage } from './OptionsPage.tsx';

it('names the street of the delayed job in the header', () => {
  render(
    <PlanDataProvider value={demoPlanFixture}>
      <OptionsPage data={{ delay: demoDelay, options: [] }} onReset={() => {}} resetting={false} />
    </PlanDataProvider>,
  );
  expect(screen.getByRole('banner')).toHaveTextContent('Renkli Çakıl Sokağı · İçme suyu hattı gecikmesi: 6 gün');
});
