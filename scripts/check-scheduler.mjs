// Run with Node 24: node scripts/check-scheduler.mjs. Pure logic, no browser or backend.
import { readdirSync, readFileSync } from 'node:fs';
import { _forecastSelfCheck } from '../src/forecast.ts';
import { _reviewQueueSelfCheck } from '../src/reviewQueue.ts';
import { _scheduleSelfCheck } from '../src/data/schedule.ts';
import { _schedulerSelfCheck } from '../src/scheduler.ts';
import { _readAloudSelfCheck } from '../src/views/readAloud.ts';

_schedulerSelfCheck();
console.log('scheduler ok');
_forecastSelfCheck();
console.log('forecast ok');
_scheduleSelfCheck();
console.log('schedule ok');
_readAloudSelfCheck();
console.log('read aloud ok');

// Daily review's queue builder, against every chapter (the history files pass the same asserts).
const dataDir = new URL('../src/data/', import.meta.url);
const allChapters = readdirSync(dataDir)
  .filter((f) => /^chapter.*\.json$/.test(f))
  .map((f) => JSON.parse(readFileSync(new URL(f, dataDir), 'utf8')));
_reviewQueueSelfCheck(allChapters);
console.log('review queue ok');
