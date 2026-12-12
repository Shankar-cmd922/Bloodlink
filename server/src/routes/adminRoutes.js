const express = require('express');
const { body } = require('express-validator');
const {
  getDashboardSummary,
  getAllUsers,
  toggleUserBlock,
  getAllDonors,
  verifyDonor,
  getAllRequestsAdmin,
  getAllReports,
  reviewReport,
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardSummary);
router.get('/users', getAllUsers);
router.patch('/users/:id/block', toggleUserBlock);
router.get('/donors', getAllDonors);
router.patch(
  '/donors/:id/verify',
  [
    body('verificationStatus')
      .isIn(['pending', 'verified', 'rejected'])
      .withMessage('Invalid verification status'),
    validateRequest,
  ],
  verifyDonor
);
router.get('/requests', getAllRequestsAdmin);
router.get('/reports', getAllReports);
router.patch(
  '/reports/:id',
  [
    body('status')
      .isIn(['pending', 'reviewed', 'resolved', 'dismissed'])
      .withMessage('Invalid report status'),
    validateRequest,
  ],
  reviewReport
);

module.exports = router;
