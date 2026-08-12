import Booking from "../Models/BookingModel.js";
import workerModel from "../Models/WorkerModel.js";
import userModel from "../Models/UserModel.js";
import paymentModel from "../Models/PaymentModel.js";
import razorpayInstance from "../Config/razorpay.js";
import otpModel from "../Models/OtpModel.js";
import workerBankModel from "../Models/WorkerBankDetailsModel.js";
import customerProfileModel from "../Models/CustomerProfileModel.js";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import PayoutModel from "../Models/PayoutModel.js";
import {sendPushNotification} from "../Utils/sendPushNotification.js";
const sendOtpToEmail = async (email, subject, messageTitle) => {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  const salt = await bcrypt.genSalt(10);
  const otpHash = await bcrypt.hash(otp, salt);

  // Remove old OTPs for this email
  await otpModel.deleteMany({ email });

  await otpModel.create({
    email,
    otpHash,
    expiresAt: new Date(Date.now() + 5 * 60 * 1000)
  });

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  await transporter.sendMail({
    from: `"WorkWiz" <${process.env.EMAIL_USER}>`,
    to: email,
    subject,
    html: `
      <h2>${messageTitle}</h2>
      <p>Your OTP is:</p>
      <h1>${otp}</h1>
      <p>This OTP is valid for 5 minutes.</p>
    `
  });
};

const verifyOtp = async (email, otp) => {
  const otpRecord = await otpModel.findOne({ email }).sort({ createdAt: -1 });
  if (!otpRecord) return false;

  const isMatch = await bcrypt.compare(otp, otpRecord.otpHash);
  if (!isMatch) return false;

  await otpModel.deleteMany({ email }); // prevent reuse
  return true;
};

const createBookingRequest = async (req, res) => {
  const { workerEmail, serviceType, expectedTime, serviceAddress } = req.body;
  const customerId = req.user._id;

  try {

    /* ---------------- VALIDATION ---------------- */

    if (!workerEmail || !serviceType || !expectedTime || !serviceAddress) {
      return res.status(400).json({
        success: false,
        message: "All fields are required"
      });
    }

    const { fullAddress, city, pincode, landmark, state, lat, lng } = serviceAddress;

    if (!fullAddress || !city || !pincode) {
      return res.status(400).json({
        success: false,
        message: "Address, city and pincode are required"
      });
    }

    /* ---------------- CUSTOMER CHECK ---------------- */

    const customer = await userModel.findById(customerId);
    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found"
      });
    }

    /* ---------------- DAILY BOOKING LIMIT CHECK ---------------- */

// Start of today
const startOfDay = new Date();

startOfDay.setHours(0, 0, 0, 0);

// End of today
const endOfDay = new Date();

endOfDay.setHours(23, 59, 59, 999);

// Count today's bookings
const todayBookingsCount = await Booking.countDocuments({
  customerId,

  createdAt: {
    $gte: startOfDay,
    $lte: endOfDay
  },

  // Ignore cancelled bookings
  status: {
    $ne: "cancelled"
  }
});

// Max 2 bookings per day
if (todayBookingsCount >= 2) {

  return res.status(400).json({
    success: false,
    message: "You can only create 2 bookings per day"
  });
}

    /* ---------------- TIME VALIDATION ---------------- */

    const requestedStartTime = new Date(expectedTime);

    if (isNaN(requestedStartTime.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid start time"
      });
    }

    const now = new Date();

    if (requestedStartTime <= now) {
      return res.status(400).json({
        success: false,
        message: "Start time must be in the future"
      });
    }

    const oneHourFromNow = new Date(now.getTime() + 60 * 60 * 1000);

    if (requestedStartTime < oneHourFromNow) {
      return res.status(400).json({
        success: false,
        message: "Start time must be at least 1 hour from now"
      });
    }

    /* ---------------- FIND WORKER USER ---------------- */

    const workerUser = await userModel.findOne({ email: workerEmail });

    if (!workerUser || workerUser.role !== "worker") {
      return res.status(404).json({
        success: false,
        message: "Worker not found"
      });
    }

    /* ---------------- FIND WORKER PROFILE ---------------- */

    const worker = await workerModel.findOne({ userId: workerUser._id });

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker profile not found"
      });
    }

    if (!worker.isFree) {
      return res.status(400).json({
        success: false,
        message: "Worker is not available currently"
      });
    }

    /* ---------------- TIME CONFLICT CHECK ---------------- */

    const bookingStart = requestedStartTime;
    const bookingEnd = new Date(bookingStart.getTime() + 60 * 60 * 1000);

    const conflictingBooking = await Booking.findOne({
      workerId: worker.userId,
      status: { $in: ["requested", "accepted", "in_progress"] },
      startTime: { $lt: bookingEnd },
      endTime: { $gt: bookingStart }
    });

    if (conflictingBooking) {
      return res.status(400).json({
        success: false,
        message: "Worker already has a booking at this time"
      });
    }

    /* ---------------- CUSTOMER ACTIVE BOOKING CHECK ---------------- */

    const existingBooking = await Booking.findOne({
      customerId,
      workerId: worker.userId,
      status: { $in: ["requested", "accepted", "in_progress"] }
    });

    if (existingBooking) {
      return res.status(400).json({
        success: false,
        message: "You already have an active booking with this worker"
      });
    }

    const expiresAt = new Date(
  Date.now() + 5 * 60 * 60 * 1000
);
    /* ---------------- CREATE BOOKING ---------------- */

    const booking = new Booking({
      customerId,
      workerId: worker.userId,
      serviceType,
      startTime: bookingStart,
      endTime: bookingEnd, // IMPORTANT: store endTime
      status: "requested",
      serviceAddress: {
        fullAddress,
        landmark,
        city,
        state,
        pincode,
        location: { lat, lng }
      },
      expiresAt
    });

    await booking.save();

    /* ---------------- REALTIME BOOKING EVENT ---------------- */

    const io = req.app.get("io");

    // Fetch customer profile
    const customerProfile = await customerProfileModel.findOne({
      userId: customerId
    });

    // Send booking to worker instantly
    io.to(worker.userId.toString()).emit("new_booking", {
      _id: booking._id.toString(),

      customerName: customerProfile?.name || "Unknown",

      customerPhone: customerProfile?.phone || "",

      serviceType: booking.serviceType,

      startTime: booking.startTime,

      totalAmount: booking.totalAmount || 0,

      advancePaid: booking.advancePaid,

      remainingAmount: booking.remainingAmount,

      status: booking.status,

      address: booking.serviceAddress,

      expiresAt: booking.expiresAt
    });

    io.to(customerId.toString()).emit("new_booking", {

  _id: booking._id.toString(),

  workerName: worker.name || "Worker",

  serviceType: booking.serviceType,

  startTime: booking.startTime,

  totalAmount: booking.totalAmount || 0,

  advancePaid: booking.advancePaid,

  remainingAmount: booking.remainingAmount,

  status: booking.status,

  address: booking.serviceAddress,

  expiresAt: booking.expiresAt

});

    /* ---------------- SEND PUSH NOTIFICATION ---------------- */

    try {
      if (workerUser.fcmToken) {
        await sendPushNotification(
          workerUser.fcmToken,
          "New Booking Request 🔔",
          `You have a new ${serviceType} booking request`
        );
      }
    } catch (err) {
      console.error("Notification failed:", err);
    }

    return res.status(201).json({
      success: true,
      message: "Booking request sent successfully",
      booking
    });

  } catch (error) {
    console.error("Booking Error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error while creating booking"
    });
  }
};

const confirmBookingAndCreateOrder = async (req, res) => {
  try {
    const { bookingId, totalAmount, description, startTime } = req.body;

    if (!bookingId || !totalAmount || !description || !startTime) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const requestedStartTime = new Date(startTime);

    if (isNaN(requestedStartTime.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid start time",
      });
    }

    const minimumAllowedTime = new Date(
      booking.createdAt.getTime() + 60 * 60 * 1000
    );

    if (requestedStartTime < minimumAllowedTime) {
      return res.status(400).json({
        success: false,
        message: "Start time must be at least 1 hour after booking",
      });
    }

    /* ✅ SAVE WORK DETAILS ONLY */
    booking.totalAmount = totalAmount;
    booking.description = description;
    booking.startTime = requestedStartTime;

    await booking.save();

    /* ✅ CALCULATE ADVANCE */
    const advanceAmount = Math.round(totalAmount * 0.2);

    /* ✅ CREATE RAZORPAY ORDER */
    const order = await razorpayInstance.orders.create({
      amount: advanceAmount * 100,
      currency: "INR",
      receipt: `booking_${bookingId}`,
    });

    return res.json({
      success: true,
      orderId: order.id,
      amount: order.amount,
      key: process.env.RAZORPAY_KEY_ID,
    });

  } catch (error) {
    console.error("Confirm Booking Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const verifyAdvancePayment = async (req, res) => {
  try {
    const {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      bookingId,
      paymentMethod
    } = req.body;

    const body = razorpayOrderId + "|" + razorpayPaymentId;

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body.toString())
      .digest("hex");

    if (expectedSignature !== razorpaySignature) {
      return res.status(400).json({
        success: false,
        message: "Payment verification failed expected signature and razorpay signature are not same",
      });
    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const advanceAmount = Math.round(booking.totalAmount * 0.2);

    /* ✅ CREATE PAYMENT ENTRY AFTER SUCCESS */
    await paymentModel.create({
      bookingId,
      amount: advanceAmount,
      type: "advance",
      paymentMethod,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      paymentStatus: "success",
      paidAt: new Date(),
    });

    /* ✅ FINALIZE BOOKING */
    booking.status = "accepted";
    booking.acceptedAt = new Date();
    booking.advancePaid = advanceAmount;
    booking.remainingAmount = booking.totalAmount - advanceAmount;

    await booking.save();

    /* ✅ LOCK WORKER ONLY NOW */
    await workerModel.findOneAndUpdate(
      { userId: booking.workerId },
      { isFree: false }
    );

    res.json({
      success: true,
      message: "Payment verified & booking confirmed",
    });

  } catch (error) {
    console.error("Payment Verify Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const sendArrivalVerificationOtp = async (req, res) => {
  const { bookingId } = req.body;

  try {

    // ✅ Find booking
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    // ✅ Get customer from User model
    const customer = await userModel.findById(booking.customerId);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found"
      });
    }
    // ✅ Send OTP to customer email
    await sendOtpToEmail(
      customer.email,
      "OTP to Verify Worker Arrival",
      "Worker Arrival Verification"
    );

    res.status(200).json({
      success: true,
      message: "Arrival OTP sent"
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: "Failed to send OTP"
    });
  }
};

const verifyArrivalOtpAndStartWork = async (req, res) => {

  const { bookingId, otp } = req.body;

  try {

    const booking = await Booking.findById(bookingId)
      .populate("customerId");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const valid = await verifyOtp(
      booking.customerId.email,
      otp
    );

    if (!valid) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP"
      });
    }

    booking.status = "in_progress";

    await booking.save();

    // SOCKET EMIT
    const io = req.app.get("io");

    io.emit("booking_status_updated", {
      _id: booking._id.toString(),
      status: "in_progress"
    });

    res.json({
      success: true,
      message: "Work started",
      booking
    });

  } catch (err) {

    res.status(500).json({
      success: false,
      message: "OTP verification failed"
    });

  }
};

const sendWorkCompletionOtp = async (req,res) => {
    const { bookingId } = req.body;

  try {
    const booking = await Booking.findById(bookingId).populate("customerId");
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found" });

    const customer = await userModel.findById(booking.customerId);

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found"
      });
    }

    await sendOtpToEmail(
      customer.email,
      "OTP to Confirm Work Completion",
      "Work Completion Verification"
    );

    res.json({ success: true, message: "Completion OTP sent" });
  } catch (err) {
    res.status(500).json({ success: false, message: "Failed to send OTP" });
  }
};

const verifyCompletionOtpAndFinishWork= async (req, res) => {
  const { bookingId, otp } = req.body;

  try {
    const booking = await Booking.findById(bookingId).populate("customerId");
    if (!booking) return res.status(404).json({ success: false, message: "Booking not found" });

    const valid = await verifyOtp(booking.customerId.email, otp);
    if (!valid) return res.status(400).json({ success: false, message: "Invalid OTP" });

    booking.status = "work_done";
    await booking.save();

    const io = req.app.get("io");

    io.emit("booking_status_updated", {
        _id: booking._id.toString(),
        status: booking.status,
        totalAmount: booking.totalAmount,
        advancePaid: booking.advancePaid,
        remainingAmount: booking.remainingAmount,
    });

    await workerModel.findOneAndUpdate(
      { userId: booking.workerId },
      { isFree: true }
    );

    res.json({ success: true, message: "Work marked as completed", booking });
  } catch (err) {
    res.status(500).json({ success: false, message: "OTP verification failed" });
  }
};

const payRemainingAmount = async (req, res) => {
  try {
    const { bookingId, paymentMethod } = req.body;

    if (!bookingId || !paymentMethod) {
      return res.status(400).json({ success: false, message: "Booking ID and payment method are required" });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (booking.status !== "work_done") {
      return res.status(400).json({ success: false, message: "Work not completed yet" });
    }

    const remainingAmount = booking.remainingAmount;
    if (remainingAmount <= 0) {
      return res.status(400).json({ success: false, message: "No remaining amount to pay" });
    }

    await workerModel.findOneAndUpdate(
      { userId: booking.workerId },
      { isFree: true }
    );


    // ✅ ONLY create order — DO NOT PAY WORKER HERE
    const order = await razorpayInstance.orders.create({
      amount: remainingAmount * 100,
      currency: "INR",
      receipt: `booking_remaining_${bookingId}`,
      payment_capture: 1
    });

    const payment = await paymentModel.create({
      bookingId,
      amount: remainingAmount,
      type: "remaining",
      paymentMethod,
      razorpayOrderId: order.id,
      receipt: order.receipt,
      paymentStatus: "pending"
    });

    res.status(200).json({
      success: true,
      message: "Remaining payment order created",
      _id: payment._id.toString(),
      orderId: order.id,
      amount: remainingAmount,
      currency: "INR"
    });

  } catch (error) {
    console.error("Error creating remaining payment:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

const cancelBooking = async (req, res) => {

  try {

    const { bookingId, cancellationReason } = req.body;

    const userId = req.user._id;

    /* ---------------- VALIDATION ---------------- */

    if (!bookingId) {

      return res.status(400).json({
        success: false,
        message: "Booking ID required"
      });

    }

    const booking = await Booking.findById(bookingId);

    if (!booking) {

      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });

    }

    /* ---------------- ALREADY CANCELLED ---------------- */

    if (booking.status === "cancelled") {

      return res.status(400).json({
        success: false,
        message: "Booking already cancelled"
      });

    }

    /* ---------------- BLOCK CANCELLATION ---------------- */

    if (
      booking.status === "in_progress" ||
      booking.status === "work_done"
    ) {

      return res.status(400).json({
        success: false,
        message:
          "Cannot cancel after work has started"
      });

    }

    /* ---------------- IDENTIFY USER ---------------- */

    const isCustomer =
      booking.customerId.toString()
      === userId.toString();

    const isWorker =
      booking.workerId.toString()
      === userId.toString();

    if (!isCustomer && !isWorker) {

      return res.status(403).json({
        success: false,
        message:
          "Not authorized to cancel"
      });

    }

    /* ---------------- REQUESTED STATUS ---------------- */

    // No payment involved yet
    if (booking.status === "requested") {

      booking.status = "cancelled";

      await booking.save();

      await workerModel.findOneAndUpdate(
        { userId: booking.workerId },
        { isFree: true }
      );

      // SOCKET UPDATE
      const io = req.app.get("io");

      io.emit(
        "booking_status_updated",
        {
          _id: booking._id.toString(),
          status: "cancelled"
        }
      );

    }

    /* ---------------- ACCEPTED STATUS ---------------- */

    // GET PAYMENT
    const payment =
      await paymentModel.findOne({

        bookingId,

        type: "advance",

        paymentStatus: "success"

      });

    if (!payment) {

      return res.status(400).json({
        success: false,
        message:
          "Advance payment not found"
      });

    }

    /* ---------------- GET CUSTOMER PROFILE ---------------- */

    const customerProfile =
      await customerProfileModel.findOne({

        userId: booking.customerId

      });

    if (!customerProfile) {

      return res.status(404).json({
        success: false,
        message:
          "Customer profile not found"
      });

    }

    /* ---------------- GET WORKER BANK ---------------- */

    const workerBank =
      await workerBankModel.findOne({

        userId: booking.workerId

      });

    if (!workerBank) {

      return res.status(404).json({
        success: false,
        message:
          "Worker bank details not found"
      });

    }

    /* ---------------- CALCULATE SPLIT ---------------- */

    const advanceAmount =
      payment.amount;

    let workerAmount = 0;

    let customerRefundAmount = 0;

    let platformCommission = 0;

    let cancelledBy = "";

    if (isCustomer) {

      cancelledBy = "customer";

    } else {

      cancelledBy = "worker";

    }

    // WORKER CANCELS
    if (isWorker) {

      workerAmount = 0;

      customerRefundAmount =
        advanceAmount * 0.95;

      platformCommission =
        advanceAmount * 0.05;

    }

    // CUSTOMER CANCELS
    if (isCustomer) {

      const now = new Date();

      const acceptedAt =
        booking.acceptedAt;

      const diffMinutes =
        (now - acceptedAt)
        / (1000 * 60);

      // WITHIN 30 MINUTES
      if (diffMinutes <= 30) {

        workerAmount =
          advanceAmount * 0.10;

        customerRefundAmount =
          advanceAmount * 0.85;

        platformCommission =
          advanceAmount * 0.05;

      }

      // WITHIN 90 MINUTES
      else if (diffMinutes <= 90) {

        workerAmount =
          advanceAmount * 0.30;

        customerRefundAmount =
          advanceAmount * 0.65;

        platformCommission =
          advanceAmount * 0.05;

      }

      // GREATER THAN 90 MINUTES
      else {

        workerAmount =
          advanceAmount * 0.50;

        customerRefundAmount =
          advanceAmount * 0.45;

        platformCommission =
          advanceAmount * 0.05;

      }

    }

    /* ---------------- CREATE PAYOUT ENTRY ---------------- */

    await PayoutModel.create({

      workerId:
        booking.workerId,

      customerId:
        booking.customerId,

      bookingId:
        booking._id,

      payoutType:
        "cancellation_compensation",

      totalAdvanceAmount:
        advanceAmount,

      workerAmount:
        Math.round(workerAmount),

      customerRefundAmount:
        Math.round(customerRefundAmount),

      platformCommission:
        Math.round(platformCommission),

      customerDetails: {

        customerName:
          customerProfile.name,

        customerPhone:
          customerProfile.phone,

        customerUpiId:
          customerProfile.upiId

      },

      workerBankDetails: {

        accountHolderName:
          workerBank.accountHolderName,

        bankName:
          workerBank.bankName,

        accountNumber:
          workerBank.accountNumber,

        ifscCode:
          workerBank.ifscCode,

        upiId:
          workerBank.upiId

      },

      cancellationDetails: {

        cancelledBy,

        cancellationReason:
          cancellationReason || "",

        cancellationTimeMinutes:
          booking.acceptedAt
            ? Math.round(
                (
                  new Date() -
                  booking.acceptedAt
                ) / (1000 * 60)
              )
            : 0

      },

      payoutStatus: "pending",

      notes:
        "Manual settlement required by admin"

    });

    /* ---------------- UPDATE BOOKING ---------------- */

    booking.status = "cancelled";

    await booking.save();

    /* ---------------- FREE WORKER ---------------- */

    await workerModel.findOneAndUpdate(

      { userId: booking.workerId },

      { isFree: true }

    );

    /* ---------------- SOCKET UPDATE ---------------- */

    const io = req.app.get("io");

    io.emit(
      "booking_status_updated",
      {
        _id: booking._id.toString(),
        status: "cancelled"
      }
    );

    /* ---------------- RESPONSE ---------------- */

    return res.status(200).json({

      success: true,

      message:
        "Booking cancelled successfully",

      workerAmount,

      customerRefundAmount,

      platformCommission

    });

  } catch (error) {

    console.error(
      "Cancel Booking Error:",
      error
    );

    return res.status(500).json({

      success: false,

      message:
        "Server error during cancellation"

    });

  }

};

const getRequestedBookings = async (req, res) => {
  try {
    const userId = req.user._id;
    const { role } = req.body;

    if (!role) {
      return res.status(400).json({
        success: false,
        message: "Role is required",
      });
    }

    /* ---------------- BUILD QUERY ---------------- */

    let query = { status: "requested" };

    if (role === "customer") {
      query.customerId = userId;
    } else if (role === "worker") {
      query.workerId = userId;
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid role",
      });
    }

    /* ---------------- FETCH BOOKINGS ---------------- */

    const bookings = await Booking.find(query)
      .populate({
        path: role === "customer" ? "workerId" : "customerId",
        select: "_id",
      })
      .select("_id serviceType workerId customerId");

    if (!bookings.length) {
      return res.status(200).json({
        success: true,
        bookings: [],
      });
    }

    /* ---------------- COLLECT PROFILE IDS ---------------- */

    const otherUserIds = bookings.map((booking) =>
      role === "customer"
        ? booking.workerId?._id
        : booking.customerId?._id
    );

    /* ---------------- LOAD PROFILES IN ONE QUERY ---------------- */

    let profiles;
    let profileMap = {};

    if (role === "customer") {
      profiles = await workerModel.find({
        userId: { $in: otherUserIds },
      }).select("userId name");
    } else {
      profiles = await customerProfileModel.find({
        userId: { $in: otherUserIds },
      }).select("userId name");
    }

    profiles.forEach((profile) => {
      profileMap[profile.userId.toString()] = profile.name;
    });

    /* ---------------- FORMAT RESPONSE ---------------- */

    const formattedBookings = bookings.map((booking) => {
      const otherUser =
        role === "customer" ? booking.workerId : booking.customerId;

      const name =
        profileMap[otherUser?._id?.toString()] ||
        (role === "customer" ? "Unknown Worker" : "Unknown Customer");

      return {
        _id: booking._id.toString(),
        serviceType: booking.serviceType,

        ...(role === "customer"
          ? {
              workerId: otherUser?._id,
              workerName: name,
            }
          : {
              customerId: otherUser?._id,
              customerName: name,
            }),
      };
    });

    /* ---------------- RESPONSE ---------------- */

    res.status(200).json({
      success: true,
      bookings: formattedBookings,
    });
  } catch (error) {
    console.error("Get Requested Bookings Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch requested bookings",
    });
  }
};

const getBookings = async (req, res) => {

  try {

    const userId = req.user.id;

    const { role } = req.body;

    let query = {};

    if (role === "worker") {

      query.workerId = userId;

    } else if (role === "customer") {

      query.customerId = userId;

    } else {

      return res.status(400).json({
        success: false,
        message: "Invalid role"
      });

    }

    // FETCH BOOKINGS
    const bookings = await Booking.find(query)
      .populate("customerId", "email")
      .populate("workerId", "email")
      .sort({ createdAt: -1 });

    const formattedBookings = await Promise.all(

      bookings.map(async (booking) => {

        // CUSTOMER PROFILE
        const customerProfile =
          await customerProfileModel.findOne({
            userId: booking.customerId._id
          });

        // WORKER PROFILE
        const workerProfile =
          await workerModel.findOne({
            userId: booking.workerId._id
          });

        // COMMON DATA
        const bookingData = {

          _id: booking._id.toString(),

          serviceType: booking.serviceType,

          description: booking.description,

          startTime: booking.startTime,

          endTime: booking.endTime,

          totalAmount: booking.totalAmount,

          advancePaid: booking.advancePaid,

          remainingAmount: booking.remainingAmount,

          status: booking.status,

          status: booking.status,

          address: booking.serviceAddress,

          expiresAt: booking.expiresAt

        };

        // IF WORKER LOGIN
        if (role === "worker") {

          return {

            ...bookingData,

            customerName:
              customerProfile?.name || "Unknown",

            customerPhone:
              customerProfile?.phone || ""

          };

        }

        // IF CUSTOMER LOGIN
        return {

          ...bookingData,

          workerName:
            workerProfile?.name || "Unknown",

          workerPhone:
            workerProfile?.phone || ""

        };

      })

    );

    return res.status(200).json({

      success: true,

      bookings: formattedBookings

    });

  } catch (error) {

    console.error(error);

    return res.status(500).json({

      success: false,

      message: "Failed to fetch bookings"

    });

  }

};

export { createBookingRequest, confirmBookingAndCreateOrder, verifyAdvancePayment, sendArrivalVerificationOtp, verifyArrivalOtpAndStartWork, sendWorkCompletionOtp, verifyCompletionOtpAndFinishWork, payRemainingAmount, cancelBooking, getRequestedBookings, getBookings };
