import FoodRequest from '../models/FoodRequest.js';
import Donation from '../models/Donation.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createRequest = asyncHandler(async (req, res) => {
  if (req.user.role !== 'recipient') return res.status(403).json({ message: 'Only recipient accounts can request food.' });
  const donation = await Donation.findById(req.params.id);
  if (!donation || donation.status !== 'available' || donation.pickupBy <= new Date()) return res.status(404).json({ message: 'This donation is no longer available.' });
  if (donation.donor.equals(req.user._id)) return res.status(400).json({ message: 'You cannot request your own donation.' });
  const request = await FoodRequest.create({ donation: donation._id, recipient: req.user._id, message: req.body.message || '' });
  res.status(201).json({ request });
});
export const myRequests = asyncHandler(async (req, res) => {
  const requests = await FoodRequest.find({ recipient: req.user._id }).populate({ path: 'donation', populate: { path: 'donor', select: 'name' } }).sort({ createdAt: -1 });
  res.json({ requests });
});
export const receivedRequests = asyncHandler(async (req, res) => {
  const donations = await Donation.find({ donor: req.user._id }).select('_id');
  const requests = await FoodRequest.find({ donation: { $in: donations.map(d => d._id) } }).populate('recipient', 'name email organisation').populate('donation', 'title city quantity unit').sort({ createdAt: -1 });
  res.json({ requests });
});
export const updateRequestStatus = asyncHandler(async (req, res) => {
  const request = await FoodRequest.findById(req.params.id).populate('donation');
  if (!request) return res.status(404).json({ message: 'Request not found.' });
  if (!request.donation.donor.equals(req.user._id)) return res.status(403).json({ message: 'Only the donor can review this request.' });
  if (!['approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Status must be approved or rejected.' });
  if (request.status !== 'pending') return res.status(400).json({ message: 'This request has already been reviewed.' });
  if (req.body.status === 'approved') {
    const pendingOrApproved = await FoodRequest.findOne({ donation: request.donation._id, status: 'approved' });
    if (pendingOrApproved) return res.status(409).json({ message: 'Another request has already been approved.' });
    request.donation.status = 'reserved';
    await request.donation.save();
    await FoodRequest.updateMany({ donation: request.donation._id, _id: { $ne: request._id }, status: 'pending' }, { status: 'rejected' });
  }
  request.status = req.body.status;
  await request.save();
  res.json({ request });
});
