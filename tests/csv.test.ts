import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from '../app/libs/csv.ts';

test('writes the labels, then one line per row, in the order of the columns', () => {
  const columns = [{ key: 'date', label: 'Date' }, { key: 'wti', label: 'WTI ($)', digits: 2 }];
  assert.equal(toCsv(columns, [{ wti: 80.931, date: '2026-12-24' }]), 'Date,WTI ($)\r\n2026-12-24,80.931\r\n');
});

test('quotes text that would break the columns, and leaves missing values empty', () => {
  const columns = [{ key: 'a', label: 'a' }, { key: 'b', label: 'b' }];
  const rows = [{ a: 'one, two', b: 'say "hi"' }, { a: null }, { a: 0, b: false }];
  assert.equal(toCsv(columns, rows), 'a,b\r\n"one, two","say ""hi"""\r\n,\r\n0,false\r\n');
});
