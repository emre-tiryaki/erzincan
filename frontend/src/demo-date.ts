// Fixed calendar reference for the web demo. Day zero is 14 December 2026.
const demoStart = Date.UTC(2026, 11, 14);
const formatter = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'UTC' });

export const finishDate = (finishDay: number) => formatter.format(demoStart + Math.max(0, finishDay - 1) * 86_400_000);
