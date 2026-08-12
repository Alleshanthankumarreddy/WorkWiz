import cron from "node-cron";
import Booking from "../Models/BookingModel.js";


let isRunning = false;

cron.schedule("* * * * *", async () => {

  if (isRunning) {
    console.log("Previous cron still running...");
    return;
  }

  isRunning = true;

  try {

    const now = new Date();

    const result = await Booking.updateMany(
      {
        status: "requested",
        expiresAt: { $lte: now }
      },
      {
        $set: {
          status: "cancelled"
        }
      }
    );

    if (result.modifiedCount > 0) {
      console.log(
        `${result.modifiedCount} bookings cancelled`
      );
    }

  } catch (error) {

    console.log(error);

  } finally {

    isRunning = false;

  }

});