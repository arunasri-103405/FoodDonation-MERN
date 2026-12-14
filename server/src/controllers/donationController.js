import Donation from '../models/Donation.js';
import FoodRequest from '../models/FoodRequest.js';
import { unlink } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { asyncHandler } from '../utils/asyncHandler.js';

const uploadDirectory = resolve(fileURLToPath(new URL('../../uploads/', import.meta.url)));

async function removeUploadedFiles(files) {
  await Promise.all(files.map(async file => {
    try {
      await unlink(file.path);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }));
}

export function getDonationImagePaths(images) {
  const files = images
    .filter(image => typeof image === 'string' && image.startsWith('/uploads/'))
    .map(image => {
      const filename = image.slice('/uploads/'.length);
      if (filename !== basename(filename) || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}\.(jpg|png|webp)$/i.test(filename)) return null;
      const path = resolve(uploadDirectory, filename);
      return path.startsWith(`${uploadDirectory}${sep}`) ? { path } : null;
    })
    .filter(Boolean);
  return files.map(file => file.path);
}

async function removeDonationImages(images) {
  const files = getDonationImagePaths(images).map(path => ({ path }));
  await removeUploadedFiles(files);
}

export const listDonations = asyncHandler(async (req, res) => {
  const { city, q, foodType } = req.query;
  const filter = { status: 'available', pickupBy: { $gt: new Date() } };
  if (city) filter.city = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (foodType) filter.foodType = foodType;
  if (q) filter.$or = ['title', 'description'].map(key => ({ [key]: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }));
  const donations = await Donation.find(filter).select('-pickupAddress').populate('donor', 'name organisation').sort({ createdAt: -1 }).limit(100);
  res.json({ donations });
});
export const listMyDonations = asyncHandler(async (req, res) => {
  const donations = await Donation.find({ donor: req.user._id }).sort({ createdAt: -1 });
  res.json({ donations });
});
export const loadOwnedAvailableDonation = asyncHandler(async (req, res, next) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  if (!donation.donor.equals(req.user._id)) return res.status(403).json({ message: 'You can only manage your own donations.' });
  if (donation.status !== 'available') return res.status(400).json({ message: 'Only available donations can be managed.' });
  req.donation = donation;
  next();
});
export const getDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id).populate('donor', 'name organisation');
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  const donorId = donation.donor?._id || donation.donor;
  let canViewPickupAddress = Boolean(req.user && String(donorId) === String(req.user._id));
  if (!canViewPickupAddress && req.user?.role === 'recipient') {
    const approvedRequest = await FoodRequest.findOne({
      donation: donation._id,
      recipient: req.user._id,
      status: 'approved'
    }).select('_id');
    canViewPickupAddress = Boolean(approvedRequest);
  }
  const result = typeof donation.toObject === 'function' ? donation.toObject() : { ...donation };
  if (!canViewPickupAddress) delete result.pickupAddress;
  res.json({ donation: result });
});
export const createDonation = asyncHandler(async (req, res) => {
  const files = req.files || [];
  const { title, description, foodType, quantity, unit, pickupAddress, city, pickupBy } = req.body;
  if (!title || !description || !foodType || !quantity || !pickupAddress || !city || !pickupBy) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'Please complete all required fields.' });
  }
  if (new Date(pickupBy) <= new Date()) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'Pickup deadline must be in the future.' });
  }
  const images = files.map(file => `/uploads/${file.filename}`);
  let donation;
  try {
    donation = await Donation.create({
      title, description, foodType, quantity, unit, pickupAddress, city, pickupBy,
      images, donor: req.user._id
    });
  } catch (error) {
    try {
      await removeUploadedFiles(files);
    } catch (cleanupError) {
      console.error('Failed to remove donation uploads after a creation error.', cleanupError);
    }
    throw error;
  }
  res.status(201).json({ donation });
});
export const updateDonation = asyncHandler(async (req, res) => {
  const files = req.files || [];
  const donation = await Donation.findById(req.params.id);
  if (!donation) {
    await removeUploadedFiles(files);
    return res.status(404).json({ message: 'Donation not found.' });
  }
  if (!donation.donor.equals(req.user._id)) {
    await removeUploadedFiles(files);
    return res.status(403).json({ message: 'You can only edit your own donations.' });
  }
  if (donation.status !== 'available') {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'Only available donations can be edited.' });
  }
  const allowed = ['title', 'description', 'foodType', 'quantity', 'unit', 'pickupAddress', 'city', 'pickupBy'];
  for (const key of allowed) if (req.body[key] !== undefined) donation[key] = req.body[key];
  if (!donation.title || !donation.description || !donation.foodType || !donation.quantity || !donation.pickupAddress || !donation.city || !donation.pickupBy) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'Please complete all required fields.' });
  }
  if (Number(donation.quantity) < 1 || Number(donation.quantity) > 10000 || !Number.isFinite(Number(donation.quantity))) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'Quantity must be between 1 and 10000.' });
  }
  if (!Number.isFinite(new Date(donation.pickupBy).getTime()) || new Date(donation.pickupBy) <= new Date()) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'Pickup deadline must be in the future.' });
  }

  const originalImages = [...(donation.images || [])];
  let retainedImages = originalImages;
  if (req.body.keepImages !== undefined) {
    if (typeof req.body.keepImages === 'string') {
      try {
        retainedImages = JSON.parse(req.body.keepImages);
      } catch {
        await removeUploadedFiles(files);
        return res.status(400).json({ message: 'The retained image list is invalid.' });
      }
    } else {
      retainedImages = req.body.keepImages;
    }
    if (!Array.isArray(retainedImages) || new Set(retainedImages).size !== retainedImages.length || retainedImages.some(image => !originalImages.includes(image))) {
      await removeUploadedFiles(files);
      return res.status(400).json({ message: 'You can only retain images already attached to this donation.' });
    }
  }
  if (retainedImages.length + files.length > 3) {
    await removeUploadedFiles(files);
    return res.status(400).json({ message: 'A donation can have up to 3 images.' });
  }
  const removedImages = originalImages.filter(image => !retainedImages.includes(image));
  donation.images = [...retainedImages, ...files.map(file => `/uploads/${file.filename}`)];
  try {
    await donation.save();
  } catch (error) {
    try {
      await removeUploadedFiles(files);
    } catch (cleanupError) {
      console.error('Failed to remove newly uploaded images after an edit error.', cleanupError);
    }
    throw error;
  }
  await removeDonationImages(removedImages);
  res.json({ donation });
});
export const cancelDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  if (!donation.donor.equals(req.user._id)) return res.status(403).json({ message: 'You can only cancel your own donations.' });
  if (donation.status !== 'available') return res.status(400).json({ message: 'Only available donations can be cancelled.' });
  const images = donation.images || [];
  donation.status = 'cancelled';
  donation.images = [];
  await donation.save();
  await FoodRequest.updateMany({ donation: donation._id, status: 'pending' }, { status: 'cancelled' });
  await removeDonationImages(images);
  res.json({ message: 'Donation cancelled.' });
});
export const deleteDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  if (!donation.donor.equals(req.user._id)) return res.status(403).json({ message: 'You can only delete your own donations.' });

  const deletion = await Donation.deleteOne({ _id: donation._id, donor: req.user._id });
  if (!deletion.deletedCount) return res.status(404).json({ message: 'Donation not found.' });
  await FoodRequest.deleteMany({ donation: donation._id });
  await removeDonationImages(donation.images || []);
  res.json({ message: 'Donation permanently deleted.' });
});
