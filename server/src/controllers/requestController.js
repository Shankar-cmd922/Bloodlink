const BloodRequest = require('../models/BloodRequest');
const Donor = require('../models/Donor');
const DonationHistory = require('../models/DonationHistory');
const { findMatchingDonors } = require('../services/matchingService');
const { createNotification, emitRequestUpdate } = require('../services/notificationService');
const { isValidLatLng } = require('../utils/geoUtils');

const findNearestDonorsForRequest = async ({ bloodGroup, city, lat, lng, excludeUserId }) => {
  const hasGeo = isValidLatLng(lat, lng);
  let donors = await findMatchingDonors({
    bloodGroup,
    city: hasGeo ? '' : city,
    lat,
    lng,
    radiusKm: hasGeo ? 35 : undefined,
    availability: true,
    excludeUserId,
    sortBy: hasGeo ? 'distance' : 'verified',
  });

  if (hasGeo && donors.length === 0 && city) {
    donors = await findMatchingDonors({
      bloodGroup,
      city,
      lat,
      lng,
      availability: true,
      excludeUserId,
      sortBy: 'distance',
    });
  }

  return donors.slice(0, 25);
};

const createBloodRequest = async (req, res) => {
  const { bloodGroup, units, hospitalName, city, area, lat, lng, urgency, notes } = req.body;

  const location = {
    city: city.trim(),
    area: area ? area.trim() : '',
  };

  if (isValidLatLng(lat, lng)) {
    location.geo = {
      type: 'Point',
      coordinates: [Number(lng), Number(lat)],
    };
  }

  const bloodRequest = await BloodRequest.create({
    recipientId: req.user._id,
    bloodGroup,
    units: Number(units),
    hospitalName: hospitalName.trim(),
    location,
    urgency: urgency || 'urgent',
    notes: notes ? notes.trim() : '',
  });

  // Find nearest matching available donors (same requested blood group & radius/city)
  const notifyTargets = await findNearestDonorsForRequest({
    bloodGroup,
    city,
    lat,
    lng,
    excludeUserId: req.user._id,
  });

  await Promise.all(
    notifyTargets.map((d) =>
      createNotification({
        userId: d.userId,
        requestId: bloodRequest._id,
        type: 'request_match',
        message: `${(urgency || 'urgent').toUpperCase()} ${bloodGroup} blood request (${units} unit${
          Number(units) > 1 ? 's' : ''
        }) at ${hospitalName.trim()}, ${city.trim()}.`,
      })
    )
  );

  emitRequestUpdate(
    notifyTargets.map((d) => d.userId),
    { action: 'created', requestId: bloodRequest._id }
  );

  return res.status(201).json({
    success: true,
    message: `Blood request created. ${notifyTargets.length} potential matching donor(s) notified.`,
    request: bloodRequest,
    matchedDonorsCount: notifyTargets.length,
    matchedDonors: notifyTargets,
  });
};

const getBloodRequests = async (req, res) => {
  const { status, bloodGroup, urgency, city, scope } = req.query;
  const query = {};

  if (req.user.role === 'recipient') {
    query.recipientId = req.user._id;
  } else if (req.user.role === 'donor') {
    const donorProfile = await Donor.findOne({ userId: req.user._id });
    if (scope === 'responded') {
      query['responses.donorId'] = req.user._id;
    } else if (donorProfile) {
      query.$or = [
        { status: 'open', bloodGroup: donorProfile.bloodGroup },
        { 'responses.donorId': req.user._id },
      ];
    } else {
      query.status = 'open';
    }
  }

  if (status && status !== 'ALL') query.status = status;
  if (bloodGroup && bloodGroup !== 'ALL') query.bloodGroup = bloodGroup;
  if (urgency && urgency !== 'ALL') query.urgency = urgency;
  if (city && city.trim()) {
    const escaped = city.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query['location.city'] = new RegExp(escaped, 'i');
  }

  const requests = await BloodRequest.find(query)
    .populate('recipientId', 'name')
    .sort({ createdAt: -1 })
    .lean();

  const formatted = requests.map((r) => {
    const myResp = r.responses?.find(
      (resp) => resp.donorId?.toString() === req.user._id.toString()
    );
    return {
      ...r,
      responsesCount: r.responses?.length || 0,
      acceptedCount: r.responses?.filter((resp) => resp.status === 'accepted').length || 0,
      myResponse: myResp ? myResp.status : null,
      responses: undefined,
    };
  });

  return res.status(200).json({
    success: true,
    count: formatted.length,
    requests: formatted,
  });
};

const getBloodRequestById = async (req, res) => {
  const request = await BloodRequest.findById(req.params.id)
    .populate('recipientId', 'name email phone')
    .populate('responses.donorId', 'name email phone')
    .lean();

  if (!request) {
    return res.status(404).json({
      success: false,
      message: 'Blood request not found.',
    });
  }

  const isOwner = request.recipientId?._id?.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  const myResponse = request.responses?.find(
    (resp) => resp.donorId?._id?.toString() === req.user._id.toString()
  );
  const isAcceptedDonor = myResponse?.status === 'accepted' && myResponse?.consentShared;

  // Enforce consent-based contact reveal
  const recipientInfo = {
    _id: request.recipientId?._id,
    name: request.recipientId?.name || 'Recipient',
    phone: isOwner || isAdmin || isAcceptedDonor ? request.recipientId?.phone : null,
    email: isOwner || isAdmin || isAcceptedDonor ? request.recipientId?.email : null,
  };

  // Fetch donor profiles for response metadata (bloodGroup, city, verification, preference)
  const donorIds = (request.responses || []).map((r) => r.donorId?._id).filter(Boolean);
  const donorProfiles = await Donor.find({ userId: { $in: donorIds } }).lean();
  const profileMap = new Map(donorProfiles.map((p) => [p.userId.toString(), p]));

  const sanitizedResponses = (request.responses || []).map((resp) => {
    const uid = resp.donorId?._id?.toString();
    const profile = profileMap.get(uid);
    const canSeeDonorContact =
      isAdmin ||
      uid === req.user._id.toString() ||
      (isOwner && resp.status === 'accepted' && resp.consentShared);

    return {
      donorId: resp.donorId?._id,
      donorName: resp.donorId?.name || 'Donor',
      status: resp.status,
      message: resp.message,
      consentShared: resp.consentShared,
      respondedAt: resp.respondedAt,
      bloodGroup: profile?.bloodGroup || request.bloodGroup,
      verificationStatus: profile?.verificationStatus || 'pending',
      contactPreference: profile?.contactPreference || 'phone',
      area: profile?.location?.area || '',
      city: profile?.location?.city || '',
      contact: canSeeDonorContact
        ? {
            phone: resp.donorId?.phone || null,
            email: resp.donorId?.email || null,
          }
        : null,
    };
  });

  const reqCoords = request.location?.geo?.coordinates;
  const matchingDonors =
    isOwner || isAdmin
      ? await findNearestDonorsForRequest({
          bloodGroup: request.bloodGroup,
          city: request.location?.city,
          lat: Array.isArray(reqCoords) && reqCoords.length === 2 ? reqCoords[1] : undefined,
          lng: Array.isArray(reqCoords) && reqCoords.length === 2 ? reqCoords[0] : undefined,
          excludeUserId: request.recipientId?._id,
        })
      : [];

  return res.status(200).json({
    success: true,
    request: {
      ...request,
      recipientId: recipientInfo,
      responses: sanitizedResponses,
      matchingDonors,
      myResponse: myResponse ? myResponse.status : null,
      contactRevealed: Boolean(isAcceptedDonor || (isOwner && sanitizedResponses.some((r) => r.contact))),
    },
  });
};

const updateBloodRequest = async (req, res) => {
  const request = await BloodRequest.findById(req.params.id);
  if (!request) {
    return res.status(404).json({ success: false, message: 'Blood request not found.' });
  }

  if (request.recipientId.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Only the request owner can edit it.' });
  }

  if (['completed', 'cancelled'].includes(request.status)) {
    return res.status(400).json({
      success: false,
      message: `Cannot edit a ${request.status} request.`,
    });
  }

  const { units, hospitalName, city, area, lat, lng, urgency, notes } = req.body;
  if (units !== undefined) request.units = Number(units);
  if (hospitalName) request.hospitalName = hospitalName.trim();
  if (urgency) request.urgency = urgency;
  if (notes !== undefined) request.notes = notes.trim();
  if (city || area !== undefined || isValidLatLng(lat, lng)) {
    request.location = {
      city: city ? city.trim() : request.location.city,
      area: area !== undefined ? area.trim() : request.location.area,
      geo: isValidLatLng(lat, lng)
        ? { type: 'Point', coordinates: [Number(lng), Number(lat)] }
        : request.location.geo,
    };
  }

  await request.save();
  return res.status(200).json({
    success: true,
    message: 'Blood request updated.',
    request,
  });
};

const updateRequestStatus = async (req, res) => {
  const { status, notes } = req.body;
  const request = await BloodRequest.findById(req.params.id);

  if (!request) {
    return res.status(404).json({ success: false, message: 'Blood request not found.' });
  }

  const isOwner = request.recipientId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    return res.status(403).json({
      success: false,
      message: 'You are not authorized to change this request status.',
    });
  }

  request.status = status;
  await request.save();

  // If marked completed with an accepted donor, ensure DonationHistory record exists
  const targetDonorId =
    request.acceptedDonorId ||
    request.responses.find((r) => r.status === 'accepted')?.donorId;

  if (status === 'completed' && targetDonorId) {
    let history = await DonationHistory.findOne({
      requestId: request._id,
      donorId: targetDonorId,
    });

    if (!history) {
      history = await DonationHistory.create({
        donorId: targetDonorId,
        requestId: request._id,
        recipientId: request.recipientId,
        bloodGroup: request.bloodGroup,
        hospitalName: request.hospitalName,
        eventDate: new Date(),
        outcome: 'completed',
        confirmedByRecipient: isOwner,
        confirmedByDonor: false,
        notes: notes || 'Request marked completed by recipient.',
      });
    } else {
      history.outcome = 'completed';
      if (isOwner) history.confirmedByRecipient = true;
      if (notes) history.notes = notes;
      await history.save();
    }

    await createNotification({
      userId: targetDonorId,
      requestId: request._id,
      type: 'status_update',
      message: `Blood request at ${request.hospitalName} was marked completed. Please confirm your donation record in Donation History.`,
    });
  } else if (status === 'cancelled' && targetDonorId) {
    await createNotification({
      userId: targetDonorId,
      requestId: request._id,
      type: 'status_update',
      message: `Blood request (${request.bloodGroup}) at ${request.hospitalName} has been cancelled.`,
    });
  }

  emitRequestUpdate([request.recipientId, targetDonorId], {
    action: 'status_changed',
    requestId: request._id,
    status,
  });

  return res.status(200).json({
    success: true,
    message: `Request status updated to ${status}.`,
    request,
  });
};

const respondToRequest = async (req, res) => {
  const { decision, message } = req.body; // 'accepted' or 'declined'
  const request = await BloodRequest.findById(req.params.id);

  if (!request) {
    return res.status(404).json({ success: false, message: 'Blood request not found.' });
  }

  if (['completed', 'cancelled'].includes(request.status)) {
    return res.status(400).json({
      success: false,
      message: `This request is already ${request.status}.`,
    });
  }

  if (request.recipientId.toString() === req.user._id.toString()) {
    return res.status(400).json({
      success: false,
      message: 'You cannot respond to your own blood request.',
    });
  }

  const existingIndex = request.responses.findIndex(
    (r) => r.donorId.toString() === req.user._id.toString()
  );

  const responseEntry = {
    donorId: req.user._id,
    status: decision,
    message: message ? message.trim() : '',
    consentShared: decision === 'accepted',
    respondedAt: new Date(),
  };

  if (existingIndex >= 0) {
    request.responses[existingIndex] = responseEntry;
  } else {
    request.responses.push(responseEntry);
  }

  if (decision === 'accepted') {
    if (request.status === 'open') {
      request.status = 'accepted';
    }
    if (!request.acceptedDonorId) {
      request.acceptedDonorId = req.user._id;
    }

    // Create scheduled donation history record if not already present
    const existingHistory = await DonationHistory.findOne({
      requestId: request._id,
      donorId: req.user._id,
    });
    if (!existingHistory) {
      await DonationHistory.create({
        donorId: req.user._id,
        requestId: request._id,
        recipientId: request.recipientId,
        bloodGroup: request.bloodGroup,
        hospitalName: request.hospitalName,
        eventDate: new Date(),
        outcome: 'scheduled',
        confirmedByDonor: false,
        confirmedByRecipient: false,
        notes: 'Donor accepted request for coordination.',
      });
    }

    await createNotification({
      userId: request.recipientId,
      requestId: request._id,
      type: 'donor_accepted',
      message: `${req.user.name} accepted your ${request.bloodGroup} request at ${request.hospitalName}. Contact details are now unlocked.`,
    });
  } else {
    if (request.acceptedDonorId?.toString() === req.user._id.toString()) {
      const nextAccepted = request.responses.find(
        (r) => r.status === 'accepted' && r.donorId.toString() !== req.user._id.toString()
      );
      request.acceptedDonorId = nextAccepted ? nextAccepted.donorId : null;
      if (!nextAccepted && request.status === 'accepted') {
        request.status = 'open';
      }
    }

    await createNotification({
      userId: request.recipientId,
      requestId: request._id,
      type: 'donor_declined',
      message: `A donor declined your ${request.bloodGroup} request at ${request.hospitalName}.`,
    });
  }

  await request.save();

  emitRequestUpdate([request.recipientId, req.user._id], {
    action: 'donor_responded',
    requestId: request._id,
    decision,
    status: request.status,
  });

  return res.status(200).json({
    success: true,
    message:
      decision === 'accepted'
        ? 'You have accepted the request. Coordination contact details are now shared.'
        : 'You have declined the request.',
    request,
  });
};

module.exports = {
  createBloodRequest,
  getBloodRequests,
  getBloodRequestById,
  updateBloodRequest,
  updateRequestStatus,
  respondToRequest,
};
