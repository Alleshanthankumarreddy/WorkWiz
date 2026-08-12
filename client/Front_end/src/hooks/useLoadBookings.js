import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import api from "../api/axios";
import { setBookings } from "../redux/slices/bookingSlice";

const useLoadBookings = () => {

  const dispatch = useDispatch();

  const user = useSelector((state) => state.auth.user);

  const role = useSelector((state) => state.auth.role);

  useEffect(() => {

    if (!user?._id || !role) return;

    const fetchBookings = async () => {

      try {

        const res = await api.post(
          "/booking/getRequestedBookings",
          { role }
        );

        if (res.data.success) {

          dispatch(setBookings(res.data.bookings));
        }

      } catch (err) {

        console.error("Failed to load bookings", err);
      }
    };

    fetchBookings();

  }, [user, role]);

};

export default useLoadBookings;