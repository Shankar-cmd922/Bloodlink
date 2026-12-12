const express = require('express');
const { body } = require('express-validator');
const {
  searchDonors,
  getMyDonorProfile,
  upsertDonorProfile,
  toggleAvailability,
} = require('../controllers/donorController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const { BLOOD_GROUPS } = require('../utils/geoUtils');

const router = express.Router();

router.get('/', protect, searchDonors);
router.get('/me', protect, authorize('donor'), getMyDonorProfile);

router.put(
  '/profile',
  protect,
  authorize('donor'),
  [
    body('bloodGroup').isIn(BLOOD_GROUPS).withMessage('Valid blood group is required'),
    body('city').trim().notEmpty().withMessage('City is required'),
    body('contactPreference')
      .optional()
      .isIn(['phone', 'email', 'both'])
      .withMessage('Invalid contact preference'),
    validateRequest,
  ],
  upsertDonorProfile
);

router.patch(
  '/availability',
  protect,
  authorize('donor'),
  [
    body('availability')
      .optional()
      .isBoolean()
      .withMessage('Availability must be a boolean'),
    validateRequest,
  ],
  toggleAvailability
);

module.exports = router;
