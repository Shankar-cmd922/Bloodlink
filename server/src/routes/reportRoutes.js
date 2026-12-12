const express = require('express');
const { body } = require('express-validator');
const { createReport, getMyReports } = require('../controllers/reportController');
const { protect } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');

const router = express.Router();

router.post(
  '/',
  protect,
  [
    body('reportedUserId').isMongoId().withMessage('Valid reported user ID is required'),
    body('reason')
      .trim()
      .isLength({ min: 3, max: 150 })
      .withMessage('Reason must be 3–150 characters'),
    validateRequest,
  ],
  createReport
);

router.get('/mine', protect, getMyReports);

module.exports = router;
