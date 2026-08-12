import express from "express";
import auth from "../Middleware/authMiddleware.js"
import { checkReviewExists, createReview, getAverageRating, getWorkerReviews } from "../Controllers/ReviewsController.js"

const reviewsRouter = express.Router();

reviewsRouter.post("/create",auth, createReview);
reviewsRouter.get("/average/:workerEmail", getAverageRating);
reviewsRouter.post("/getWorkerReviews", auth, getWorkerReviews);
reviewsRouter.get("/check/:bookingId", auth, checkReviewExists);
export default reviewsRouter;