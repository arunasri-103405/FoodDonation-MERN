import assert from 'node:assert/strict';
import test from 'node:test';
import { getRequestCardState } from './requestStatus.js';

test('pending requests show a pending badge and disable duplicate requests', () => {
  assert.deepEqual(getRequestCardState('pending'), {
    label: 'Requested ✓',
    disabled: true,
    badge: 'Request Pending'
  });
});

test('rejected and cancelled requests can be submitted again', () => {
  for (const status of ['rejected', 'cancelled']) {
    assert.deepEqual(getRequestCardState(status), {
      label: 'Request food',
      disabled: false,
      badge: null
    });
  }
});

test('approved requests and in-flight submissions are disabled', () => {
  assert.deepEqual(getRequestCardState('approved'), {
    label: 'Approved ✓',
    disabled: true,
    badge: 'Request Approved'
  });
  assert.deepEqual(getRequestCardState(undefined, true), {
    label: 'Sending…',
    disabled: true,
    badge: null
  });
});
