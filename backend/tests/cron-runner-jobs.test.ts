import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

const jobTypes = (file: string) => {
  const source = readFileSync(join(__dirname, '..', file), 'utf8');
  const list = source.slice(source.indexOf('CRON_JOB_DEFS: CronJobDef[] = ['));
  return [...list.slice(0, list.search(/^\]/m)).matchAll(/^ {2}\{ type: '(\w+)'.*?defaultSchedule: '([^']+)'/gm)].map((m) => `${m[1]} ${m[2]}`).sort();
};

describe('cron-runner', () => {
  it('menjadwalkan semua job yang tampil di halaman Cron Jobs', () => {
    const shown = jobTypes('src/server/cron/jobs.ts');
    expect(shown.length).toBeGreaterThan(20);
    expect(jobTypes('cron-runner.ts')).toEqual(shown);
  });
});
