import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agreementLink } from '../src/agreement.js';
test('agreement link resolves local published page', () => {
  assert.equal(agreementLink('/agreement.html','http://localhost:5173/'), 'http://localhost:5173/agreement.html');
});
test('agreement notice rejects script links and embedded credentials', () => {
  for (const link of ['javascript:alert(1)','data:text/html,hello','https://user:password@example.com/']) assert.equal(agreementLink(link,'http://localhost/'), null);
});
test('agreement notice allows an explicitly configured HTTPS document', () => {
  assert.equal(agreementLink('https://example.com/terms','http://localhost/'), 'https://example.com/terms');
});
