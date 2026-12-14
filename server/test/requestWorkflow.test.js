import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Donation from '../src/models/Donation.js';
import FoodRequest from '../src/models/FoodRequest.js';
import { createRequest, updateRequestStatus } from '../src/controllers/requestController.js';

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; resolve(this); return this; }
    };
    handler(req, res, reject);
  });
}

function restoreAfter(testContext, originals) {
  testContext.after(() => {
    for (const [object, key, value] of originals) object[key] = value;
  });
}

function makeDonation() {
  return {
    _id: 'donation-1',
    donor: { equals: id => id === 'donor-1' },
    status: 'available',
    pickupBy: new Date(Date.now() + 60 * 60 * 1000)
  };
}

function makeRequest(status = 'pending') {
  return {
    _id: 'request-1',
    donation: 'donation-1',
    recipient: 'recipient-1',
    message: '',
    status
  };
}

function makeReq() {
  return {
    params: { id: 'donation-1' },
    body: { message: 'I can collect this.' },
    user: { _id: 'recipient-1', role: 'recipient' }
  };
}

function makeReviewReq(status = 'approved') {
  return {
    params: { id: 'request-1' },
    body: { status },
    user: { _id: 'donor-1', role: 'donor' }
  };
}

function makeReviewRequest(status = 'pending') {
  return {
    _id: 'request-1',
    status,
    donation: {
      _id: 'donation-1',
      donor: { equals: id => id === 'donor-1' }
    }
  };
}

function mockSession() {
  let transactionCount = 0;
  let ended = false;
  return {
    session: {
      async withTransaction(operation) {
        transactionCount += 1;
        return operation();
      },
      async endSession() { ended = true; }
    },
    get transactionCount() { return transactionCount; },
    get ended() { return ended; }
  };
}

test('first request creates a pending request without reserving the donation', async t => {
  const originals = [
    [Donation, 'findById', Donation.findById],
    [FoodRequest, 'findOne', FoodRequest.findOne],
    [FoodRequest, 'create', FoodRequest.create]
  ];
  restoreAfter(t, originals);
  const donation = makeDonation();
  const request = makeRequest();
  let created;
  Donation.findById = async () => donation;
  FoodRequest.findOne = async () => null;
  FoodRequest.create = async data => { created = data; return request; };

  const res = await invoke(createRequest, makeReq());

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.request, request);
  assert.deepEqual(created, {
    donation: 'donation-1',
    recipient: 'recipient-1',
    message: 'I can collect this.'
  });
  assert.equal(donation.status, 'available');
});

test('an existing pending request cannot be duplicated', async t => {
  const originals = [
    [Donation, 'findById', Donation.findById],
    [FoodRequest, 'findOne', FoodRequest.findOne],
    [FoodRequest, 'create', FoodRequest.create]
  ];
  restoreAfter(t, originals);
  Donation.findById = async () => makeDonation();
  FoodRequest.findOne = async () => makeRequest('pending');
  FoodRequest.create = async () => assert.fail('duplicate request was created');

  const res = await invoke(createRequest, makeReq());

  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /already have an active request/);
});

for (const status of ['rejected', 'cancelled']) {
  test(`a ${status} request can be retried as pending`, async t => {
    const originals = [
      [Donation, 'findById', Donation.findById],
      [FoodRequest, 'findOne', FoodRequest.findOne],
      [FoodRequest, 'findOneAndUpdate', FoodRequest.findOneAndUpdate]
    ];
    restoreAfter(t, originals);
    const existing = makeRequest(status);
    const retried = { ...existing, status: 'pending', message: 'I can collect this.' };
    let updateFilter;
    let update;
    let options;
    Donation.findById = async () => makeDonation();
    FoodRequest.findOne = async () => existing;
    FoodRequest.findOneAndUpdate = async (...args) => {
      [updateFilter, update, options] = args;
      return retried;
    };

    const res = await invoke(createRequest, makeReq());

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.request, retried);
    assert.deepEqual(updateFilter, {
      _id: 'request-1',
      status: { $in: ['rejected', 'cancelled'] }
    });
    assert.deepEqual(update, { $set: { status: 'pending', message: 'I can collect this.' } });
    assert.deepEqual(options, { returnDocument: 'after', runValidators: true });
    assert.equal(makeDonation().status, 'available');
  });
}

test('approval atomically reserves the donation, approves one request, and rejects other pending requests', async t => {
  const originals = [
    [mongoose, 'startSession', mongoose.startSession],
    [FoodRequest, 'findById', FoodRequest.findById],
    [FoodRequest, 'findOne', FoodRequest.findOne],
    [FoodRequest, 'findOneAndUpdate', FoodRequest.findOneAndUpdate],
    [FoodRequest, 'updateMany', FoodRequest.updateMany],
    [Donation, 'updateOne', Donation.updateOne]
  ];
  restoreAfter(t, originals);
  const trackedSession = mockSession();
  const request = makeReviewRequest();
  const approvedRequest = { ...request, status: 'approved' };
  let reservationFilter;
  let reservationUpdate;
  let reservationOptions;
  let approvalFilter;
  let approvalUpdate;
  let approvalOptions;
  let rejectedFilter;
  let rejectedUpdate;
  let rejectedOptions;
  mongoose.startSession = async () => trackedSession.session;
  FoodRequest.findById = () => ({ populate: async () => request });
  FoodRequest.findOne = filter => ({
    session: async session => {
      assert.equal(session, trackedSession.session);
      assert.deepEqual(filter, { donation: 'donation-1', status: 'approved' });
      return null;
    }
  });
  Donation.updateOne = async (...args) => {
    [reservationFilter, reservationUpdate, reservationOptions] = args;
    return { matchedCount: 1 };
  };
  FoodRequest.findOneAndUpdate = async (...args) => {
    [approvalFilter, approvalUpdate, approvalOptions] = args;
    return approvedRequest;
  };
  FoodRequest.updateMany = async (...args) => {
    [rejectedFilter, rejectedUpdate, rejectedOptions] = args;
    return { modifiedCount: 1 };
  };

  const res = await invoke(updateRequestStatus, makeReviewReq());

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.request, approvedRequest);
  assert.equal(trackedSession.transactionCount, 1);
  assert.equal(trackedSession.ended, true);
  assert.deepEqual(reservationFilter, { _id: 'donation-1', donor: 'donor-1', status: 'available' });
  assert.deepEqual(reservationUpdate, { $set: { status: 'reserved' } });
  assert.deepEqual(reservationOptions, { session: trackedSession.session });
  assert.deepEqual(approvalFilter, { _id: 'request-1', donation: 'donation-1', status: 'pending' });
  assert.deepEqual(approvalUpdate, { $set: { status: 'approved' } });
  assert.deepEqual(approvalOptions, { returnDocument: 'after', session: trackedSession.session });
  assert.deepEqual(rejectedFilter, { donation: 'donation-1', _id: { $ne: 'request-1' }, status: 'pending' });
  assert.deepEqual(rejectedUpdate, { $set: { status: 'rejected' } });
  assert.deepEqual(rejectedOptions, { session: trackedSession.session });
});

test('a concurrent approval loses when the donation is no longer available and leaves its request pending', async t => {
  const originals = [
    [mongoose, 'startSession', mongoose.startSession],
    [FoodRequest, 'findById', FoodRequest.findById],
    [FoodRequest, 'findOne', FoodRequest.findOne],
    [FoodRequest, 'findOneAndUpdate', FoodRequest.findOneAndUpdate],
    [FoodRequest, 'updateMany', FoodRequest.updateMany],
    [Donation, 'updateOne', Donation.updateOne]
  ];
  restoreAfter(t, originals);
  const trackedSession = mockSession();
  const request = makeReviewRequest();
  let requestUpdateCalled = false;
  mongoose.startSession = async () => trackedSession.session;
  FoodRequest.findById = () => ({ populate: async () => request });
  FoodRequest.findOne = () => ({ session: async () => null });
  Donation.updateOne = async () => ({ matchedCount: 0 });
  FoodRequest.findOneAndUpdate = async () => { requestUpdateCalled = true; };
  FoodRequest.updateMany = async () => assert.fail('other requests must not be changed');

  const res = await invoke(updateRequestStatus, makeReviewReq());

  assert.equal(res.statusCode, 409);
  assert.match(res.body.message, /no longer available/);
  assert.equal(requestUpdateCalled, false);
  assert.equal(trackedSession.ended, true);
});

test('rejecting a request is a conditional pending-to-rejected update', async t => {
  const originals = [
    [FoodRequest, 'findById', FoodRequest.findById],
    [FoodRequest, 'findOneAndUpdate', FoodRequest.findOneAndUpdate]
  ];
  restoreAfter(t, originals);
  const request = makeReviewRequest();
  const rejectedRequest = { ...request, status: 'rejected' };
  let filter;
  let update;
  let options;
  FoodRequest.findById = () => ({ populate: async () => request });
  FoodRequest.findOneAndUpdate = async (...args) => {
    [filter, update, options] = args;
    return rejectedRequest;
  };

  const res = await invoke(updateRequestStatus, makeReviewReq('rejected'));

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.request, rejectedRequest);
  assert.deepEqual(filter, { _id: 'request-1', donation: 'donation-1', status: 'pending' });
  assert.deepEqual(update, { $set: { status: 'rejected' } });
  assert.deepEqual(options, { returnDocument: 'after' });
});
