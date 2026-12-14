import assert from 'node:assert/strict';
import test from 'node:test';
import Donation from '../src/models/Donation.js';
import FoodRequest from '../src/models/FoodRequest.js';
import donationRoutes from '../src/routes/donationRoutes.js';
import { protect, optionalProtect } from '../src/middleware/authMiddleware.js';
import { getDonation, listDonations, listMyDonations } from '../src/controllers/donationController.js';
import { myRequests } from '../src/controllers/requestController.js';
import { summary } from '../src/controllers/dashboardController.js';

function response() {
  return {
    body: null,
    statusCode: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('my donations query is scoped to the logged-in donor and retains all statuses', async () => {
  const originalFind = Donation.find;
  const donorId = 'donor-123';
  const donations = [
    { _id: '1', donor: donorId, status: 'cancelled', pickupBy: new Date('2020-01-01') },
    { _id: '2', donor: donorId, status: 'available', pickupBy: new Date('2099-01-01') }
  ];
  let receivedFilter;
  Donation.find = filter => {
    receivedFilter = filter;
    return {
      sort: sort => {
        assert.deepEqual(sort, { createdAt: -1 });
        return Promise.resolve(donations);
      }
    };
  };
  try {
    const res = response();
    await listMyDonations({ user: { _id: donorId } }, res, error => { throw error; });
    assert.deepEqual(receivedFilter, { donor: donorId });
    assert.deepEqual(res.body.donations, donations);
    assert.equal(res.body.donations[0].status, 'cancelled');
    assert.equal(res.body.donations[0].pickupBy, donations[0].pickupBy);
  } finally {
    Donation.find = originalFind;
  }
});

test('GET /my requires authentication and donor authorization before listing', () => {
  const route = donationRoutes.stack.find(layer => layer.route?.path === '/my')?.route;
  assert.ok(route);
  assert.equal(route.methods.get, true);
  assert.equal(route.stack[0].handle, protect);

  const roleGuard = route.stack[1].handle;
  assert.equal(typeof roleGuard, 'function');
  const res = response();
  roleGuard({ user: { role: 'recipient' } }, res, () => assert.fail('recipient unexpectedly passed donor authorization'));
  assert.equal(res.statusCode, 403);
});

test('public donation details use optional authentication', () => {
  const route = donationRoutes.stack.find(layer => layer.route?.path === '/:id' && layer.route.methods.get)?.route;
  assert.ok(route);
  assert.equal(route.stack[0].handle, optionalProtect);
});

test('public donation listings explicitly exclude pickup addresses', async () => {
  const originalFind = Donation.find;
  let selectedFields;
  Donation.find = () => ({
    select(fields) {
      selectedFields = fields;
      return this;
    },
    populate() { return this; },
    sort() { return this; },
    limit: async () => [{ _id: 'donation-1', title: 'Lunch' }]
  });
  try {
    const res = response();
    await listDonations({ query: {} }, res, error => { throw error; });
    assert.equal(selectedFields, '-pickupAddress');
    assert.equal('pickupAddress' in res.body.donations[0], false);
  } finally {
    Donation.find = originalFind;
  }
});

test('public donation search matches title or description case-insensitively and supports food category', async () => {
  const originalFind = Donation.find;
  const future = new Date(Date.now() + 60 * 60 * 1000);
  const fixtures = [
    { _id: 'cakes', title: 'Cakes', description: 'Freshly baked treats', foodType: 'Bakery', status: 'available', pickupBy: future },
    { _id: 'apples', title: 'Fresh fruit basket', description: 'Includes sweet apples', foodType: 'Fruits & vegetables', status: 'available', pickupBy: future },
    { _id: 'reserved-cakes', title: 'Cakes', description: 'Already reserved', foodType: 'Bakery', status: 'reserved', pickupBy: future }
  ];
  Donation.find = filter => {
    const matches = fixtures.filter(donation => {
      const matchesSearch = !filter.$or || filter.$or.some(condition => {
        const [field, expression] = Object.entries(condition)[0];
        return expression.test(donation[field]);
      });
      return matchesSearch
        && donation.status === filter.status
        && donation.pickupBy > filter.pickupBy.$gt
        && (!filter.foodType || donation.foodType === filter.foodType);
    });
    return {
      select() { return this; },
      populate() { return this; },
      sort() { return this; },
      limit: async () => matches
    };
  };
  try {
    const search = async query => {
      const res = response();
      await listDonations({ query }, res, error => { throw error; });
      return res.body.donations.map(donation => donation._id);
    };
    assert.deepEqual(await search({ q: 'Cakes' }), ['cakes']);
    assert.deepEqual(await search({ q: 'apples' }), ['apples']);
    assert.deepEqual(await search({ q: 'word-not-present' }), []);
    assert.deepEqual(await search({ foodType: 'Bakery' }), ['cakes']);
    assert.deepEqual(await search({}), ['cakes', 'apples']);
  } finally {
    Donation.find = originalFind;
  }
});

test('donation details reveal pickup address only to the donor or an approved recipient', async t => {
  const originalFindById = Donation.findById;
  const originalFindOne = FoodRequest.findOne;
  const donation = {
    _id: 'donation-1',
    donor: { _id: 'donor-1', name: 'Donor' },
    title: 'Lunch',
    pickupAddress: 'Private street address',
    toObject() {
      return {
        _id: this._id,
        donor: this.donor,
        title: this.title,
        pickupAddress: this.pickupAddress
      };
    }
  };
  let requestFilter;
  let requestLookupCount = 0;
  Donation.findById = () => ({ populate: async () => donation });
  FoodRequest.findOne = filter => {
    requestFilter = filter;
    requestLookupCount += 1;
    return { select: async () => ({ _id: 'request-1' }) };
  };
  t.after(() => {
    Donation.findById = originalFindById;
    FoodRequest.findOne = originalFindOne;
  });

  const anonymous = response();
  await getDonation({ params: { id: donation._id } }, anonymous, error => { throw error; });
  assert.equal('pickupAddress' in anonymous.body.donation, false);

  const donor = response();
  await getDonation({ params: { id: donation._id }, user: { _id: 'donor-1', role: 'donor' } }, donor, error => { throw error; });
  assert.equal(donor.body.donation.pickupAddress, 'Private street address');

  const approvedRecipient = response();
  await getDonation({ params: { id: donation._id }, user: { _id: 'recipient-1', role: 'recipient' } }, approvedRecipient, error => { throw error; });
  assert.equal(approvedRecipient.body.donation.pickupAddress, 'Private street address');
  assert.deepEqual(requestFilter, { donation: donation._id, recipient: 'recipient-1', status: 'approved' });

  FoodRequest.findOne = filter => {
    requestFilter = filter;
    requestLookupCount += 1;
    return { select: async () => null };
  };
  const pendingRecipient = response();
  await getDonation({ params: { id: donation._id }, user: { _id: 'recipient-2', role: 'recipient' } }, pendingRecipient, error => { throw error; });
  assert.equal('pickupAddress' in pendingRecipient.body.donation, false);
  assert.equal(requestLookupCount, 2);
  assert.equal(requestFilter.status, 'approved');
});

test('recipient request history exposes pickup address only for approved requests', async t => {
  const originalFind = FoodRequest.find;
  const requestDocuments = [
    { status: 'pending', donation: { title: 'Pending', pickupAddress: 'Private' } },
    { status: 'approved', donation: { title: 'Approved', pickupAddress: 'Private' } }
  ];
  FoodRequest.find = () => ({
    populate() { return this; },
    sort: async () => requestDocuments
  });
  t.after(() => { FoodRequest.find = originalFind; });

  const res = response();
  await myRequests({ user: { _id: 'recipient-1' } }, res, error => { throw error; });
  assert.equal('pickupAddress' in res.body.requests[0].donation, false);
  assert.equal(res.body.requests[1].donation.pickupAddress, 'Private');
});

test('donor Available now count includes only available donations with a future pickup deadline', async () => {
  const originalCountDocuments = Donation.countDocuments;
  const originalFind = Donation.find;
  const originalRequestCount = FoodRequest.countDocuments;
  const filters = [];
  Donation.countDocuments = async filter => {
    filters.push(filter);
    return 1;
  };
  Donation.find = () => ({ distinct: async () => ['donation-1'] });
  FoodRequest.countDocuments = async () => 0;
  try {
    const res = response();
    const before = new Date();
    await summary({ user: { role: 'donor', _id: 'donor-123' } }, res, error => { throw error; });
    const after = new Date();
    assert.equal(filters[1].donor, 'donor-123');
    assert.equal(filters[1].status, 'available');
    assert.ok(filters[1].pickupBy.$gt instanceof Date);
    assert.ok(filters[1].pickupBy.$gt >= before && filters[1].pickupBy.$gt <= after);
    assert.equal(res.body.summary.availableDonations, 1);
  } finally {
    Donation.countDocuments = originalCountDocuments;
    Donation.find = originalFind;
    FoodRequest.countDocuments = originalRequestCount;
  }
});
