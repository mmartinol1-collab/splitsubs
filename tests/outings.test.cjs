const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// Test the production TS module directly without adding a test runtime dependency.
const filename = path.resolve(__dirname, '../src/outings/model.ts');
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = module.paths;
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, filename);
const { parseMoney, formatMoney, calculateSplit, validateOuting, todayISO, dateFromISO, buildOutingReminderCandidates, readOutings, newId } = loaded.exports;

const fixture = overrides => ({
  id: 'meal-1', title: 'Almuerzo del domingo', date: '2026-09-20', mode: 'equal', createdAt: '2026-09-20T12:00:00.000Z',
  participants: [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bruno' }, { id: 'c', name: 'Carla' }],
  items: [{ id: 'lomo', name: 'Lomo saltado', quantity: 1, totalCents: 10000, participantIds: [] }],
  ...overrides,
});
const amounts = result => result.shares.map(person => person.amountCents);

test('parses decimal money exactly, including comma, soles prefix and one cent', () => {
  for (const [input, expected] of [['12,30',1230],['S/ 12.30',1230],['S/. 12.3',1230],['0.01',1],['0005',500],[12.3,1230],['1000000',100000000]]) {
    assert.equal(parseMoney(input), expected, String(input));
  }
  for (const input of ['', '0', '-1', '+1', '12.345', '1,000', '1,234.56', '1e2', '1.2.3', '12 soles', '1000000.01', NaN, Infinity, null, {}, [], 0.1 + 0.2]) {
    assert.equal(parseMoney(input), null, String(input));
  }
  assert.equal(formatMoney(1), 'S/ 0.01');
  assert.equal(formatMoney(0), 'S/ 0.00');
  assert.equal(formatMoney(NaN), 'S/ —');
});

test('equal split allocates every cent and never differs by more than one', () => {
  const result = calculateSplit(fixture());
  assert.deepEqual(result.errors, []);
  assert.deepEqual(amounts(result), [3334,3333,3333]);
  assert.equal(result.totalCents, 10000);
  assert.equal(result.shares.reduce((sum, share) => sum + share.amountCents, 0), result.totalCents);
});

test('multiple remainder lines stay equitable in total and preserve item accounting', () => {
  const outing = fixture({items: Array.from({length: 7}, (_, i) => ({id: `tiny-${i}`, name: 'Cargo', quantity: 1, totalCents: 2, participantIds: []}))});
  const result = calculateSplit(outing);
  assert.deepEqual(amounts(result), [5,5,4]);
  for (const item of outing.items) assert.equal(result.shares.reduce((sum, share) => sum + share.items.find(line => line.itemId === item.id).amountCents, 0), item.totalCents);
  for (const share of result.shares) assert.equal(share.items.reduce((sum, item) => sum + item.amountCents, 0), share.amountCents);
});

test('specific dishes and a shared jar are allocated only to the selected people', () => {
  const outing = fixture({mode: 'items', items: [
    { id:'lomo', name:'Lomo saltado', quantity:1, totalCents:3500, participantIds:['a'] },
    { id:'pollo', name:'Pollo', quantity:2, totalCents:4800, participantIds:['b','c'] },
    { id:'jarra', name:'Jarra de chicha', quantity:1, totalCents:1501, participantIds:['c','a'] },
  ]});
  const result = calculateSplit(outing);
  assert.deepEqual(amounts(result), [4251,2400,3150]);
  assert.equal(result.totalCents, 9801); // 2 pollos cost 4800 in total, not 9600.
  assert.deepEqual(result.shares[1].items.map(item => item.itemId), ['pollo']);
});

test('equal mode needs no item assignment and one participant can pay all', () => {
  assert.deepEqual(amounts(calculateSplit(fixture({ participants:[{id:'a',name:'Ana'}] }))), [10000]);
});

test('unassigned dishes, stale assignees and duplicate assignees fail explicitly', () => {
  for (const participantIds of [[], ['missing'], ['a','a']]) {
    const outing = fixture({mode:'items',items:[{id:'x',name:'Plato',quantity:1,totalCents:100,participantIds}]});
    const result = calculateSplit(outing);
    assert.ok(result.errors.length);
    assert.deepEqual(result.shares, []);
  }
});

test('invalid money, quantity, duplicate ids and ambiguous names cannot create debts', () => {
  for (const totalCents of [0,-1,NaN,Infinity,0.5,100000001,Number.MAX_SAFE_INTEGER]) {
    const outing = fixture(); outing.items[0].totalCents = totalCents;
    assert.ok(validateOuting(outing).length, String(totalCents));
  }
  for (const quantity of [0,-1,0.5,NaN,1000]) {
    const outing = fixture(); outing.items[0].quantity = quantity;
    assert.ok(validateOuting(outing).length);
  }
  for (const participants of [[{id:'a',name:'Ana'},{id:'a',name:'Bruno'}],[{id:'a',name:'  José '},{id:'b',name:'JOSE'}]]) {
    assert.ok(validateOuting(fixture({participants})).length);
  }
  const outing = fixture(); outing.items.push({...outing.items[0]});
  assert.ok(validateOuting(outing).length);
  assert.ok(validateOuting(fixture({items:[{id:'one',name:'A',quantity:1,totalCents:60000000,participantIds:[]},{id:'two',name:'B',quantity:1,totalCents:60000000,participantIds:[]}]})).length);
});

test('calendar parser rejects overflow dates and retains local day and leap days', () => {
  for (const day of ['2026-02-29','2026-02-30','2026-13-01','2026-00-01','2026-01-00','2026-9-1','garbage']) assert.equal(dateFromISO(day),null,day);
  assert.equal(todayISO(dateFromISO('2028-02-29')), '2028-02-29');
  assert.equal(dateFromISO('2026-09-20').getHours(), 12);
  const outing = fixture(); outing.participants[0].dueDate = '2026-02-30';
  assert.ok(validateOuting(outing).length);
});

test('ledger round trip preserves allocations, paid state, dates and receipt', () => {
  const outing = fixture({receiptUri:'file:///receipt.jpg',receiptText:'Lomo 100.00'});
  outing.participants[0].paidAt = '2026-09-20T19:00:00.000Z';
  outing.participants[1].dueDate = '2026-09-25';
  const restored = readOutings(JSON.parse(JSON.stringify([outing])));
  assert.deepEqual(restored, [outing]);
  assert.deepEqual(calculateSplit(restored[0]), calculateSplit(outing));
  assert.throws(() => readOutings([outing,outing]), /mismo identificador/);
  assert.throws(() => readOutings({}), /formato/);
  assert.throws(() => readOutings([null]), /salida guardada/);
});

test('reminders name person, meal day and amount and use local 09:00', () => {
  const outing = fixture(); outing.participants[0].dueDate = '2026-09-25';
  const now = new Date(2026,8,20,10);
  const [reminder] = buildOutingReminderCandidates([outing], now);
  assert.ok(reminder.identifier.startsWith('splitsubs-outing:'));
  assert.match(reminder.body, /Ana te debe S\/ 33\.34/);
  assert.match(reminder.body, /20/);
  assert.match(reminder.body, /Almuerzo del domingo/);
  assert.equal(todayISO(reminder.date), '2026-09-25');
  assert.equal(reminder.date.getHours(),9);
  assert.deepEqual(reminder.data,{outingId:'meal-1',personId:'a'});
  assert.equal(buildOutingReminderCandidates([outing],now)[0].identifier,reminder.identifier);
});

test('paying removes reminder; changing date replaces id; records cannot collide', () => {
  const outing = fixture(); outing.participants[0].dueDate = '2026-09-25';
  const now = new Date(2026,8,20,10);
  const oldId = buildOutingReminderCandidates([outing],now)[0].identifier;
  outing.participants[0].dueDate = '2026-09-26';
  assert.notEqual(buildOutingReminderCandidates([outing],now)[0].identifier,oldId);
  const other = {...outing,id:'meal-2'};
  assert.equal(new Set(buildOutingReminderCandidates([outing,other],now).map(item=>item.identifier)).size,2);
  outing.participants[0].paidAt = '2026-09-20T20:00:00.000Z';
  assert.deepEqual(buildOutingReminderCandidates([outing],now),[]);
});

test('today and overdue dates become a single catch-up minute; zero debts stay quiet', () => {
  const outing = fixture(); outing.participants[0].dueDate = '2026-09-19';
  outing.participants[1].dueDate = '2026-09-20';
  const now = new Date(2026,8,20,10,30);
  const reminders = buildOutingReminderCandidates([outing,outing],now);
  assert.equal(reminders.length,2);
  assert.ok(reminders.every(item => item.date.getTime() === now.getTime() + 60000));
  const nextDay = new Date(2026,8,21,10,30);
  assert.deepEqual(reminders.map(item=>item.identifier),buildOutingReminderCandidates([outing],nextDay).map(item=>item.identifier));
  outing.mode = 'items'; outing.items[0].participantIds = ['c'];
  assert.deepEqual(buildOutingReminderCandidates([outing],now),[]);
});

test('generated record identifiers do not collide in one clock tick', () => {
  assert.equal(new Set(Array.from({length:1000},()=>newId('person'))).size,1000);
});
