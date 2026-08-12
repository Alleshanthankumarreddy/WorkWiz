import reviewModel from "../Models/ReviewsModel.js";
import userModel from "../Models/UserModel.js";
import Booking from "../Models/BookingModel.js";
import customerProfileModel from "../Models/CustomerProfileModel.js";
import workerModel from "../Models/WorkerModel.js";
const createReview = async (req, res) => {

  try {

    const {

      bookingId,

      rating,

      reviewText

    } = req.body;

    const customerId =
      req.user._id;

    /* ---------------- VALIDATION ---------------- */

    if (
      !bookingId ||
      !rating
    ) {

      return res.status(400).json({

        success: false,

        message:
          "Booking ID and rating are required"

      });

    }

    /* ---------------- FIND BOOKING ---------------- */

    const booking =
      await Booking.findById(bookingId);

    if (!booking) {

      return res.status(404).json({

        success: false,

        message:
          "Booking not found"

      });

    }

    /* ---------------- VERIFY CUSTOMER ---------------- */

    if (
      booking.customerId.toString()
      !== customerId.toString()
    ) {

      return res.status(403).json({

        success: false,

        message:
          "You cannot review this booking"

      });

    }

    /* ---------------- CHECK STATUS ---------------- */

    if (
      booking.status !== "work_done"
    ) {

      return res.status(400).json({

        success: false,

        message:
          "Review allowed only after work completion"

      });

    }

    /* ---------------- CHECK EXISTING REVIEW ---------------- */

    const existingReview =
      await reviewModel.findOne({

        bookingId

      });

    if (existingReview) {

      return res.status(400).json({

        success: false,

        message:
          "Review already exists for this booking"

      });

    }

    /* ---------------- GET CUSTOMER PROFILE ---------------- */

    const customerProfile =
      await customerProfileModel.findOne({

        userId: customerId

      });

    if (!customerProfile) {

      return res.status(404).json({

        success: false,

        message:
          "Customer profile not found"

      });

    }

    /* ---------------- CREATE REVIEW ---------------- */

    const review =
      await reviewModel.create({

        bookingId,

        customerId,

        customerName:
          customerProfile.name,

        workerId:
          booking.workerId,

        rating,

        reviewText

      });

    /* ---------------- RESPONSE ---------------- */

    return res.status(201).json({

      success: true,

      message:
        "Review created successfully",

      review

    });

  } catch (error) {

    console.error(
      "Error creating review:",
      error
    );

    return res.status(500).json({

      success: false,

      message:
        "Server error"

    });

  }

};

const getAverageRating = async (req, res) => {
  try {
    const { workerEmail } = req.params; // or req.params if sent via URL

    if (!workerEmail) {
      return res.status(400).json({ message: "Worker email is required" });
    }

    // Find the worker's userId
    const workerUser = await userModel.findOne({ email: workerEmail, role: "worker" });
    if (!workerUser) {
      return res.status(404).json({ message: "Worker not found" });
    }

    // Find the worker in workerModel
    const worker = await workerModel.findOne({ userId: workerUser._id });
    if (!worker) {
      return res.status(404).json({ message: "Worker profile not found" });
    }

    // Aggregate reviews to calculate average rating
    const result = await reviewModel.aggregate([
      { $match: { workerId: worker._id } },
      { $group: { _id: "$workerId", avgRating: { $avg: "$rating" }, totalReviews: { $sum: 1 } } }
    ]);

    let avgRating = 0;
    let totalReviews = 0;

    if (result.length > 0) {
      avgRating = result[0].avgRating;
      totalReviews = result[0].totalReviews;

      // Optional: Update the worker's average rating in workerModel
      worker.ratingAvg = avgRating;
      await worker.save();
    }

    res.status(200).json({
      workerEmail,
      averageRating: avgRating,
      totalReviews
    });
  } catch (error) {
    console.error("Error calculating average rating:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const getWorkerReviews = async (req, res) => {
  try {
    const { workerId } = req.body; // This is User._id

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: "workerId is required",
      });
    }

    const reviews = await reviewModel
      .find({ workerId })
      .sort({ createdAt: -1 }) // latest first
      .lean();

    return res.status(200).json({
      success: true,
      reviews,
    });

  } catch (error) {
    console.error("getWorkerReviews error:", error);
    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

const checkReviewExists = async (req, res) => {
  try {
    const { bookingId } = req.params;
    const customerId = req.user._id;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: "Booking ID is required",
      });
    }

    const review = await reviewModel.findOne({
      bookingId,
      customerId,
    });

    return res.status(200).json({
      success: true,
      reviewed: !!review,
    });

  } catch (error) {
    console.error("Check Review Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};


export { createReview, checkReviewExists, getAverageRating, getWorkerReviews };
