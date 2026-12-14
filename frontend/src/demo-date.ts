const formatter = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeZone: 'UTC' });

export const finishDate = (startDate: string, finishDay: number) =>
  formatter.format(Date.parse(startDate) + Math.max(0, finishDay - 1) * 86_400_000);

const short = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

// Calendar date of a day index (0 = the plan's first day).
export const dayDate = (startDate: string, day: number) => finishDate(startDate, day + 1);

export const shortDayDate = (startDate: string, day: number) => short.format(Date.parse(startDate) + day * 86_400_000);
