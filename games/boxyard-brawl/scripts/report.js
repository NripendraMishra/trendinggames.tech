// One line per check, and a failing exit code at the end if any of them failed.
let failures = 0;

export function report(name, isPassed, detail) {
  if (!isPassed) failures++;
  console.log(`${isPassed ? 'ok  ' : 'FAIL'} ${name}: ${detail}`);
}

export const finish = () => process.exit(failures ? 1 : 0);
