const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

dotenv.config();

const connectDB = require('../config/db');
const User = require('../models/User');
const Donor = require('../models/Donor');
const BloodRequest = require('../models/BloodRequest');
const DonationHistory = require('../models/DonationHistory');
const Notification = require('../models/Notification');
const Report = require('../models/Report');

const seedDatabase = async () => {
  try {
    await connectDB();

    await Promise.all([
      User.deleteMany({}),
      Donor.deleteMany({}),
      BloodRequest.deleteMany({}),
      DonationHistory.deleteMany({}),
      Notification.deleteMany({}),
      Report.deleteMany({}),
    ]);

    const salt = await bcrypt.genSalt(10);
    const adminHash = await bcrypt.hash('Admin@123', salt);
    const donorHash = await bcrypt.hash('Donor@123', salt);
    const recipientHash = await bcrypt.hash('Recipient@123', salt);

    const [admin, donorAarav, donorMeera, donorKarthik, donorZoya, recipientPriya, recipientRohan] =
      await User.insertMany([
        {
          name: 'Dr. Kavitha Rao (Admin)',
          email: 'admin@bloodlink.org',
          passwordHash: adminHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 98000 10000',
          role: 'admin',
        },
        {
          name: 'Aarav Sharma',
          email: 'aarav@bloodlink.org',
          passwordHash: donorHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 98450 11223',
          role: 'donor',
        },
        {
          name: 'Meera Nair',
          email: 'meera@bloodlink.org',
          passwordHash: donorHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 98450 22334',
          role: 'donor',
        },
        {
          name: 'Karthik Reddy',
          email: 'karthik@bloodlink.org',
          passwordHash: donorHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 98450 33445',
          role: 'donor',
        },
        {
          name: 'Zoya Khan',
          email: 'zoya@bloodlink.org',
          passwordHash: donorHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 98450 44556',
          role: 'donor',
        },
        {
          name: 'Priya Menon',
          email: 'priya@bloodlink.org',
          passwordHash: recipientHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 99001 55667',
          role: 'recipient',
        },
        {
          name: 'Rohan Verma',
          email: 'rohan@bloodlink.org',
          passwordHash: recipientHash,
          emailVerified: true,
          phoneVerified: true,
          phone: '+91 99001 66778',
          role: 'recipient',
        },
      ]);

    await Donor.insertMany([
      {
        userId: donorAarav._id,
        bloodGroup: 'B+',
        contactPreference: 'phone',
        location: {
          city: 'Bengaluru',
          area: 'Indiranagar',
          geo: { type: 'Point', coordinates: [77.64, 12.98] },
        },
        availability: true,
        verificationStatus: 'verified',
        verificationNotes: 'Verified against donor ID during onboarding.',
        lastUpdated: new Date(),
      },
      {
        userId: donorMeera._id,
        bloodGroup: 'O+',
        contactPreference: 'both',
        location: {
          city: 'Bengaluru',
          area: 'Koramangala',
          geo: { type: 'Point', coordinates: [77.62, 12.93] },
        },
        availability: true,
        verificationStatus: 'verified',
        lastUpdated: new Date(),
      },
      {
        userId: donorKarthik._id,
        bloodGroup: 'B+',
        contactPreference: 'email',
        location: {
          city: 'Bengaluru',
          area: 'Whitefield',
          geo: { type: 'Point', coordinates: [77.75, 12.97] },
        },
        availability: true,
        verificationStatus: 'pending',
        lastUpdated: new Date(),
      },
      {
        userId: donorZoya._id,
        bloodGroup: 'A+',
        contactPreference: 'phone',
        location: {
          city: 'Bengaluru',
          area: 'Jayanagar',
          geo: { type: 'Point', coordinates: [77.58, 12.93] },
        },
        availability: false,
        verificationStatus: 'verified',
        lastUpdated: new Date(),
      },
    ]);

    const [openReq, completedReq] = await BloodRequest.insertMany([
      {
        recipientId: recipientPriya._id,
        bloodGroup: 'B+',
        units: 2,
        hospitalName: 'Manipal Hospital, Old Airport Road',
        location: {
          city: 'Bengaluru',
          area: 'HAL Old Airport Rd',
          geo: { type: 'Point', coordinates: [77.65, 12.96] },
        },
        urgency: 'urgent',
        status: 'open',
        notes: 'Scheduled surgery requirement. Blood bank screening desk open 24/7.',
      },
      {
        recipientId: recipientRohan._id,
        bloodGroup: 'O+',
        units: 1,
        hospitalName: 'St. John Medical College Hospital',
        location: {
          city: 'Bengaluru',
          area: 'Koramangala',
          geo: { type: 'Point', coordinates: [77.62, 12.93] },
        },
        urgency: 'normal',
        status: 'completed',
        acceptedDonorId: donorMeera._id,
        responses: [
          {
            donorId: donorMeera._id,
            status: 'accepted',
            message: 'Available this afternoon for blood bank coordination.',
            consentShared: true,
            respondedAt: new Date(Date.now() - 86400000 * 3),
          },
        ],
      },
    ]);

    await DonationHistory.create({
      donorId: donorMeera._id,
      requestId: completedReq._id,
      recipientId: recipientRohan._id,
      bloodGroup: 'O+',
      hospitalName: 'St. John Medical College Hospital',
      eventDate: new Date(Date.now() - 86400000 * 2),
      outcome: 'completed',
      confirmedByDonor: true,
      confirmedByRecipient: true,
      notes: 'Coordinated at hospital blood bank.',
    });

    await Notification.insertMany([
      {
        userId: donorAarav._id,
        requestId: openReq._id,
        type: 'request_match',
        message: 'URGENT B+ blood request (2 units) at Manipal Hospital, Old Airport Road, Bengaluru.',
        readStatus: false,
      },
      {
        userId: recipientPriya._id,
        requestId: openReq._id,
        type: 'system',
        message: 'Your B+ request at Manipal Hospital is active and visible to matching donors.',
        readStatus: false,
      },
    ]);

    await Report.create({
      reporterId: recipientRohan._id,
      reportedUserId: donorKarthik._id,
      reason: 'Unresponsive after initial inquiry (demo review item)',
      details: 'Sample pending moderation report for admin dashboard demonstration.',
      status: 'pending',
    });

    console.log('BloodLink database seeded successfully!');
    console.log('Demo accounts:');
    console.log('  Admin:     admin@bloodlink.org / Admin@123');
    console.log('  Donor:     aarav@bloodlink.org / Donor@123 (B+, Bengaluru)');
    console.log('  Recipient: priya@bloodlink.org / Recipient@123 (Bengaluru)');
    console.log(`Seeded by: ${admin.email}`);
  } catch (err) {
    console.error('Seed error:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedDatabase();
