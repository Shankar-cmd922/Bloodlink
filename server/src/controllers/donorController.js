const Donor = require('../models/Donor');
const { findMatchingDonors } = require('../services/matchingService');
const { isValidLatLng, roundApproxCoord } = require('../utils/geoUtils');
const { syncDonorVerification, EMAIL_VERIFIED_NOTE } = require('./verificationController');

const searchDonors = async (req, res) => {
  const { bloodGroup, city, area, lat, lng, radiusKm, availability, verifiedOnly, sortBy } =
    req.query;

  const donors = await findMatchingDonors({
    bloodGroup,
    city,
    area,
    lat,
    lng,
    radiusKm,
    availability,
    verifiedOnly,
    excludeUserId: req.user.role === 'donor' ? req.user._id : null,
    sortBy,
  });

  return res.status(200).json({
    success: true,
    count: donors.length,
    donors,
    medicalNotice:
      'Search results represent potential coordination leads only and do not indicate medical blood-group compatibility or donor eligibility.',
  });
};

const getMyDonorProfile = async (req, res) => {
  let donor = await Donor.findOne({ userId: req.user._id });
  if (donor && donor.verificationStatus === 'pending' && req.user.emailVerified) {
    donor = (await syncDonorVerification(req.user)) || donor;
  }
  return res.status(200).json({
    success: true,
    donor,
  });
};

const upsertDonorProfile = async (req, res) => {
  const { bloodGroup, contactPreference, city, area, lat, lng, availability } = req.body;

  let donor = await Donor.findOne({ userId: req.user._id });
  const location = {
    city: city.trim(),
    area: area ? area.trim() : '',
  };

  if (isValidLatLng(lat, lng)) {
    location.geo = {
      type: 'Point',
      coordinates: [roundApproxCoord(lng), roundApproxCoord(lat)],
    };
  } else if (donor?.location?.geo?.coordinates?.length === 2) {
    location.geo = donor.location.geo;
  }

  if (!donor) {
    const emailVerified = Boolean(req.user.emailVerified);
    donor = await Donor.create({
      userId: req.user._id,
      bloodGroup,
      contactPreference: contactPreference || 'phone',
      location,
      availability: availability !== undefined ? Boolean(availability) : true,
      verificationStatus: emailVerified ? 'verified' : 'pending',
      verificationNotes: emailVerified ? EMAIL_VERIFIED_NOTE : '',
      lastUpdated: new Date(),
    });
  } else {
    // Require re-verification if bloodGroup changed
    if (donor.bloodGroup !== bloodGroup && donor.verificationStatus === 'verified') {
      donor.verificationStatus = 'pending';
      donor.verificationNotes = 'Blood group updated; pending admin review.';
    } else if (donor.verificationStatus === 'pending' && req.user.emailVerified) {
      donor.verificationStatus = 'verified';
      donor.verificationNotes = EMAIL_VERIFIED_NOTE;
    }
    donor.bloodGroup = bloodGroup;
    if (contactPreference) donor.contactPreference = contactPreference;
    donor.location = location;
    if (availability !== undefined) donor.availability = Boolean(availability);
    donor.lastUpdated = new Date();
    await donor.save();
  }

  return res.status(200).json({
    success: true,
    message: 'Donor profile saved successfully.',
    donor,
  });
};

const toggleAvailability = async (req, res) => {
  const { availability } = req.body;
  const donor = await Donor.findOne({ userId: req.user._id });

  if (!donor) {
    return res.status(404).json({
      success: false,
      message: 'Please complete your donor profile before changing availability.',
    });
  }

  donor.availability =
    typeof availability === 'boolean' ? availability : !donor.availability;
  donor.lastUpdated = new Date();
  await donor.save();

  return res.status(200).json({
    success: true,
    message: `Availability updated to ${donor.availability ? 'Available' : 'Unavailable'}.`,
    donor,
  });
};

module.exports = {
  searchDonors,
  getMyDonorProfile,
  upsertDonorProfile,
  toggleAvailability,
};
