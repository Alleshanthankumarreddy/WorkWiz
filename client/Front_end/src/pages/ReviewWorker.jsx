import React, { useState } from "react";

import {
  useNavigate,
  useParams
} from "react-router-dom";

import { useEffect } from "react";  

import api from "../api/axios";

const ReviewWorker = () => {

  const { bookingId } = useParams();

  const navigate = useNavigate();

  const [rating, setRating] =
    useState(5);

  const [reviewText, setReviewText] =
    useState("");

  const [loading, setLoading] =
    useState(false);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
  const checkReview = async () => {
    try {
      const res = await api.get(`/reviews/check/${bookingId}`);

      if (res.data.success) {
        setReviewed(res.data.reviewed);
      }
    } catch (err) {
      console.error(err);
    }
  };

  checkReview();
}, [bookingId]);

  const handleSubmitReview =
    async () => {

      try {

        setLoading(true);

        const res = await api.post(

          "/reviews/create",

          {

            bookingId,

            rating,

            reviewText

          }

        );

        if (res.data.success) {

          alert(
            "Review submitted successfully"
          );

          navigate("/viewBookings");

        }

      } catch (error) {

        console.error(error);

        alert(

          error?.response?.data?.message ||

          "Failed to submit review"

        );

      } finally {

        setLoading(false);

      }

    };

  return (

    <div className="min-h-screen bg-[#F9F7F7] flex justify-center items-center p-6">

      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-xl">

        <h1 className="text-3xl font-bold text-[#112D4E] mb-6">

          Review Worker ⭐

        </h1>

        {/* RATING */}

        <div className="mb-5">

          <label className="block font-semibold mb-2">

            Rating

          </label>

          <select

            value={rating}

            onChange={(e) =>
              setRating(
                Number(e.target.value)
              )
            }

            className="w-full border rounded-xl p-3"

          >

            <option value={5}>
              ⭐⭐⭐⭐⭐ Excellent
            </option>

            <option value={4}>
              ⭐⭐⭐⭐ Good
            </option>

            <option value={3}>
              ⭐⭐⭐ Average
            </option>

            <option value={2}>
              ⭐⭐ Poor
            </option>

            <option value={1}>
              ⭐ Very Bad
            </option>

          </select>

        </div>

        {/* REVIEW */}

        <div className="mb-6">

          <label className="block font-semibold mb-2">

            Review

          </label>

          <textarea

            rows={5}

            placeholder="Write your experience with the worker..."

            value={reviewText}

            onChange={(e) =>
              setReviewText(
                e.target.value
              )
            }

            className="w-full border rounded-xl p-4 resize-none"

          />

        </div>

       <button
          onClick={handleSubmitReview}
          disabled={loading || reviewed}
          className={`w-full py-3 rounded-xl font-semibold text-white transition ${
            reviewed
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-[#112D4E] hover:opacity-90"
          }`}
        >
          {loading
            ? "Submitting..."
            : reviewed
            ? "Review Already Submitted"
            : "Submit Review"}
        </button>

      </div>

    </div>

  );

};

export default ReviewWorker;