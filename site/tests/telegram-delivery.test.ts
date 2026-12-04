import assert from 'node:assert/strict';
import test from 'node:test';
import { deliverTelegramRecipients } from '../lib/telegram-delivery.ts';

const key = async (chatId: string) => `key:${chatId}`;

test('checkpoints each successful recipient and skips it on retry', async () => {
  const checkpoints: string[][] = [];
  const firstCalls: string[] = [];

  await assert.rejects(deliverTelegramRecipients({
    chatIds: ['A', 'B'],
    recipientKey: key,
    send: async (chatId) => {
      firstCalls.push(chatId);
      if (chatId === 'B') throw new Error('temporary failure');
    },
    checkpoint: async (values) => { checkpoints.push(values); },
  }), /temporary failure/);

  assert.deepEqual(firstCalls, ['A', 'B']);
  assert.deepEqual(checkpoints, [['key:A']]);

  const retryCalls: string[] = [];
  const delivered = await deliverTelegramRecipients({
    chatIds: ['A', 'B'],
    deliveredRecipientKeys: checkpoints.at(-1),
    recipientKey: key,
    send: async (chatId) => { retryCalls.push(chatId); },
    checkpoint: async (values) => { checkpoints.push(values); },
  });

  assert.deepEqual(retryCalls, ['B']);
  assert.deepEqual(delivered, ['key:A', 'key:B']);
});

test('deduplicates destinations and sends nothing when all are checkpointed', async () => {
  const calls: string[] = [];
  await deliverTelegramRecipients({
    chatIds: [' A ', 'A', 'B'],
    deliveredRecipientKeys: ['key:A', 'key:B'],
    recipientKey: key,
    send: async (chatId) => { calls.push(chatId); },
    checkpoint: async () => {},
  });
  assert.deepEqual(calls, []);
});

test('does not checkpoint a failed first recipient', async () => {
  let checkpoints = 0;
  await assert.rejects(deliverTelegramRecipients({
    chatIds: ['A'],
    recipientKey: key,
    send: async () => { throw new Error('failed'); },
    checkpoint: async () => { checkpoints += 1; },
  }), /failed/);
  assert.equal(checkpoints, 0);
});
