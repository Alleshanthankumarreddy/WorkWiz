import React, { useState, useEffect } from "react";
import api from "../api/axios.js";
import {useNavigate} from "react-router-dom";

const QuoteCard = ({ msg, role, isMe }) => {
  const [quote, setQuote] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!msg.quoteId) return;

    api.get(
        `/quote/getQuoteByBooking/${msg.quoteId}`
      )
      .then(res => setQuote(res.data.quote))
      .catch(console.error);
  }, [msg.quoteId]);

  if (!quote) return null;

  const handleAccept = async () => {
    try {
      /* ① ACCEPT QUOTE */
      
      /* ② CONFIRM BOOKING + CREATE ORDER */
      const orderRes = await api.patch(
        "/booking/confirmBookingAndCreateOrder",
        {
          bookingId: quote.bookingId,
          totalAmount: quote.totalAmount,
          description: quote.description,
          startTime: quote.startTime,
        }
      );
      if (!orderRes.data.success) {
        alert("Failed to create payment order");
        console.log(orderRes.data.message)
        return;
      }

      openRazorpay(orderRes.data);
      

    } catch (err) {
      console.log(err);
      alert("Something went wrong",err);
    }
  };

  const openRazorpay = (orderData) => {
    const options = {
      key: orderData.key,
      amount: orderData.amount,
      currency: "INR",
      name: "WorkWiz",
      description: "Advance Payment",
      order_id: orderData.orderId,

      handler: async function (response) {
  try {

    /* ✅ VERIFY PAYMENT */

    const verifyRes = await api.post(
      "/booking/verifyAdvancePayment",
      {
        bookingId: quote.bookingId,
        paymentMethod: "card",

        razorpayOrderId: response.razorpay_order_id,
        razorpayPaymentId: response.razorpay_payment_id,
        razorpaySignature: response.razorpay_signature,
      }
    );

    if (!verifyRes.data.success) {
      alert("Payment verification failed");
      return;
    }

    /* ✅ NOW ACCEPT QUOTE */

    const quoteRes = await api.post(
      "/quote/handleQuoteResponse",
      {
        quoteId: quote._id,
        action: "accept",
      }
    );

    if (!quoteRes.data.success) {
      alert("Failed to accept quote");
      return;
    }

    setQuote(prev => ({
      ...prev,
      status: "accepted",
    }));

    alert("Payment Successful ✅");
    navigate("/viewBookings")
    

  } catch (err) {
    console.log(err);
    alert("Payment verification failed");
  }
},

      theme: { color: "#3399cc" },
    };

    const rzp = new window.Razorpay(options);
    rzp.open();
  };

  return (
    <div className={`mb-3 flex ${isMe ? "justify-end" : "justify-start"}`}>
      <div className="bg-white shadow rounded-2xl p-4 max-w-[320px]">
        <div className="font-semibold mb-2">Quote Details</div>

        <div className="text-sm">🛠 {quote.description}</div>
        <div className="text-sm">💰 ₹{quote.totalAmount}</div>
        <div className="text-sm">
          ⏰ {new Date(quote.startTime).toLocaleString()}
        </div>

        {role === "customer" && quote.status === "pending" && (
          <div className="flex gap-2 mt-3">
            <button
              className="bg-green-600 text-white px-3 py-1 rounded-lg"
              onClick={handleAccept}
            >
              Accept
            </button>

            <button
              className="bg-red-600 text-white px-3 py-1 rounded-lg"
              onClick={() => respondToQuote(quote._id, "reject", setQuote)}
            >
              Reject
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const respondToQuote = async (quoteId, action, setQuote) => {
  try {
    const res = await api.post(
      "/quote/handleQuoteResponse",
      { quoteId, action }
    );

    setQuote(prev => ({ ...prev, status: res.data.status }));

  } catch (err) {
    alert("Failed to update quote");
  }
};

export default QuoteCard;
