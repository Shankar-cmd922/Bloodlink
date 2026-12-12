const express = require('express');
const { body } = require('express-validator');
const {
  createBloodRequest,
  getBloodRequests,
  getBloodRequestById,
  updateBloodRequest,
  updateRequestStatus,
  respondToRequest,
} = require('../controllers/requestController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { BLOOD_GROUPS } = require('../utils/geoUtils');

const router = express.Router();

router.get('/', protect, getBloodRequests);

router.post(
  '/',
  protect,
  authorize('recipient'),
  [
    body('bloodGroup').isIn(BLOOD_GROUPS).withMessage('Valid blood group is required'),
    body('units').isInt({ min: 1, max: 10 }).withMessage('Units must be between 1 and 10'),
    body('hospitalName')
      .trim()
      .notEmpty()
      .withMessage('Hospital or blood bank name is required'),
    body('city').trim().notEmpty().withMessage('City is required'),
    body('urgency')
      .optional()
      .isIn(['normal', 'urgent', 'critical'])
      .withMessage('Invalid urgency level'),
    validateRequest,
  ],
  createBloodRequest
);

router.get('/:id', protect, getBloodRequestById);

router.put(
  '/:id',
  protect,
  authorize('recipient'),
  [
    body('units').optional().isInt({ min: 1, max: 10 }).withMessage('Units must be 1–10'),
    body('urgency')
      .optional()
      .isIn(['normal', 'urgent', 'critical'])
      .withMessage('Invalid urgency level'),
    validateRequest,
  ],
  updateBloodRequest
);

router.patch(
  '/:id/status',
  protect,
  authorize('recipient', 'admin'),
  [
    body('status')
      .isIn(['open', 'accepted', 'completed', 'cancelled'])
      .withMessage('Invalid status'),
    validateRequest,
  ],
  updateRequestStatus
);

router.post(
  '/:id/respond',
  protect,
  authorize('donor'),
  [
    body('decision')
      .isIn(['accepted', 'declined'])
      .withMessage('Decision must be accepted or declined'),
    validateRequest,
  ],
  respondToRequest
);

module.exports = router;
