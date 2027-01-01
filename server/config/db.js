import mongoose from 'mongoose'
import { dropLegacyBookingTTLIndex } from '../utils/syncExpiredBookings.js'


const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI)
        console.log("Database Connected successful")
        await dropLegacyBookingTTLIndex()
    }
    catch(error) {
        console.error('MongoDB connection error:', error);
        process.exit(1);
    }

}
export default connectDB;