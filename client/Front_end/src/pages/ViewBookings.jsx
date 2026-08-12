import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import api from "../api/axios";
import socket from "../socket";
import {
  ArrowLeft,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  XCircle,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Design tokens
// ---------------------------------------------------------------------------
const C = {
  bg: "#EFECE3",
  card: "#FFFFFF",
  cardBorder: "#EAE0CF",
  ink: "#213448",
  ink2: "#547792",
  primary: "#4A70A9",
  primaryDark: "#213448",
  accent: "#94B4C1",
};

const STATUS_STYLES = {
  requested: { bg: "#F4EEF8", text: "#8E6FA6", label: "Requested" },
  accepted: { bg: "#EAF0F8", text: "#4A70A9", label: "Accepted" },
  in_progress: { bg: "#EAF4F1", text: "#2F8F6D", label: "In Progress" },
  work_done: { bg: "#EAF4F1", text: "#2F8F6D", label: "Work Done" },
  cancelled: { bg: "#FBEAEA", text: "#C0392B", label: "Cancelled" },
};

// ---------------------------------------------------------------------------
// Small presentational helpers
// ---------------------------------------------------------------------------

function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || { bg: "#EEE", text: C.ink2, label: status };
  return (
    <span
      className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide whitespace-nowrap"
      style={{ backgroundColor: style.bg, color: style.text }}
    >
      {style.label}
    </span>
  );
}

function DetailRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2.5">
      {Icon && <Icon className="w-4 h-4 mt-0.5 shrink-0" style={{ color: C.ink2 }} />}
      <p className="text-sm leading-snug" style={{ color: C.ink }}>
        <span className="font-semibold">{label}:</span> <span>{value}</span>
      </p>
    </div>
  );
}

function ActionButton({ children, onClick, disabled, tone = "primary", ...rest }) {
  const tones = {
    primary: { bg: C.primary, hover: C.primaryDark },
    dark: { bg: C.primaryDark, hover: C.primary },
    muted: { bg: C.ink2, hover: C.primaryDark },
    soft: { bg: C.accent, hover: C.ink2 },
    danger: { bg: "#E15252", hover: "#C0392B" },
    disabled: { bg: "#A7B0B8", hover: "#A7B0B8" },
  };
  const t = disabled ? tones.disabled : tones[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors duration-200 disabled:cursor-not-allowed"
      style={{ backgroundColor: t.bg }}
      onMouseEnter={(e) => !disabled && (e.currentTarget.style.backgroundColor = t.hover)}
      onMouseLeave={(e) => !disabled && (e.currentTarget.style.backgroundColor = t.bg)}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A "send OTP -> enter OTP -> verify" row, shared by arrival & completion flows. */
function OtpStep({ label, sending, otpValue, onSendOtp, onOtpChange, onVerify, verifyLabel, sendTone, verifyTone }) {
  const handleOtpChange = (value, index) => {
    if (!/^\d?$/.test(value)) return;

    const otp = otpValue.split("");

    while (otp.length < 6)
        otp.push("");

    otp[index] = value;

    onOtpChange(otp.join(""));

    if (value && index < 5) {
        document.getElementById(`otp-${label}-${index + 1}`).focus();
    }
};

const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otpValue[index] && index > 0) {
        document.getElementById(`otp-${label}-${index - 1}`).focus();
    }
};
  return (
    <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: C.cardBorder, backgroundColor: "#FCFBF8" }}>
      <p className="text-xs font-bold uppercase tracking-wide" style={{ color: C.ink2 }}>
        {label}
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        <ActionButton onClick={onSendOtp} disabled={sending} tone={sendTone}>
          {sending ? "Sending OTP…" : "Send OTP"}
        </ActionButton>
        <div className="flex gap-2 flex-1 justify-center">
            {[0,1,2,3,4,5].map((i)=>(
                <input
                    key={i}
                    id={`otp-${label}-${i}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={otpValue[i] || ""}
                    onChange={(e)=>handleOtpChange(e.target.value,i)}
                    onKeyDown={(e)=>handleKeyDown(e,i)}
                    className="w-11 h-11 border rounded-lg text-center text-lg font-semibold outline-none focus:ring-2"
                    style={{
                        borderColor: C.cardBorder,
                        color: C.ink
                    }}
                />
            ))}
        </div>
        <ActionButton onClick={onVerify} tone={verifyTone}>
          {verifyLabel}
        </ActionButton>
      </div>
    </div>
  );
}


// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

function ViewBookings() {
  const [bookings, setBookings] = useState([]);
  const [otpInputs, setOtpInputs] = useState({});
  const [loadingBookingId, setLoadingBookingId] = useState(null);
  const [reviewStatus, setReviewStatus] = useState({});
  const [loading, setLoading] = useState(true);
  const [, setCurrentTime] = useState(Date.now()); // ticks every second to keep countdowns live

  const role = useSelector((state) => state.auth.role);
  const navigate = useNavigate();

  // -- realtime: new booking --------------------------------------------
  useEffect(() => {
    socket.on("new_booking", (newBooking) => {
      setBookings((prev) => {
        const alreadyExists = prev.some((booking) => booking._id === newBooking._id);
        return alreadyExists ? prev : [newBooking, ...prev];
      });
    });
    return () => socket.off("new_booking");
  }, []);

  // -- realtime: status updates -------------------------------------------
  useEffect(() => {
    socket.on("booking_status_updated", (updatedBooking) => {
      setBookings((prev) =>
        prev.map((booking) =>
          booking._id === updatedBooking._id ? { ...booking, ...updatedBooking } : booking
        )
      );
    });
    return () => socket.off("booking_status_updated");
  }, []);

  // -- countdown ticker -----------------------------------------------------
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const getRemainingTime = (expiresAt) => {
    const difference = new Date(expiresAt) - new Date();
    if (difference <= 0) return "Expired";

    const hours = Math.floor(difference / (1000 * 60 * 60));
    const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((difference % (1000 * 60)) / 1000);

    return `${hours}h ${minutes}m ${seconds}s`;
  };

  // -- fetch bookings ---------------------------------------------------------
  useEffect(() => {
    const fetchBookings = async () => {
      try {
        const res = await api.post("/booking/getBookings", { role });

        if (res.data.success) {
          setBookings(res.data.bookings);

          const statusMap = {};
          await Promise.all(
            res.data.bookings.map(async (booking) => {
              if (booking.status !== "work_done") return;
              try {
                const reviewRes = await api.get(`/reviews/check/${booking._id}`);
                statusMap[booking._id] = reviewRes.data.reviewed;
              } catch {
                statusMap[booking._id] = false;
              }
            })
          );
          setReviewStatus(statusMap);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, []);

  // -- actions ------------------------------------------------------------

  const handleSendOtp = async (_id) => {
    try {
      setLoadingBookingId(_id);
      const res = await api.post("/booking/sendArrivalVerificationOtp", { bookingId: _id });
      if (res.data.success) alert("OTP sent to customer");
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || "Failed to send OTP");
    } finally {
      setLoadingBookingId(null);
    }
  };

  const handleVerifyOtp = async (_id) => {
    try {
      const otp = otpInputs[_id];
      if (!otp) return alert("Enter OTP");

      const res = await api.patch("/booking/verifyArrivalOtpAndStartWork", { bookingId: _id, otp });
      if (res.data.success) {
        alert("Work started successfully");
        setBookings((prev) =>
          prev.map((booking) => (booking._id === _id ? { ...booking, status: "in_progress" } : booking))
        );
      }
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || "OTP verification failed");
    }
  };

  const handleSendCompletionOtp = async (_id) => {
    try {
      setLoadingBookingId(_id);
      const res = await api.post("/booking/sendWorkCompletionOtp", { bookingId: _id });
      if (res.data.success) alert("Completion OTP sent to customer");
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || "Failed to send completion OTP");
    } finally {
      setLoadingBookingId(null);
    }
  };

  const handleVerifyCompletionOtp = async (_id) => {
    try {
      const otp = otpInputs[`completion_${_id}`];
      if (!otp) return alert("Enter OTP");

      const res = await api.patch("/booking/verifyCompletionOtpAndFinishWork", { bookingId: _id, otp });
      if (res.data.success) {
        alert("Work completed");
        setBookings((prev) =>
          prev.map((booking) => (booking._id === _id ? { ...booking, status: "work_done" } : booking))
        );
      }
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || "OTP verification failed");
    }
  };

  const handleCancelBooking = async (_id) => {
    try {
      const confirmCancel = window.confirm("Are you sure you want to cancel this booking?");
      if (!confirmCancel) return;

      const cancellationReason = prompt("Enter cancellation reason");

      const res = await api.post("/booking/cancelBooking", { bookingId: _id, cancellationReason });
      if (res.data.success) {
        alert(res.data.message);
        setBookings((prev) =>
          prev.map((booking) => (booking._id === _id ? { ...booking, status: "cancelled" } : booking))
        );
      }
    } catch (error) {
      console.error(error);
      alert(error?.response?.data?.message || "Failed to cancel booking");
    }
  };

  // -- loading / empty states ------------------------------------------------

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: C.bg }}>
        <div className="text-center">
          <div
            className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto"
            style={{ borderColor: C.primary }}
          />
          <p className="mt-4 font-medium" style={{ color: C.ink }}>
            Loading bookings…
          </p>
        </div>
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: C.bg }}>
        <div
          className="rounded-2xl shadow-lg p-10 text-center max-w-md border"
          style={{ backgroundColor: C.card, borderColor: C.cardBorder }}
        >
          <h2 className="text-2xl font-bold" style={{ color: C.ink }}>
            No Bookings Found
          </h2>
          <p className="mt-3" style={{ color: C.ink2 }}>
            You don't have any bookings at the moment.
          </p>
        </div>
      </div>
    );
  }

  // -- render ----------------------------------------------------------------

  return (
    <div className="min-h-screen p-4 sm:p-6" style={{ backgroundColor: C.bg }}>
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="p-2 rounded-full transition-colors hover:bg-white"
            aria-label="Go back"
          >
            <ArrowLeft size={26} style={{ color: C.ink }} />
          </button>
          <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: C.ink }}>
            Worker Bookings
          </h1>
        </div>

        {/* Booking list */}
        <div className="grid gap-5">
          {bookings.map((booking) => {
            const isRequested = booking.status === "requested";
            const person = role === "worker" ? booking.customerName : booking.workerName;
            const phone = role === "worker" ? booking.customerPhone : booking.workerPhone;

            return (
              <div
                key={booking._id}
                className="rounded-2xl shadow-lg p-6 border hover:shadow-xl transition-shadow duration-300"
                style={{ backgroundColor: C.card, borderColor: C.cardBorder }}
              >
                {/* Card header: person + status */}
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-lg shrink-0"
                      style={{ backgroundColor: C.primary }}
                    >
                      {person ? person.charAt(0).toUpperCase() : "?"}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold truncate" style={{ color: C.ink }}>
                        {person}
                      </h2>
                      {phone && (
                        <p className="text-sm flex items-center gap-1.5" style={{ color: C.ink2 }}>
                          <Phone className="w-3.5 h-3.5" /> {phone}
                        </p>
                      )}
                    </div>
                  </div>
                  <StatusBadge status={booking.status} />
                </div>

                {/* Card body: details */}
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 mb-5">
                  <DetailRow label="Service" value={booking.serviceType} />

                  {isRequested ? (
                    <DetailRow
                      label="Requested Address"
                      icon={MapPin}
                      value={booking.address?.city}
                    />
                  ) : (
                    <>
                      <DetailRow
                        label="Time"
                        icon={Clock}
                        value={booking.startTime ? new Date(booking.startTime).toLocaleString() : "Not decided"}
                      />
                      <DetailRow label="Amount" value={`₹${booking.totalAmount || 0}`} />
                      <DetailRow
                        label="Address"
                        icon={MapPin}
                        value={[booking.address?.fullAddress, booking.address?.city].filter(Boolean).join(", ")}
                      />
                    </>
                  )}
                </div>

                {isRequested && (
                  <div
                    className="mb-5 rounded-xl px-4 py-3 space-y-1"
                    style={{ backgroundColor: "#F8F3FB" }}
                  >
                    <p className="text-sm font-semibold flex items-center gap-1.5" style={{ color: "#C0392B" }}>
                      <Clock className="w-3.5 h-3.5" /> Auto-cancel in {getRemainingTime(booking.expiresAt)}
                    </p>
                    <p className="text-sm italic" style={{ color: C.primary }}>
                      Waiting for worker confirmation and quote…
                    </p>
                  </div>
                )}

                {/* Card actions */}
                <div className="flex flex-wrap gap-3 pt-4 border-t" style={{ borderColor: C.cardBorder }}>
                  <ActionButton
                    disabled={!booking._id || booking.status === "cancelled" || booking.status === "work_done"}
                    onClick={() => navigate(`/chat/${booking._id}`)}
                  >
                    <span className="flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4" />
                      {booking.status === "cancelled"
                        ? "Booking Cancelled"
                        : booking.status === "work_done"
                        ? "Work Completed"
                        : "Chat Now"}
                    </span>
                  </ActionButton>

                  {(isRequested || booking.status === "accepted") && (
                    <ActionButton tone="danger" onClick={() => handleCancelBooking(booking._id)}>
                      <span className="flex items-center gap-1.5">
                        <XCircle className="w-4 h-4" /> Cancel Booking
                      </span>
                    </ActionButton>
                  )}
                </div>

                {/* Worker OTP flows */}
                {role === "worker" && booking.status === "accepted" && (
                  <div className="mt-4">
                    <div className="flex gap-2">
                      <OtpStep
                          label="Arrival verification"
                          sending={loadingBookingId === booking._id}
                          otpValue={otpInputs[booking._id] || ""}
                          onSendOtp={() => handleSendOtp(booking._id)}
                          onOtpChange={(otp)=>
                              setOtpInputs(prev=>({
                                  ...prev,
                                  [booking._id]: otp
                              }))
                          }
                          onVerify={() => handleVerifyOtp(booking._id)}
                          verifyLabel="Verify & Start Work"
                          sendTone="muted"
                          verifyTone="primary"
                      />
                  </div>
                  </div>
                )}

                {role === "worker" && booking.status === "in_progress" && (
                  <div className="mt-4">
                    <OtpStep
                      label="Work completion verification"
                      sending={loadingBookingId === booking._id}
                      otpValue={otpInputs[`completion_${booking._id}`] || ""}
                      onSendOtp={() => handleSendCompletionOtp(booking._id)}
                      onOtpChange={(e) =>
                        setOtpInputs((prev) => ({
                          ...prev,
                          [`completion_${booking._id}`]: otp,
                        }))
                      }
                      onVerify={() => handleVerifyCompletionOtp(booking._id)}
                      verifyLabel="Verify & Complete Work"
                      sendTone="soft"
                      verifyTone="dark"
                    />
                  </div>
                )}

                {/* Completed: payment summary + review */}
                {booking.status === "work_done" && (
                  <div
                    className="mt-5 rounded-2xl p-5 border"
                    style={{ backgroundColor: C.bg, borderColor: C.accent }}
                  >
                    <h3 className="font-bold text-lg flex items-center gap-2" style={{ color: C.ink }}>
                      <ShieldCheck className="w-5 h-5" style={{ color: "#2F8F6D" }} />
                      Work Completed
                    </h3>
                    <p className="mt-2 text-sm" style={{ color: C.ink2 }}>
                      Please pay the remaining amount directly to the worker.
                    </p>

                    <div
                      className="space-y-2.5 mt-4 rounded-xl p-4 border"
                      style={{ backgroundColor: C.card, borderColor: C.cardBorder }}
                    >
                      <div className="flex justify-between text-sm">
                        <span style={{ color: C.ink2 }}>Total Amount</span>
                        <span className="font-semibold" style={{ color: C.ink }}>
                          ₹{booking.totalAmount || 0}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span style={{ color: C.ink2 }}>Advance Paid</span>
                        <span className="font-semibold" style={{ color: "#2F8F6D" }}>
                          ₹{booking.advancePaid || 0}
                        </span>
                      </div>
                      <div className="flex justify-between items-center pt-2.5 border-t" style={{ borderColor: C.cardBorder }}>
                        <span className="font-bold" style={{ color: C.ink }}>
                          Remaining Amount
                        </span>
                        <span className="font-bold text-xl" style={{ color: C.primary }}>
                          ₹{booking.remainingAmount || 0}
                        </span>
                      </div>
                    </div>

                    <p className="mt-4 text-xs" style={{ color: C.ink2 }}>
                      Payment can be made directly via Cash, UPI or Bank Transfer.
                    </p>

                    {role === "customer" && (
                      <ActionButton
                        disabled={reviewStatus[booking._id]}
                        tone="primary"
                        onClick={() =>
                          navigate(`/reviewworker/${booking._id}`, {
                            state: {
                              workerName: booking.workerName,
                              workerEmail: booking.workerEmail,
                            },
                          })
                        }
                      >
                        <span className="flex items-center gap-1.5 px-1">
                          <Star className="w-4 h-4" />
                          {reviewStatus[booking._id] ? "Review Submitted" : "Review Worker"}
                        </span>
                      </ActionButton>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default ViewBookings;