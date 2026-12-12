const Donor = require('../models/Donor');
const {
  roundApproxCoord,
  isValidLatLng,
  haversineDistanceKm,
} = require('../utils/geoUtils');

/**
 * Finds potential donor leads based on exact user-selected filters.
 * Returns approximate coordinates plus donor contact details for authenticated coordination.
 */
const findMatchingDonors = async ({
  bloodGroup,
  city,
  area,
  lat,
  lng,
  radiusKm,
  availability,
  verifiedOnly,
  excludeUserId,
  sortBy = 'recent',
}) => {
  const query = {};

  if (bloodGroup && bloodGroup !== 'ALL') {
    query.bloodGroup = bloodGroup;
  }

  if (availability === true || availability === 'true') {
    query.availability = true;
  } else if (availability === false || availability === 'false') {
    query.availability = false;
  }

  if (verifiedOnly === true || verifiedOnly === 'true') {
    query.verificationStatus = 'verified';
  } else {
    // Do not list explicitly rejected donor profiles in public search
    query.verificationStatus = { $ne: 'rejected' };
  }

  if (city && city.trim()) {
    const escapedCity = city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query['location.city'] = new RegExp(escapedCity, 'i');
  }

  if (area && area.trim()) {
    const escapedArea = area.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query['location.area'] = new RegExp(escapedArea, 'i');
  }

  if (excludeUserId) {
    query.userId = { $ne: excludeUserId };
  }

  const donors = await Donor.find(query)
    .populate({
      path: 'userId',
      select: 'name email phone role isBlocked',
    })
    .lean();

  const hasSearchPoint = isValidLatLng(lat, lng);
  const parsedRadius = Number(radiusKm);
  const filterByRadius = hasSearchPoint && Number.isFinite(parsedRadius) && parsedRadius > 0;

  let results = donors
    .filter((d) => d.userId && !d.userId.isBlocked)
    .map((d) => {
      const coords = d.location?.geo?.coordinates;
      const donorLng = Array.isArray(coords) && coords.length === 2 ? coords[0] : null;
      const donorLat = Array.isArray(coords) && coords.length === 2 ? coords[1] : null;

      const approxLat = donorLat !== null ? roundApproxCoord(donorLat) : null;
      const approxLng = donorLng !== null ? roundApproxCoord(donorLng) : null;
      const distanceKm =
        hasSearchPoint && donorLat !== null && donorLng !== null
          ? haversineDistanceKm(Number(lat), Number(lng), donorLat, donorLng)
          : null;

      return {
        _id: d._id,
        userId: d.userId._id,
        displayName: d.userId.name,
        bloodGroup: d.bloodGroup,
        contactPreference: d.contactPreference,
        availability: d.availability,
        verificationStatus: d.verificationStatus,
        lastUpdated: d.lastUpdated || d.updatedAt,
        contact: {
          phone: d.userId.phone || null,
          email: d.userId.email || null,
        },
        location: {
          city: d.location.city,
          area: d.location.area || '',
          approxLat,
          approxLng,
        },
        distanceKm,
      };
    });

  if (filterByRadius) {
    results = results.filter(
      (item) => item.distanceKm !== null && item.distanceKm <= parsedRadius
    );
  }

  if (sortBy === 'distance' && hasSearchPoint) {
    results.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });
  } else if (sortBy === 'verified') {
    results.sort((a, b) => {
      if (a.verificationStatus === b.verificationStatus) {
        return new Date(b.lastUpdated) - new Date(a.lastUpdated);
      }
      return a.verificationStatus === 'verified' ? -1 : 1;
    });
  } else {
    results.sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated));
  }

  return results;
};

module.exports = { findMatchingDonors };
