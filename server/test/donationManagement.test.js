import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import Donation from '../src/models/Donation.js';
import FoodRequest from '../src/models/FoodRequest.js';
import donationRoutes from '../src/routes/donationRoutes.js';
import {
  cancelDonation,
  deleteDonation,
  getDonationImagePaths,
  loadOwnedAvailableDonation,
  updateDonation
} from '../src/controllers/donationController.js';
import { protect } from '../src/middleware/authMiddleware.js';

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function invoke(handler, req) {
  return new Promise((resolve, reject) => {
    const res = makeResponse();
    res.json = body => {
      res.body = body;
      resolve(res);
      return res;
    };
    handler(req, res, reject);
  });
}

function makeDonation(overrides = {}) {
  return {
    _id: 'donation-1',
    donor: { equals: id => id === 'donor-1' },
    title: 'Lunch',
    description: 'Fresh lunch boxes',
    foodType: 'Prepared meal',
    quantity: 20,
    unit: 'servings',
    pickupAddress: 'Main street',
    city: 'Hyderabad',
    pickupBy: new Date(Date.now() + 60 * 60 * 1000),
    status: 'available',
    images: [],
    async save() {},
    ...overrides
  };
}

function restoreAfter(testContext, originals) {
  testContext.after(() => {
    for (const [object, key, value] of originals) object[key] = value;
  });
}

const uploadDirectory = resolve(fileURLToPath(new URL('../uploads/', import.meta.url)));

test('owner preflight rejects non-owners and unavailable donations before uploads', async t => {
  const originalFindById = Donation.findById;
  restoreAfter(t, [[Donation, 'findById', originalFindById]]);
  const donation = makeDonation();
  Donation.findById = async () => donation;

  const nonOwner = await invoke(loadOwnedAvailableDonation, {
    params: { id: donation._id },
    user: { _id: 'another-donor' }
  });
  assert.equal(nonOwner.statusCode, 403);

  donation.status = 'completed';
  const completed = await invoke(loadOwnedAvailableDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' }
  });
  assert.equal(completed.statusCode, 400);
});

test('PATCH and cancel routes require donor auth and check owner eligibility before Multer', () => {
  const patch = donationRoutes.stack.find(layer => layer.route?.path === '/:id' && layer.route.methods.patch)?.route;
  assert.ok(patch);
  assert.equal(patch.stack[0].handle, protect);
  assert.equal(typeof patch.stack[1].handle, 'function');
  assert.equal(patch.stack[2].handle, loadOwnedAvailableDonation);
  assert.equal(typeof patch.stack[3].handle, 'function');

  const cancel = donationRoutes.stack.find(layer => layer.route?.path === '/:id/cancel')?.route;
  assert.ok(cancel);
  assert.equal(cancel.stack[0].handle, protect);
  assert.equal(typeof cancel.stack[1].handle, 'function');

  const permanentDelete = donationRoutes.stack.find(layer => layer.route?.path === '/:id/permanent')?.route;
  assert.ok(permanentDelete);
  assert.equal(permanentDelete.methods.delete, true);
  assert.equal(permanentDelete.stack[0].handle, protect);
});

test('owner can edit fields, retain selected existing images, and add an image', async t => {
  const originalFindById = Donation.findById;
  restoreAfter(t, [[Donation, 'findById', originalFindById]]);
  const donation = makeDonation({ images: ['/uploads/123e4567-e89b-12d3-a456-426614174000.jpg', '/uploads/123e4567-e89b-12d3-a456-426614174001.png'] });
  let saveCount = 0;
  donation.save = async () => { saveCount += 1; };
  Donation.findById = async () => donation;

  const res = await invoke(updateDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' },
    body: {
      title: 'Updated lunch',
      description: donation.description,
      foodType: donation.foodType,
      quantity: '15',
      unit: 'boxes',
      pickupAddress: donation.pickupAddress,
      city: donation.city,
      pickupBy: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      keepImages: JSON.stringify([donation.images[1]])
    },
    files: [{ filename: '123e4567-e89b-12d3-a456-426614174002.webp', path: 'new-upload' }]
  });

  assert.equal(res.statusCode, 200);
  assert.equal(donation.title, 'Updated lunch');
  assert.equal(donation.quantity, '15');
  assert.equal(donation.unit, 'boxes');
  assert.deepEqual(donation.images, [
    '/uploads/123e4567-e89b-12d3-a456-426614174001.png',
    '/uploads/123e4567-e89b-12d3-a456-426614174002.webp'
  ]);
  assert.equal(saveCount, 1);
});

test('legacy JSON edits preserve current images and invalid deadlines are rejected', async t => {
  const originalFindById = Donation.findById;
  restoreAfter(t, [[Donation, 'findById', originalFindById]]);
  const originalImage = '/uploads/123e4567-e89b-12d3-a456-426614174000.jpg';
  const donation = makeDonation({ images: [originalImage] });
  let saveCount = 0;
  donation.save = async () => { saveCount += 1; };
  Donation.findById = async () => donation;

  const legacyEdit = await invoke(updateDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' },
    body: { title: 'Legacy JSON edit' },
    files: []
  });
  assert.equal(legacyEdit.statusCode, 200);
  assert.deepEqual(donation.images, [originalImage]);

  const invalidEdit = await invoke(updateDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' },
    body: { pickupBy: new Date(Date.now() - 1000).toISOString() },
    files: []
  });
  assert.equal(invalidEdit.statusCode, 400);
  assert.equal(saveCount, 1);
});

test('editing removes only files omitted from the retained image list', async t => {
  const originalFindById = Donation.findById;
  restoreAfter(t, [[Donation, 'findById', originalFindById]]);
  const removedFilename = `${randomUUID()}.jpg`;
  const retainedFilename = `${randomUUID()}.png`;
  const removedPath = resolve(uploadDirectory, removedFilename);
  const retainedPath = resolve(uploadDirectory, retainedFilename);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(removedPath, 'owned image');
  await writeFile(retainedPath, 'retained image');
  t.after(async () => {
    await rm(removedPath, { force: true });
    await rm(retainedPath, { force: true });
  });
  const donation = makeDonation({
    images: [`/uploads/${removedFilename}`, `/uploads/${retainedFilename}`]
  });
  Donation.findById = async () => donation;

  const res = await invoke(updateDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' },
    body: { keepImages: JSON.stringify([`/uploads/${retainedFilename}`]) },
    files: []
  });

  assert.equal(res.statusCode, 200);
  await assert.rejects(access(removedPath), { code: 'ENOENT' });
  await access(retainedPath);
});

test('cancel is owner-only, changes status, clears images, and cancels pending requests', async t => {
  const originalFindById = Donation.findById;
  const originalUpdateMany = FoodRequest.updateMany;
  restoreAfter(t, [[Donation, 'findById', originalFindById], [FoodRequest, 'updateMany', originalUpdateMany]]);
  const imageFilename = `${randomUUID()}.jpg`;
  const imagePath = resolve(uploadDirectory, imageFilename);
  const unrelatedFilename = `${randomUUID()}.jpg`;
  const unrelatedPath = resolve(uploadDirectory, unrelatedFilename);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(imagePath, 'donation image');
  await writeFile(unrelatedPath, 'unrelated upload');
  t.after(async () => {
    await rm(imagePath, { force: true });
    await rm(unrelatedPath, { force: true });
  });
  const donation = makeDonation({ images: [`/uploads/${imageFilename}`] });
  let requestFilter;
  Donation.findById = async () => donation;
  FoodRequest.updateMany = async (...args) => { requestFilter = args; };

  const denied = await invoke(cancelDonation, {
    params: { id: donation._id },
    user: { _id: 'another-donor' }
  });
  assert.equal(denied.statusCode, 403);
  assert.equal(donation.status, 'available');

  const cancelled = await invoke(cancelDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' }
  });
  assert.equal(cancelled.statusCode, 200);
  assert.equal(donation.status, 'cancelled');
  assert.deepEqual(donation.images, []);
  assert.deepEqual(requestFilter, [{ donation: donation._id, status: 'pending' }, { status: 'cancelled' }]);
  await assert.rejects(access(imagePath), { code: 'ENOENT' });
  await access(unrelatedPath);
});

test('completed donations cannot be cancelled', async t => {
  const originalFindById = Donation.findById;
  restoreAfter(t, [[Donation, 'findById', originalFindById]]);
  const donation = makeDonation({ status: 'completed' });
  Donation.findById = async () => donation;
  const res = await invoke(cancelDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' }
  });
  assert.equal(res.statusCode, 400);
  assert.equal(donation.status, 'completed');
});

test('permanent delete removes only the owned donation and its request records', async t => {
  const originalFindById = Donation.findById;
  const originalDeleteOne = Donation.deleteOne;
  const originalDeleteMany = FoodRequest.deleteMany;
  restoreAfter(t, [
    [Donation, 'findById', originalFindById],
    [Donation, 'deleteOne', originalDeleteOne],
    [FoodRequest, 'deleteMany', originalDeleteMany]
  ]);
  const imageFilename = `${randomUUID()}.webp`;
  const imagePath = resolve(uploadDirectory, imageFilename);
  const unrelatedFilename = `${randomUUID()}.webp`;
  const unrelatedPath = resolve(uploadDirectory, unrelatedFilename);
  await mkdir(uploadDirectory, { recursive: true });
  await writeFile(imagePath, 'donation image');
  await writeFile(unrelatedPath, 'unrelated upload');
  t.after(async () => {
    await rm(imagePath, { force: true });
    await rm(unrelatedPath, { force: true });
  });
  const donation = makeDonation({ status: 'completed', images: [`/uploads/${imageFilename}`] });
  let donationFilter;
  let requestFilter;
  Donation.findById = async () => donation;
  Donation.deleteOne = async filter => {
    donationFilter = filter;
    return { deletedCount: 1 };
  };
  FoodRequest.deleteMany = async filter => { requestFilter = filter; };

  const denied = await invoke(deleteDonation, {
    params: { id: donation._id },
    user: { _id: 'another-donor' }
  });
  assert.equal(denied.statusCode, 403);

  const deleted = await invoke(deleteDonation, {
    params: { id: donation._id },
    user: { _id: 'donor-1' }
  });
  assert.equal(deleted.statusCode, 200);
  assert.deepEqual(donationFilter, { _id: donation._id, donor: 'donor-1' });
  assert.deepEqual(requestFilter, { donation: donation._id });
  await assert.rejects(access(imagePath), { code: 'ENOENT' });
  await access(unrelatedPath);
});

test('image cleanup paths include only generated upload filenames', () => {
  assert.deepEqual(getDonationImagePaths([
    '/uploads/123e4567-e89b-42d3-a456-426614174000.jpg',
    '/uploads/../secret.jpg',
    '/uploads/not-a-generated-name.jpg',
    'https://example.test/image.jpg'
  ]), [
    resolve(fileURLToPath(new URL('../uploads/', import.meta.url)), '123e4567-e89b-42d3-a456-426614174000.jpg')
  ]);
});
