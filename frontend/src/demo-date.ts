const formatter = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'UTC' });

export const finishDate = (startDate: string, finishDay: number) =>
  formatter.format(Date.parse(startDate) + Math.max(0, finishDay - 1) * 86_400_000);
