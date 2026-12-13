import { Router } from 'express';
import { myRequests, receivedRequests, updateRequestStatus } from '../controllers/requestController.js';
import { protect } from '../middleware/authMiddleware.js';
const router = Router();
router.use(protect);
router.get('/mine', myRequests);
router.get('/received', receivedRequests);
router.patch('/:id/status', updateRequestStatus);
export default router;
