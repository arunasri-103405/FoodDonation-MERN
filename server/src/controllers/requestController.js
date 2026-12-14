import mongoose from 'mongoose';
import FoodRequest from '../models/FoodRequest.js';
import Donation from '../models/Donation.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createRequest = asyncHandler(async (req, res) => {
  if (req.user.role !== 'recipient') return res.status(403).json({ message: 'Only recipient accounts can request food.' });
  const donation = await Donation.findById(req.params.id);
  if (!donation || donation.status !== 'available' || donation.pickupBy <= new Date()) return res.status(404).json({ message: 'This donation is no longer available.' });
  if (donation.donor.equals(req.user._id)) return res.status(400).json({ message: 'You cannot request your own donation.' });
  const message = req.body.message || '';
  const existingRequest = await FoodRequest.findOne({ donation: donation._id, recipient: req.user._id });
  if (existingRequest) {
    if (!['rejected', 'cancelled'].includes(existingRequest.status)) {
      return res.status(409).json({ message: 'You already have an active request for this donation.' });
    }
    const request = await FoodRequest.findOneAndUpdate(
      { _id: existingRequest._id, status: { $in: ['rejected', 'cancelled'] } },
      { $set: { status: 'pending', message } },
      { returnDocument: 'after', runValidators: true }
    );
    if (!request) return res.status(409).json({ message: 'This request has already been updated.' });
    return res.json({ request });
  }
  try {
    const request = await FoodRequest.create({ donation: donation._id, recipient: req.user._id, message });
    return res.status(201).json({ request });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'You already have an active request for this donation.' });
    throw error;
  }
});
export const myRequests = asyncHandler(async (req, res) => {
  const requests = await FoodRequest.find({ recipient: req.user._id }).populate({ path: 'donation', populate: { path: 'donor', select: 'name' } }).sort({ createdAt: -1 });
  const visibleRequests = requests.map(request => {
    const result = typeof request.toObject === 'function' ? request.toObject() : { ...request };
    if (result.status !== 'approved' && result.donation) {
      result.donation = { ...result.donation };
      delete result.donation.pickupAddress;
    }
    return result;
  });
  res.json({ requests: visibleRequests });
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

  if (req.body.status === 'rejected') {
    const rejectedRequest = await FoodRequest.findOneAndUpdate(
      { _id: request._id, donation: request.donation._id, status: 'pending' },
      { $set: { status: 'rejected' } },
      { returnDocument: 'after' }
    );
    if (!rejectedRequest) return res.status(409).json({ message: 'This request has already been updated.' });
    return res.json({ request: rejectedRequest });
  }

  const session = await mongoose.startSession();
  let approvedRequest;
  try {
    await session.withTransaction(async () => {
      const approved = await FoodRequest.findOne({
        donation: request.donation._id,
        status: 'approved'
      }).session(session);
      if (approved) {
        const conflict = new Error('Another request has already been approved.');
        conflict.code = 'DONATION_APPROVAL_CONFLICT';
        throw conflict;
      }

      const reservation = await Donation.updateOne(
        { _id: request.donation._id, donor: req.user._id, status: 'available' },
        { $set: { status: 'reserved' } },
        { session }
      );
      if (reservation.matchedCount !== 1) {
        const conflict = new Error('This donation is no longer available for approval.');
        conflict.code = 'DONATION_APPROVAL_CONFLICT';
        throw conflict;
      }

      approvedRequest = await FoodRequest.findOneAndUpdate(
        { _id: request._id, donation: request.donation._id, status: 'pending' },
        { $set: { status: 'approved' } },
        { returnDocument: 'after', session }
      );
      if (!approvedRequest) {
        const conflict = new Error('This request has already been updated.');
        conflict.code = 'DONATION_APPROVAL_CONFLICT';
        throw conflict;
      }

      await FoodRequest.updateMany(
        { donation: request.donation._id, _id: { $ne: request._id }, status: 'pending' },
        { $set: { status: 'rejected' } },
        { session }
      );
    });
  } catch (error) {
    if (error.code === 'DONATION_APPROVAL_CONFLICT') {
      return res.status(409).json({ message: error.message });
    }
    throw error;
  } finally {
    await session.endSession();
  }
  res.json({ request: approvedRequest });
});
