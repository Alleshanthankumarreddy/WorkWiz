import React, { useState } from "react";
import {
  User,
  Phone,
  MapPin,
  Calendar,
  Home,
  Building,
  Navigation,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
  Sparkles,
  Shield,
  Heart,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import { useDispatch } from "react-redux";
import { updateUser } from "../redux/slices/authSlice";

// ---------------------------------------------------------------------------
// Design tokens — keep every color reference in one place so the palette
// stays consistent and easy to retune later.
// ---------------------------------------------------------------------------
const C = {
  navy: "#112D4E",
  blue: "#3F72AF",
  paleBlue: "#DBE2EF",
  surface: "#F9F7F7",
  error: "#C0392B",
  errorBg: "#FBEAE9",
};

const STEPS = [
  { id: 1, title: "Personal", icon: User },
  { id: 2, title: "Contact", icon: Phone },
  { id: 3, title: "Address", icon: MapPin },
];

// ---------------------------------------------------------------------------
// Small presentational helpers
// ---------------------------------------------------------------------------

/** Consistent label + icon input wrapper with inline validation message. */
function Field({ label, icon: Icon, error, hint, children, className = "" }) {
  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block text-xs font-bold uppercase tracking-widest" style={{ color: C.navy }}>
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 transition-colors"
            style={{ color: error ? C.error : C.blue }}
          />
        )}
        {children}
      </div>
      {error ? (
        <p className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: C.error }}>
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs" style={{ color: C.blue, opacity: 0.75 }}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Base classes for text/date/tel inputs, with an error-aware ring state. */
function inputClasses(hasIcon, hasError) {
  return [
    "w-full py-4 rounded-xl font-medium text-[15px] outline-none transition-all duration-200",
    hasIcon ? "pl-12 pr-4" : "px-4",
    "border-2",
  ].join(" ");
}

function inputStyle(hasError, focused) {
  return {
    backgroundColor: C.surface,
    color: C.navy,
    borderColor: hasError ? C.error : focused ? C.blue : "transparent",
    boxShadow: focused && !hasError ? `0 0 0 4px rgba(63, 114, 175, 0.12)` : "none",
  };
}

export default function CustomerProfileSetup() {
  const [form, setForm] = useState({
    fullName: "",
    phoneNumber: "",
    dateOfBirth: "",
    street: "",
    city: "",
    state: "",
    pinCode: "",
    country: "India",
    lat: 0,
    lng: 0,
  });

  const [errors, setErrors] = useState({});
  const [focusedField, setFocusedField] = useState(null);
  const [addressType, setAddressType] = useState("home");
  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const navigate = useNavigate();

  // -- helpers --------------------------------------------------------------

  const calculateAge = (dob) => {
    if (!dob) return null;
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handlePhoneChange = (e) => {
    const value = e.target.value.replace(/\D/g, "");
    if (value.length <= 10) {
      setForm((prev) => ({ ...prev, phoneNumber: value }));
      if (errors.phoneNumber) setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
    }
  };

  const validateStep = (step) => {
    const next = {};

    if (step === 1) {
      if (!form.fullName.trim()) next.fullName = "Enter your full name";
      if (!form.dateOfBirth) next.dateOfBirth = "Select your date of birth";
      else if (calculateAge(form.dateOfBirth) < 18)
        next.dateOfBirth = "You must be at least 18 years old to register";
    }

    if (step === 2) {
      if (form.phoneNumber.length !== 10) next.phoneNumber = "Enter a valid 10-digit phone number";
    }

    if (step === 3) {
      if (!form.street.trim()) next.street = "Enter your street address";
      if (!form.city.trim()) next.city = "Enter your city";
      if (!form.pinCode.trim()) next.pinCode = "Enter your PIN code";
      else if (!/^\d{6}$/.test(form.pinCode.trim())) next.pinCode = "PIN code must be 6 digits";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const nextStep = () => {
    if (!validateStep(currentStep)) return;
    setCurrentStep((s) => Math.min(s + 1, STEPS.length));
  };

  const prevStep = () => {
    setErrors({});
    setCurrentStep((s) => Math.max(s - 1, 1));
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrors((prev) => ({ ...prev, location: "Geolocation isn't supported by your browser" }));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setForm((prev) => ({
          ...prev,
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }));
        setErrors((prev) => ({ ...prev, location: undefined }));
        setLocating(false);
      },
      () => {
        setErrors((prev) => ({ ...prev, location: "Couldn't fetch location — allow location access and try again" }));
        setLocating(false);
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(3)) return;

    setSubmitError("");
    setLoading(true);

    const payload = {
      name: form.fullName,
      phone: form.phoneNumber,
      age: Number(calculateAge(form.dateOfBirth)),
      addressType,
      address: {
        street: form.street,
        city: form.city,
        state: form.state,
        pincode: form.pinCode,
      },
      location: {
        latitude: form.lat,
        longitude: form.lng,
      },
    };

    try {
      const res = await api.post("customer/createCustomerProfile", payload);
      dispatch(updateUser({
        name: res.data.profile.name,
      }));
      navigate("/");
    } catch (error) {
      console.error("Profile error:", error);
      setSubmitError(error.response?.data?.message || "Failed to save your profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const progressPct = ((currentStep - 1) / (STEPS.length - 1)) * 100;
const handlePinCodeChange = (e) => {
  const value = e.target.value.replace(/\D/g, ""); // Remove non-digits

  if (value.length <= 6) {
    setForm((prev) => ({
      ...prev,
      pinCode: value,
    }));

    if (errors.pinCode) {
      setErrors((prev) => ({
        ...prev,
        pinCode: undefined,
      }));
    }
  }
};

  const dispatch = useDispatch();
  const canSubmit =
  form.street.trim() &&
  form.city.trim() &&
  form.state.trim() &&
  form.pinCode.length === 6 &&
  form.lat !== 0 &&
  form.lng !== 0;
  return (
    <div className="min-h-screen flex items-center justify-center p-4 py-10" style={{ backgroundColor: C.surface }}>
      <style>{`
        @keyframes stepIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .step-panel { animation: stepIn 0.32s ease both; }
      `}</style>

      <div className="w-full max-w-3xl">
        {/* Header ------------------------------------------------------- */}
        <div className="text-center mb-9">
          <div className="flex justify-center mb-6">
            <div
              className="flex items-center justify-center w-20 h-20 rounded-3xl shadow-xl relative overflow-hidden"
              style={{ backgroundColor: C.navy }}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
              <Heart className="w-10 h-10" style={{ color: C.surface }} />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold mb-3 tracking-tight" style={{ color: C.navy }}>
            Complete Your <span style={{ color: C.blue }}>Profile</span>
          </h1>
          <p className="text-lg" style={{ color: C.blue }}>
            A few more details to personalize your experience
          </p>
        </div>

        {/* Feature pills -------------------------------------------------- */}
        <div className="flex flex-wrap justify-center gap-3 mb-10">
          {[
            { icon: Sparkles, label: "Personalized Service" },
            { icon: Shield, label: "Secure & Private" },
            { icon: Navigation, label: "Better Local Results" },
          ].map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-semibold shadow-sm"
              style={{ backgroundColor: C.paleBlue, color: C.blue }}
            >
              <Icon className="w-4 h-4" /> {label}
            </span>
          ))}
        </div>

        {/* Progress -------------------------------------------------------- */}
        <div className="mb-10">
          <div className="flex justify-between items-center mb-3">
            <span className="text-xs font-bold uppercase tracking-widest" style={{ color: C.blue }}>
              Step {currentStep} of {STEPS.length}
            </span>
            <span className="text-xs font-semibold" style={{ color: C.blue, opacity: 0.75 }}>
              {STEPS[currentStep - 1].title}
            </span>
          </div>

          <div className="relative h-1.5 rounded-full mb-6" style={{ backgroundColor: C.paleBlue }}>
            <div
              className="absolute inset-y-0 left-0 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%`, backgroundColor: C.blue }}
            />
          </div>

          <div className="flex justify-between items-start">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = step.id === currentStep;
              const isCompleted = step.id < currentStep;
              return (
                <div key={step.id} className="flex flex-col items-center gap-2 flex-1">
                  <div
                    className={`w-11 h-11 rounded-full flex items-center justify-center transition-all duration-300 ${
                      isActive ? "scale-110 shadow-md" : ""
                    }`}
                    style={{
                      backgroundColor: isActive || isCompleted ? C.blue : C.paleBlue,
                      color: isActive || isCompleted ? C.surface : C.blue,
                    }}
                  >
                    {isCompleted ? <CheckCircle className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <span
                    className="text-xs font-semibold hidden sm:block"
                    style={{ color: isActive ? C.navy : C.blue, opacity: isActive ? 1 : 0.7 }}
                  >
                    {step.title}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Card -------------------------------------------------------------- */}
        <div className="rounded-3xl shadow-2xl p-6 sm:p-9" style={{ backgroundColor: C.paleBlue }}>
          <form onSubmit={handleSubmit} noValidate>
            {/* Step 1 — Personal ------------------------------------------ */}
            {currentStep === 1 && (
              <div className="step-panel space-y-6" key="step-1">
                <h2 className="text-2xl font-bold flex items-center gap-3" style={{ color: C.navy }}>
                  <User className="w-6 h-6" />
                  Personal Information
                </h2>

                <div className="grid sm:grid-cols-2 gap-6">
                  <Field label="Full Name" icon={User} error={errors.fullName}>
                    <input
                      type="text"
                      name="fullName"
                      placeholder="John Doe"
                      value={form.fullName}
                      onChange={handleChange}
                      onFocus={() => setFocusedField("fullName")}
                      onBlur={() => setFocusedField(null)}
                      className={inputClasses(true, errors.fullName)}
                      style={inputStyle(errors.fullName, focusedField === "fullName")}
                    />
                  </Field>

                  <Field
                    label="Date of Birth"
                    icon={Calendar}
                    error={errors.dateOfBirth}
                    hint={
                      !errors.dateOfBirth && form.dateOfBirth
                        ? `Age: ${calculateAge(form.dateOfBirth)} years`
                        : undefined
                    }
                  >
                    <input
                      type="date"
                      name="dateOfBirth"
                      value={form.dateOfBirth}
                      onChange={handleChange}
                      onFocus={() => setFocusedField("dateOfBirth")}
                      onBlur={() => setFocusedField(null)}
                      max={new Date().toISOString().split("T")[0]}
                      className={inputClasses(true, errors.dateOfBirth)}
                      style={inputStyle(errors.dateOfBirth, focusedField === "dateOfBirth")}
                    />
                  </Field>
                </div>
              </div>
            )}

            {/* Step 2 — Contact --------------------------------------------- */}
            {currentStep === 2 && (
              <div className="step-panel space-y-6" key="step-2">
                <h2 className="text-2xl font-bold flex items-center gap-3" style={{ color: C.navy }}>
                  <Phone className="w-6 h-6" />
                  Contact Details
                </h2>

                <Field
                  label="Phone Number"
                  icon={Phone}
                  error={errors.phoneNumber}
                  hint={!errors.phoneNumber ? "We'll only use this for important updates and service communication" : undefined}
                >
                  <div className="relative">
                    <input
                      type="tel"
                      inputMode="numeric"
                      name="phoneNumber"
                      placeholder="9876543210"
                      value={form.phoneNumber}
                      onChange={handlePhoneChange}
                      onFocus={() => setFocusedField("phoneNumber")}
                      onBlur={() => setFocusedField(null)}
                      className={`${inputClasses(true, errors.phoneNumber)} text-lg tracking-wider`}
                      style={inputStyle(errors.phoneNumber, focusedField === "phoneNumber")}
                    />
                    {form.phoneNumber.length === 10 && !errors.phoneNumber && (
                      <CheckCircle
                        className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5"
                        style={{ color: C.blue }}
                      />
                    )}
                  </div>
                </Field>
              </div>
            )}

            {/* Step 3 — Address ----------------------------------------------- */}
            {currentStep === 3 && (
              <div className="step-panel space-y-6" key="step-3">
                <h2 className="text-2xl font-bold flex items-center gap-3" style={{ color: C.navy }}>
                  <MapPin className="w-6 h-6" />
                  Address Information
                </h2>

                {/* Address type */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold uppercase tracking-widest" style={{ color: C.navy }}>
                    Address Type
                  </label>
                  <div className="flex gap-3">
                    {[
                      { value: "home", icon: Home, label: "Home" },
                      { value: "work", icon: Building, label: "Work" },
                    ].map(({ value, icon: Icon, label }) => {
                      const active = addressType === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setAddressType(value)}
                          className="flex-1 flex flex-col items-center justify-center gap-2 py-4 rounded-xl font-semibold transition-all duration-200 border-2"
                          style={{
                            backgroundColor: active ? C.blue : C.surface,
                            color: active ? C.surface : C.navy,
                            borderColor: active ? C.navy : "transparent",
                            transform: active ? "scale(1.02)" : "scale(1)",
                          }}
                        >
                          <Icon className="w-5 h-5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Address fields */}
                <div className="grid sm:grid-cols-2 gap-6">
                  <Field label="Street" error={errors.street} className="sm:col-span-2">
                    <input
                      type="text"
                      name="street"
                      placeholder="House No, Street, Area"
                      value={form.street}
                      onChange={handleChange}
                      onFocus={() => setFocusedField("street")}
                      onBlur={() => setFocusedField(null)}
                      className={inputClasses(false, errors.street)}
                      style={inputStyle(errors.street, focusedField === "street")}
                    />
                  </Field>

                  <Field label="City" error={errors.city}>
                    <input
                      type="text"
                      name="city"
                      placeholder="City"
                      value={form.city}
                      onChange={handleChange}
                      onFocus={() => setFocusedField("city")}
                      onBlur={() => setFocusedField(null)}
                      className={inputClasses(false, errors.city)}
                      style={inputStyle(errors.city, focusedField === "city")}
                    />
                  </Field>

                  <Field label="State" error={errors.state}>
                    <input
                      type="text"
                      name="state"
                      placeholder="State"
                      value={form.state}
                      onChange={handleChange}
                      onFocus={() => setFocusedField("state")}
                      onBlur={() => setFocusedField(null)}
                      className={inputClasses(false, errors.state)}
                      style={inputStyle(errors.state, focusedField === "state")}
                    />
                  </Field>

                  <Field label="PIN Code" error={errors.pinCode} className="sm:col-span-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      name="pinCode"
                      placeholder="6-digit PIN code"
                      value={form.pinCode}
                      onChange={handlePinCodeChange}
                      onFocus={() => setFocusedField("pinCode")}
                      onBlur={() => setFocusedField(null)}
                      className={inputClasses(false, errors.pinCode)}
                      style={inputStyle(errors.pinCode, focusedField === "pinCode")}
                    />
                  </Field>
                </div>

                {/* Location capture */}
                <div className="pt-2 flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={getCurrentLocation}
                    disabled={locating}
                    className="px-5 py-3 rounded-xl font-semibold text-white transition-all flex items-center gap-2 disabled:opacity-60"
                    style={{ backgroundColor: C.navy }}
                  >
                    {locating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Locating…
                      </>
                    ) : (
                      <>
                        <MapPin className="w-4 h-4" />
                        Use My Current Location
                      </>
                    )}
                  </button>

                  {form.lat !== 0 && form.lng !== 0 && (
                    <div
                      className="inline-flex items-center gap-2 rounded-full px-4 py-2 shadow-sm"
                      style={{ backgroundColor: C.surface }}
                    >
                      <CheckCircle className="w-4 h-4" style={{ color: C.blue }} />
                      <span className="text-sm font-medium" style={{ color: C.navy }}>
                        Location captured
                      </span>
                    </div>
                  )}

                  {errors.location && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: C.error }}>
                      <AlertCircle className="w-3.5 h-3.5" />
                      {errors.location}
                    </p>
                  )}
                </div>
              </div>
            )}

            {submitError && (
              <div
                className="mt-6 flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm font-medium"
                style={{ backgroundColor: C.errorBg, color: C.error }}
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                {submitError}
              </div>
            )}

            {/* Navigation ------------------------------------------------- */}
            <div className="flex justify-between items-center pt-8 mt-8 border-t" style={{ borderColor: "rgba(63,114,175,0.25)" }}>
              <button
                type="button"
                onClick={prevStep}
                disabled={currentStep === 1}
                className="px-6 py-3 rounded-xl font-semibold transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
                style={{ backgroundColor: C.surface, color: C.navy }}
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>

              {currentStep < STEPS.length ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="px-8 py-3 rounded-xl font-semibold transition-all duration-200 hover:shadow-lg flex items-center gap-2"
                  style={{ backgroundColor: C.blue, color: C.surface }}
                >
                  Next Step
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading || !canSubmit}
                  className="px-8 py-3 rounded-xl font-bold transition-all duration-200 hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                  style={{ backgroundColor: C.navy, color: C.surface }}
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Saving…
                    </>
                  ) : (
                    <>
                      Complete Profile
                      <CheckCircle className="w-5 h-5" />
                    </>
                  )}
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Privacy note --------------------------------------------------- */}
        <div className="text-center mt-8 flex items-center justify-center gap-2">
          <Shield className="w-4 h-4" style={{ color: C.blue, opacity: 0.75 }} />
          <p className="text-sm" style={{ color: C.blue, opacity: 0.75 }}>
            Your information is secure and only used to provide you with better service
          </p>
        </div>
      </div>
    </div>
  );
}