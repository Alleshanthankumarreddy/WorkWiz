import { useState } from "react";
import { Wrench, Menu, X } from "lucide-react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { logout } from "../../redux/slices/authSlice";
import React from "react";

export default function Navbar() {
  const [open, setOpen] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { isAuthenticated, user, role } = useSelector(
    (state) => state.auth
  );

  const handleLogout = () => {
    dispatch(logout());
    navigate("/");
  };

  const goTo = (path) => {
    navigate(path);
    setOpen(false);
  };

  return (
    <nav className="w-full bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

        {/* Logo */}
        <div
          className="flex items-center gap-3 cursor-pointer"
          onClick={() => navigate("/")}
        >
          <div className="w-10 h-10 rounded-lg bg-[#112D4E] flex items-center justify-center">
            <Wrench className="text-white" size={20} />
          </div>

          <h1 className="text-2xl font-bold text-[#112D4E]">
            WorkWiz
          </h1>
        </div>

        {/* Desktop Menu */}
        <ul className="hidden md:flex items-center gap-8 font-medium text-gray-700">

          <li
            className="cursor-pointer hover:text-[#112D4E]"
            onClick={() => navigate("/")}
          >
            Home
          </li>

          {/* Customer Menu */}
          {isAuthenticated && role === "customer" && (
            <>
              <li
                className="cursor-pointer hover:text-[#112D4E]"
                onClick={() => navigate("/viewallworkerprofiles")}
              >
                Workers
              </li>

              <li
                className="cursor-pointer hover:text-[#112D4E]"
                onClick={() => navigate("/viewbookings")}
              >
                My Bookings
              </li>

              <li
                className="cursor-pointer hover:text-[#112D4E]"
                onClick={() => navigate("/customerprofile")}
              >
                Profile
              </li>
            </>
          )}

          {/* Worker Menu */}
          {isAuthenticated && role === "worker" && (
            <>
              <li
                className="cursor-pointer hover:text-[#112D4E]"
                onClick={() => navigate("/viewbookings")}
              >
                Bookings
              </li>

              <li
                className="cursor-pointer hover:text-[#112D4E]"
                onClick={() => navigate("/workerprofile")}
              >
                Profile
              </li>
            </>
          )}

          {!isAuthenticated && (
            <>
              <li className="cursor-pointer hover:text-[#112D4E]">
                How It Works
              </li>

              <li className="cursor-pointer hover:text-[#112D4E]">
                Testimonials
              </li>
            </>
          )}
        </ul>

        {/* Desktop Buttons */}
        <div className="hidden md:flex items-center gap-3">

          {isAuthenticated ? (
            <>
              <span className="text-sm text-gray-600">
                Hi, {user?.name || role}
              </span>

              <button
                onClick={handleLogout}
                className="px-5 py-2 rounded-full bg-red-500 text-white hover:bg-red-600 transition"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => navigate("/signin")}
                className="px-5 py-2 rounded-full border border-[#112D4E] text-[#112D4E] hover:bg-gray-100 transition"
              >
                Sign In
              </button>

              <button
                onClick={() => navigate("/signup")}
                className="px-5 py-2 rounded-full bg-[#112D4E] text-white hover:bg-[#0c2340] transition"
              >
                Sign Up
              </button>
            </>
          )}

        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={28} /> : <Menu size={28} />}
        </button>

      </div>

      {/* Mobile Menu */}
      {open && (
        <div className="md:hidden border-t bg-white px-6 py-5">

          <div className="flex flex-col gap-4">

            <button
              onClick={() => goTo("/")}
              className="text-left"
            >
              Home
            </button>

            {isAuthenticated && role === "customer" && (
              <>
                <button
                  onClick={() => goTo("/viewallworkerprofiles")}
                  className="text-left"
                >
                  Workers
                </button>

                <button
                  onClick={() => goTo("/viewbookings")}
                  className="text-left"
                >
                  My Bookings
                </button>

                <button
                  onClick={() => goTo("/customerprofile")}
                  className="text-left"
                >
                  Profile
                </button>
              </>
            )}

            {isAuthenticated && role === "worker" && (
              <>
                <button
                  onClick={() => goTo("/viewbookings")}
                  className="text-left"
                >
                  Bookings
                </button>

                <button
                  onClick={() => goTo("/workerprofile")}
                  className="text-left"
                >
                  Profile
                </button>
              </>
            )}

            {!isAuthenticated && (
              <>
                <button className="text-left">
                  How It Works
                </button>

                <button className="text-left">
                  Testimonials
                </button>
              </>
            )}

            <hr />

            {isAuthenticated ? (
              <button
                onClick={handleLogout}
                className="px-5 py-2 rounded-lg bg-red-500 text-white"
              >
                Logout
              </button>
            ) : (
              <>
                <button
                  onClick={() => goTo("/signin")}
                  className="px-5 py-2 rounded-lg border border-[#112D4E]"
                >
                  Sign In
                </button>

                <button
                  onClick={() => goTo("/signup")}
                  className="px-5 py-2 rounded-lg bg-[#112D4E] text-white"
                >
                  Sign Up
                </button>
              </>
            )}

          </div>
        </div>
      )}
    </nav>
  );
}