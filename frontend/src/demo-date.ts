import { demoStartDate } from '../../shared/demo-data.ts';

const demoStart = Date.parse(demoStartDate);
const formatter = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'UTC' });

export const finishDate = (finishDay: number) => formatter.format(demoStart + Math.max(0, finishDay - 1) * 86_400_000);
