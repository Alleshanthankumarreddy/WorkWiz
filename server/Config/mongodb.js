import mongoose from "mongoose";

export const connectDB = async() => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("MongoDB connected successfully");
    } catch (error) {
        console.log("Error had occured while connecting the DataBase: " + error.message);
        process.exit(1);  // Exit if DB fails
    }
};