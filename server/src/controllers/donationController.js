import Donation from '../models/Donation.js';
import FoodRequest from '../models/FoodRequest.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listDonations = asyncHandler(async (req, res) => {
  const { city, q, foodType } = req.query;
  const filter = { status: 'available', pickupBy: { $gt: new Date() } };
  if (city) filter.city = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (foodType) filter.foodType = foodType;
  if (q) filter.$or = ['title', 'description'].map(key => ({ [key]: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }));
  const donations = await Donation.find(filter).populate('donor', 'name organisation').sort({ createdAt: -1 }).limit(100);
  res.json({ donations });
});
export const getDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id).populate('donor', 'name organisation');
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  res.json({ donation });
});
export const createDonation = asyncHandler(async (req, res) => {
  const { title, description, foodType, quantity, unit, pickupAddress, city, pickupBy } = req.body;
  if (!title || !description || !foodType || !quantity || !pickupAddress || !city || !pickupBy) return res.status(400).json({ message: 'Please complete all required fields.' });
  if (new Date(pickupBy) <= new Date()) return res.status(400).json({ message: 'Pickup deadline must be in the future.' });
  const donation = await Donation.create({ title, description, foodType, quantity, unit, pickupAddress, city, pickupBy, donor: req.user._id });
  res.status(201).json({ donation });
});
export const updateDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  if (!donation.donor.equals(req.user._id)) return res.status(403).json({ message: 'You can only edit your own donations.' });
  if (donation.status !== 'available') return res.status(400).json({ message: 'Only available donations can be edited.' });
  const allowed = ['title', 'description', 'foodType', 'quantity', 'unit', 'pickupAddress', 'city', 'pickupBy'];
  for (const key of allowed) if (req.body[key] !== undefined) donation[key] = req.body[key];
  if (donation.pickupBy <= new Date()) return res.status(400).json({ message: 'Pickup deadline must be in the future.' });
  await donation.save();
  res.json({ donation });
});
export const cancelDonation = asyncHandler(async (req, res) => {
  const donation = await Donation.findById(req.params.id);
  if (!donation) return res.status(404).json({ message: 'Donation not found.' });
  if (!donation.donor.equals(req.user._id)) return res.status(403).json({ message: 'You can only cancel your own donations.' });
  donation.status = 'cancelled';
  await donation.save();
  await FoodRequest.updateMany({ donation: donation._id, status: 'pending' }, { status: 'cancelled' });
  res.json({ message: 'Donation cancelled.' });
});
