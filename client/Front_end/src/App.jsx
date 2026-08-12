import React from "react";
import { Routes } from "react-router-dom";
import { Route } from "react-router-dom";
import toast, { Toaster } from "react-hot-toast";
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useSelector } from "react-redux";
import {addBooking } from "./redux/slices/bookingSlice";


import Signup from "./pages/Signup";
import Signin from "./pages/Signin";
import Home from "./pages/Home";
import { setFcmToken } from "./redux/slices/notificationSlice";
import { generateToken } from "./notifications/firebase";
import CustomerProfileDetails from "./pages/CustomerProfileDetails";
import CustomerProfilePage from "./pages/CustomerProfilePage";
import WorkerProfileDetails from "./pages/WorkerProfileDetails";
import ChatPage from "./pages/ChatPage";
import CustomerProfileSetup from "./pages/CustomerProfileSetup";
import WorkerProfileSetup from "./pages/WorkerProfileSetup";
import WorkerProfilePage from "./pages/WorkerProfilePage";
import ViewAllWorkers from "./pages/ViewAllWorkers";
import ViewWorkerProfile from "./pages/ViewWorkerProfile";
import CreateBookingForm from "./pages/CreateBookingForm";
import AppLayout from "./pages/AppLayout";
import CreateQuoteForm from "./pages/CreateQuoteForm";
import ViewBookings from "./pages/viewBookings";
import socket from "./socket.js";
import useLoadBookings from "./hooks/useLoadBookings.js";
import ReviewWorker from "./pages/ReviewWorker.jsx";

function App() {

  const { user, role } = useSelector((state) => state.auth); // ⭐ GET USER HERE

  const dispatch = useDispatch();

  useEffect(() => {

  socket.on("new_booking", (booking) => {

    dispatch(addBooking(booking));

  });

  return () => {

    socket.off("new_booking");

  };

}, []);

  useLoadBookings();

  useEffect(() => {

    if (user?._id) {

      socket.emit("register_user", user._id);
    }

  }, [user]);
  
  // useEffect(() => {
  //   const setupFCM = async () => {
  //     const token = await generateToken();
  //     if (token) dispatch(setFcmToken(token));
  //   };
  //   setupFCM();
  // }, [dispatch]);




  return (
    <>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/signup" element={<Signup />} />
        <Route path="/signin" element={<Signin />} />
        

        {/* <Route path="/customerprofiledetails" element={<CustomerProfileDetails />} /> */}
        {/* <Route path="/customerprofile" element={<CustomerProfilePage />} /> */}
       {/* < Route path="/workerprofiledetails" element={<WorkerProfileDetails />} /> */}
        {/* <Route path="/workerprofile" element={<WorkerProfilePage/>}/>
        <Route path="/customerprofilesetup" element={<CustomerProfileSetup/>}/>
        <Route path="/workerprofilesetup" element={<WorkerProfileSetup/>}/>
        <Route path="/viewworkerprofile/:workerId" element={<ViewWorkerProfile/>}/>
        <Route path="/viewallworkerprofiles" element={<ViewAllWorkers/>}/>
        <Route path="/createbookingform/:workerEmail" element= {<CreateBookingForm/>}/> */}
        {/* <Route
          path="/chat"
          element={
            user ? (
              <ChatPage
                bookingId={"697e39627e1a25be477b2ebc"}
                currentUser={{ _id: user._id, role }}
              />
            ) : (
              <div>Please login to access chat</div>
            )
          }
        /> */}
          <Route path="/" element={<Home />} />
          <Route path="/chat/:bookingId" element={<ChatPage />} />
          <Route path="/customerprofile" element={<CustomerProfilePage />} />
          <Route path="/workerprofile" element={<WorkerProfilePage />} />
          <Route path="/customerprofilesetup" element={<CustomerProfileSetup />} />
          <Route path="/workerprofilesetup" element={<WorkerProfileSetup />} />
          <Route path="/viewworkerprofile/:workerId" element={<ViewWorkerProfile />} />
          <Route path="/viewallworkerprofiles" element={<ViewAllWorkers />} />
          <Route path="/createbookingform/:workerEmail" element={<CreateBookingForm />} />
          <Route path="/createquoteform" element={ <CreateQuoteForm/>}/>
          <Route path="/viewbookings" element={ <ViewBookings/>}/>
          <Route path="/reviewworker/:bookingId" element={ <ReviewWorker/>}/>
        
      </Routes>
    </>
  );
}


export default App;
