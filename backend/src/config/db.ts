import mongoose from "mongoose";
import { setServers } from "node:dns";

const MONGODB_URI = process.env.MONGODB_URI;

export async function connectDB() {
    if (!MONGODB_URI) {
        throw new Error("MONGODB_URI is missing from .env file");
    }

    try {
        // Use public DNS servers for MongoDB SRV resolution
        setServers(["8.8.8.8", "1.1.1.1"]);

        await mongoose.connect(MONGODB_URI);

        console.log("MongoDB connected successfully!");
    } catch (error) {
        console.error("MongoDB connection failed:", error);
        throw error;
    }
}