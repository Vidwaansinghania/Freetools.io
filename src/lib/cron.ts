function parseCronField(field: string, min: number, max: number): Set<number> {
  const values = new Set<number>();
  const parts = field.split(',');
  for (const part of parts) {
    const [rangePart, stepStr] = part.split('/');
    const step = stepStr ? Number(stepStr) : 1;
    if (!Number.isInteger(step) || step <= 0) {
      throw new Error(`Invalid step in "${field}"`);
    }
    if (rangePart === '*') {
      for (let v = min; v <= max; v += step) values.add(v);
      continue;
    }
    if (rangePart.includes('-')) {
      const [sStr, eStr] = rangePart.split('-');
      const s = Number(sStr);
      const e = Number(eStr);
      if (!Number.isInteger(s) || !Number.isInteger(e) || s < min || e > max || s > e) {
        throw new Error(`Invalid range in "${field}"`);
      }
      for (let v = s; v <= e; v += step) values.add(v);
      continue;
    }
    const single = Number(rangePart);
    if (!Number.isInteger(single) || single < min || single > max) {
      throw new Error(`Value out of bounds (${min}-${max}) in "${field}"`);
    }
    if (stepStr) {
      for (let v = single; v <= max; v += step) values.add(v);
    } else {
      values.add(single);
    }
  }
  return values;
}

export interface ParsedCron {
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
  domWildcard: boolean;
  dowWildcard: boolean;
}

export function parseCronExpression(expr: string): ParsedCron {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) {
    throw new Error('Cron expression must have exactly 5 fields: min hour dom month dow');
  }
  const [minF, hourF, domF, monF, dowF] = fields;
  const minutes = parseCronField(minF, 0, 59);
  const hours = parseCronField(hourF, 0, 23);
  const daysOfMonth = parseCronField(domF, 1, 31);
  const months = parseCronField(monF, 1, 12);
  const rawDow = parseCronField(dowF, 0, 7);
  const daysOfWeek = new Set<number>();
  rawDow.forEach((d) => daysOfWeek.add(d === 7 ? 0 : d));
  return {
    minutes,
    hours,
    daysOfMonth,
    months,
    daysOfWeek,
    domWildcard: domF === '*',
    dowWildcard: dowF === '*',
  };
}

export function getNextCronRuns(expr: string, count = 10, fromDate = new Date()): Date[] {
  const parsed = parseCronExpression(expr);
  const runs: Date[] = [];
  const cursor = new Date(fromDate.getTime());
  cursor.setSeconds(0, 0);
  cursor.setMinutes(cursor.getMinutes() + 1);

  const maxIterations = 525_960; // ~1 year of minutes
  for (let i = 0; i < maxIterations && runs.length < count; i++) {
    const month = cursor.getMonth() + 1;
    if (!parsed.months.has(month)) {
      cursor.setMonth(cursor.getMonth() + 1, 1);
      cursor.setHours(0, 0, 0, 0);
      continue;
    }
    const domMatch = parsed.daysOfMonth.has(cursor.getDate());
    const dowMatch = parsed.daysOfWeek.has(cursor.getDay());
    const dayMatches =
      parsed.domWildcard && parsed.dowWildcard
        ? true
        : parsed.domWildcard
          ? dowMatch
          : parsed.dowWildcard
            ? domMatch
            : domMatch || dowMatch;

    if (!dayMatches) {
      cursor.setDate(cursor.getDate() + 1);
      cursor.setHours(0, 0, 0, 0);
      continue;
    }
    if (!parsed.hours.has(cursor.getHours())) {
      cursor.setHours(cursor.getHours() + 1, 0, 0, 0);
      continue;
    }
    if (parsed.minutes.has(cursor.getMinutes())) {
      runs.push(new Date(cursor.getTime()));
    }
    cursor.setMinutes(cursor.getMinutes() + 1);
  }
  return runs;
}

export function describeCron(expr: string): string {
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) return '';
  const [min, hour, dom, mon, dow] = fields;

  const isEveryMin = expr.trim() === '* * * * *';
  const isStepMin = min.startsWith('*/') && hour === '*' && dom === '*' && mon === '*' && dow === '*';
  const isHourly = /^\d+$/.test(min) && hour === '*' && dom === '*' && mon === '*' && dow === '*';
  const isDaily = /^\d+$/.test(min) && /^\d+$/.test(hour) && dom === '*' && mon === '*' && dow === '*';
  const hhmm = isDaily ? `${hour.padStart(2, '0')}:${min.padStart(2, '0')}` : '';

  const labels: Record<string, { everyMin: string; step: (n: string) => string; hourly: (m: string) => string; daily: (t: string) => string; fields: [string, string, string, string, string] }> = {
    en: { everyMin: 'Every minute', step: (n) => `Every ${n} minutes`, hourly: (m) => `At minute ${m} of every hour`, daily: (t) => `Every day at ${t}`, fields: ['Min', 'Hour', 'Day', 'Month', 'Weekday'] },
  };
  const pack = labels.en;

  if (isEveryMin) return pack.everyMin;
  if (isStepMin) return pack.step(min.slice(2));
  if (isHourly) return pack.hourly(min);
  if (isDaily) return pack.daily(hhmm);

  const vals = [min, hour, dom, mon, dow];
  return pack.fields.map((f, i) => `${f}: ${vals[i]}`).join(' · ');
}
