import Donation from '../models/Donation.js';
import FoodRequest from '../models/FoodRequest.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const summary = asyncHandler(async (req, res) => {
  if (req.user.role === 'donor') {
    const availabilityFilter = { status: 'available', pickupBy: { $gt: new Date() } };
    const [total, available, requests] = await Promise.all([
      Donation.countDocuments({ donor: req.user._id }),
      Donation.countDocuments({ donor: req.user._id, ...availabilityFilter }),
      FoodRequest.countDocuments({ donation: { $in: await Donation.find({ donor: req.user._id }).distinct('_id') } })
    ]);
    return res.json({ summary: { totalDonations: total, availableDonations: available, requestsReceived: requests } });
  }
  const [available, myRequests, approved] = await Promise.all([
    Donation.countDocuments({ status: 'available', pickupBy: { $gt: new Date() } }),
    FoodRequest.countDocuments({ recipient: req.user._id }),
    FoodRequest.countDocuments({ recipient: req.user._id, status: 'approved' })
  ]);
  res.json({ summary: { availableDonations: available, myRequests, approvedRequests: approved } });
});
