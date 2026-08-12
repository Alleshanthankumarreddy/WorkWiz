import express from "express";
import { googleAuthSignin, googleAuthSignup, sendOtp, signin, signup } from "../Controllers/AuthControllers.js";
import auth from "../Middleware/authMiddleware.js";
import { signinLimiter, signupLimiter, otpLimiter } from "../Middleware/rateLimiter.js";
const AuthRouter = express.Router();

AuthRouter.post("/signup", signupLimiter, signup);
AuthRouter.post("/googlesignup", signupLimiter, googleAuthSignup);
AuthRouter.post("/sendotp", otpLimiter, sendOtp);
AuthRouter.post("/signin", signinLimiter, signin);
AuthRouter.post("/googlesignin", signinLimiter, googleAuthSignin)

export default AuthRouter;