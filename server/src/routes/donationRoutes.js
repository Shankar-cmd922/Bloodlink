const express = require('express');
const {
  getDonationHistory,
  confirmDonationRecord,
} = require('../controllers/donationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', protect, getDonationHistory);
router.patch('/:id/confirm', protect, confirmDonationRecord);

module.exports = router;
