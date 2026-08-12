import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  user: null,
  role: null,
  isAuthenticated: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,

  reducers: {
    // ✅ Login / Restore Session
    setCredentials: (state, action) => {
      const { user, role } = action.payload;

      state.user = user;
      state.role = role;
      state.isAuthenticated = true;

      // Optional local persistence
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("role", role);
    },

    // ✅ Restore from backend /me API
    restoreSession: (state, action) => {
      const { user, role } = action.payload;

      state.user = user;
      state.role = role;
      state.isAuthenticated = true;
    },
    updateUser(state, action) {
    state.user = {
        ...state.user,
        ...action.payload,
    };

    localStorage.setItem("user", JSON.stringify(state.user));
},

    // ✅ Logout
    logout: (state) => {
      state.user = null;
      state.role = null;
      state.isAuthenticated = false;

      localStorage.removeItem("user");
      localStorage.removeItem("role");
      localStorage.removeItem("fcmToken");
      localStorage.removeItem("persist:root");
    },
  },
});

export const { setCredentials, restoreSession, logout, updateUser } =
  authSlice.actions;

export default authSlice.reducer;
