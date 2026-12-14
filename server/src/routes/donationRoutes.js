import { Router } from 'express';
import { listDonations, listMyDonations, loadOwnedAvailableDonation, getDonation, createDonation, updateDonation, cancelDonation, deleteDonation } from '../controllers/donationController.js';
import { createRequest } from '../controllers/requestController.js';
import { protect, optionalProtect, allowRoles } from '../middleware/authMiddleware.js';
import { uploadImages, validateUploadedImages } from '../middleware/uploadMiddleware.js';
import rateLimit from 'express-rate-limit';
const router = Router();
const uploadRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: req => req.user._id.toString(),
  skip: req => !req.is('multipart/form-data'),
  message: { message: 'Too many image uploads. Please try again later.' }
});
router.get('/', listDonations);
router.get('/my', protect, allowRoles('donor'), listMyDonations);
router.post('/:id/cancel', protect, allowRoles('donor'), cancelDonation);
router.delete('/:id/permanent', protect, allowRoles('donor'), deleteDonation);
router.get('/:id', optionalProtect, getDonation);
router.post('/', protect, allowRoles('donor'), uploadRateLimit, uploadImages, validateUploadedImages, createDonation);
router.patch('/:id', protect, allowRoles('donor'), loadOwnedAvailableDonation, uploadRateLimit, uploadImages, validateUploadedImages, updateDonation);
router.delete('/:id', protect, allowRoles('donor'), cancelDonation);
router.post('/:id/requests', protect, allowRoles('recipient'), createRequest);
export default router;
