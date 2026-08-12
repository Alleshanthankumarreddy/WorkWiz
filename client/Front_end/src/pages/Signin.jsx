import React, { useState } from "react";
import api from "../api/axios.js"
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { setCredentials } from "../redux/slices/authSlice";
import { setBookings } from "../redux/slices/bookingSlice";
import { generateToken } from "../notifications/firebase";
import { GoogleLogin } from "@react-oauth/google";

import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  Key,
  UserCircle,
  Briefcase,
} from "lucide-react";

function Signin() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    role: "customer",
  });

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const bookings = useSelector((state) => state.bookings.bookings);

console.log("Redux bookings:", bookings);

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleRoleChange = (role) => {
    setForm((prev) => ({
      ...prev,
      role,
    }));
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  setIsLoading(true);

  try {
    const fcmToken = await generateToken();

    const { data } = await api.post("/auth/signin", {
      email: form.email,
      password: form.password,
      role: form.role,
      fcmToken,
    });

    if (!data.success) {
      throw new Error(data.message || "Signin failed");
    }

    // ✅ Store only user data in Redux
    dispatch(
      setCredentials({
        user: data.user,
        role: data.role,
      })
    );

    // ✅ Navigate by role
    if (data.role === "customer") {
      navigate("/");
    } else if (data.role === "worker") {
      navigate("/");
    } else {
      navigate("/viewallworkerprofiles");
    }
  } catch (error) {
  if (error.response?.status === 429) {
    alert(error.response.data.message);
    return;
  }

  alert(
    error.response?.data?.message ||
    "Signin failed. Please try again."
  );
} finally {
    setIsLoading(false);
  }
};



const googleSignin = async (credential) => {
  try {
    setIsLoading(true);

    const fcmToken = await generateToken();

    const res = await api.post("/auth/googlesignin", {
      token: credential,
      role: form.role,
      fcmToken,
    });

    if (!res.data.success) {
      throw new Error(res.data.message);
    }

    // ✅ Store user data only
    dispatch(
      setCredentials({
        user: res.data.user,
        role: res.data.role,
      })
    );

    // ✅ Fetch bookings
    try {
      const bookingsRes = await api.post(
        "/booking/getRequestedBookings",
        {
          role: res.data.role,
        }
      );

      if (bookingsRes.data.success) {
        dispatch(setBookings(bookingsRes.data.bookings));
      }
    } catch (err) {
      console.error("Booking fetch failed", err);
    }

    // ✅ Navigate
    if (res.data.role === "admin") {
      navigate("/viewAllWorkerProfiles");
    } else {
      navigate("/");
    }

  } catch (err) {
  if (err.response?.status === 429) {
    alert(err.response.data.message);
    return;
  }

  alert(
    err.response?.data?.message ||
    "Google signin failed"
  );
}finally {
    setIsLoading(false);
  }
};

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ backgroundColor: "#F9F7F7" }}
    >
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-6">
            <div
              className="flex items-center justify-center w-20 h-20 rounded-2xl shadow-lg"
              style={{ backgroundColor: "#112D4E" }}
            >
              <Key className="w-10 h-10 text-white" />
            </div>
          </div>

          <h1 className="text-4xl font-bold mb-2 text-[#112D4E]">
            Welcome to <span className="text-[#3F72AF]">WorkWiz</span>
          </h1>

          <p className="text-lg text-[#3F72AF]">
            Sign in to access your account
          </p>
        </div>
        
        {/* Main Card */}
        <div className="rounded-2xl shadow-xl p-8 space-y-6 mt-6 bg-[#DBE2EF]">
          <form onSubmit={handleSubmit} className="space-y-6">
          {/* Role Selector */}
          <div className="space-y-3">
            <label className="block text-sm font-semibold uppercase tracking-wide" style={{ color: '#112D4E' }}>
              Sign in as
            </label>
            <div className="flex gap-4">
              {[
                { value: "customer", icon: UserCircle, label: "👤 Customer" },
                { value: "worker", icon: Briefcase, label: "🔧 Worker" }
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleRoleChange(option.value)}
                  className={`flex-1 py-4 rounded-xl font-semibold transition-all duration-300 border-2 ${
                    form.role === option.value
                      ? "border-white shadow-lg transform scale-[1.02]"
                      : "border-transparent hover:border-white/50"
                  }`}
                  style={{
                    backgroundColor:
                      form.role === option.value ? "#3F72AF" : "#F9F7F7",
                    color:
                      form.role === option.value ? "#F9F7F7" : "#112D4E",
                  }}
                >
                  {option.label}
                </button>

              ))}
            </div>
          </div>
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-[#112D4E] mb-2">
                Email Address
              </label>

              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3F72AF]" />
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                  placeholder="name@example.com"
                  className="w-full pl-12 py-4 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#3F72AF]"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex justify-between mb-2">
                <label className="text-sm font-medium text-[#112D4E]">
                  Password
                </label>
              </div>

              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-[#3F72AF]" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  required
                  placeholder="Enter your password"
                  className="w-full pl-12 pr-12 py-4 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#3F72AF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#3F72AF]"
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading || !form.email || !form.password}
              className="w-full py-4 rounded-xl font-bold text-white bg-[#112D4E] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isLoading ? "Signing In..." : <>Sign In <ArrowRight /></>}
            </button>

            {/* Divider */}
            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#3F72AF]" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-3 bg-[#DBE2EF] text-[#112D4E]">
                  Or continue with
                </span>
              </div>
            </div>

            {/* ✅ Google Sign-in Button */}
            <GoogleLogin
              onSuccess={(credentialResponse) => {
                googleSignin(credentialResponse.credential);
              }}
              onError={() => {
                alert("Google Signin Failed");
              }}
            />
          </form>

          {/* Signup Link */}
          <div className="text-center mt-6">
            <p className="text-[#112D4E]">
              Don't have an account?{" "}
              <button
                type="button"
                onClick={() => navigate("/signup")}
                className="font-semibold text-[#3F72AF] hover:underline"
              >
                Sign Up
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Signin;