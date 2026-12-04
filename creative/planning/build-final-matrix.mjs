import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const draft = JSON.parse(await readFile(path.resolve('creative/planning/matrix-draft.json'), 'utf8'));

const copyFixes = new Map([
  ['Твой график. Наша система', 'Контент раз в месяц. График под твою жизнь'],
  ['Опыт, построенный на 200+ историях', 'Работали с 200+ моделями по миру'],
  ['Начни creator-работу с командой', 'Начни создавать контент с командой'],
  ['Не ждать месяц: есть аванс', 'После двух недель доступен аванс'],
  ['Один месяц. Результат модели: $25 600', 'Рекордный месяц модели: $25 600'],
  ['Выплаты моделей: $1 000–5 000 в месяц', 'Выплаты моделей: от $1 000 до $5 000 в месяц'],
  ['Результаты моделей: $1 000–5 000/мес', 'Выплаты моделей: от $1 000 до $5 000 в месяц'],
  ['$1 000–5 000 — диапазон выплат моделей', 'Диапазон выплат: от $1 000 до $5 000 в месяц'],
  ['Рекорд Europe Agency — $25 600', 'Рекорд Europe Agency — $25 600 за месяц'],
]);

const funnelByAngle = {
  income: 'F4-B', record: 'F1-B', smartphone: 'F2-B', 'no-experience': 'F2-B',
  'one-month': 'F5-B', flex: 'F4-B', task: 'F1-B', onlyk: 'F3-B', advance: 'F4-B',
  manager: 'F3-B', team: 'F1-B', apartment: 'F3-B', training: 'F2-B',
  'six-years': 'F1-B', 'models-proof': 'F1-B', fit: 'F2-B', check: 'F2-B',
  compare: 'F4-B', telegram: 'F5-B', identity: 'F5-B',
};

const preferredCta = {
  fit: 'Проверить формат', check: 'Проверить формат', compare: 'Проверить формат',
  telegram: 'Оставить заявку', 'one-month': 'Узнать детали', income: 'Узнать детали',
  record: 'Узнать детали', onlyk: 'Узнать детали',
};

const firstWaveAngles = new Set(['onlyk', 'one-month', 'smartphone']);
const secondWaveAngles = new Set(['income', 'no-experience', 'fit', 'task', 'training']);
const highRiskAngles = new Set(['record']);
const mediumRiskAngles = new Set(['income', 'advance']);

const final = draft.map((row, index) => {
  const hook = copyFixes.get(row.hook) ?? row.hook;
  const cta = preferredCta[row.angle] ?? (index % 2 === 0 ? 'Оставить заявку' : 'Узнать детали');
  let testWave = 4;
  if (firstWaveAngles.has(row.angle)) testWave = 1;
  else if (secondWaveAngles.has(row.angle)) testWave = 2;
  else if (row.angle === 'record') testWave = 5;
  else testWave = 3;
  return {
    ...row,
    hook,
    cta,
    funnel: funnelByAngle[row.angle],
    riskTier: highRiskAngles.has(row.angle) ? 'high' : mediumRiskAngles.has(row.angle) ? 'medium' : 'low',
    testWave,
    launchPriority: testWave === 1 ? 'primary' : testWave === 5 ? 'holdback' : 'library',
    status: 'approved-for-render',
  };
});

const ids = new Set(final.map((row) => row.id));
const combined = new Set(final.map((row) => `${row.hook}\n${row.subhead}\n${row.cta}`));
if (final.length !== 100 || ids.size !== 100 || combined.size !== 100) {
  throw new Error('Final matrix uniqueness gate failed');
}
for (const row of final) {
  const copy = `${row.hook} ${row.subhead}`;
  if (/18\+|SFW|гарантирован/ui.test(copy)) throw new Error(`${row.id}: banned copy`);
  if (/онлик/u.test(copy)) throw new Error(`${row.id}: Онлик must start with uppercase`);
  if (row.hook.length > 68 || row.subhead.length > 100) throw new Error(`${row.id}: copy too long`);
}

await writeFile(path.resolve('creative/planning/matrix-final.json'), `${JSON.stringify(final, null, 2)}\n`);
const header = ['id', 'family', 'angle', 'hook', 'subhead', 'cta', 'funnel', 'assetRole', 'riskTier', 'testWave', 'launchPriority'];
const escapeCsv = (value) => `"${String(value).replaceAll('"', '""')}"`;
const csv = [header.join(','), ...final.map((row) => header.map((key) => escapeCsv(row[key])).join(','))].join('\n');
await writeFile(path.resolve('creative/planning/matrix-final.csv'), `${csv}\n`);

console.log('Final matrix passed: 100 unique creatives, copy gates clean.');
