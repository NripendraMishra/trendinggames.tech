// The candle's rules: how long it burns, what a match does, and that the time stands still in the dark.
import { createCandle, STRIKE } from '../src/candle.js';

const DT = 1 / 60;
const faults = [];
const expect = (isTrue, what) => { if (!isTrue) faults.push(what); };
/** Lets time pass; returns what happened in it. */
const wait = (candle, seconds) => Array.from({ length: Math.round(seconds / DT) }, () => candle.step(DT)).filter(Boolean).join();

const whole = createCandle();
expect(wait(whole, 14 * 60 + 58) === '' && whole.isLit, 'it burns nearly 15 minutes');
expect(wait(whole, 4) === 'gone' && whole.state === 'gone' && whole.share === 0, 'after 15 minutes it is gone, and says so once');
expect(whole.use() === '' && whole.matches === 8, 'nothing lights a candle that is gone, and no match is wasted on it');

const candle = createCandle();
wait(candle, 60);
expect(candle.use() === 'blown', 'it can be blown out');
const left = candle.secondsLeft;
wait(candle, 600);
expect(candle.secondsLeft === left, 'blown out, the time stands still');
expect(candle.use() === 'struck' && candle.matches === 7, 'one match is struck');
expect(candle.use() === '' && candle.matches === 7, 'no second match while the first one burns');
expect(wait(candle, STRIKE / 2) === '' && !candle.isLit && candle.secondsLeft === left, 'the wick needs its time');
expect(wait(candle, STRIKE) === 'caught' && candle.isLit, 'the wick catches');
for (let i = 0; i < 7; i++) { candle.use(); candle.use(); wait(candle, STRIKE + 0.1); }
expect(candle.matches === 0 && candle.isLit, 'seven more times and the matches are gone');
expect(candle.use() === 'blown' && candle.use() === '' && candle.state === 'out', 'without a match it stays dark');

if (faults.length) { console.error('NOT TRUE: ' + faults.join('\nNOT TRUE: ')); process.exit(1); }
console.log('The candle keeps its rules.');
