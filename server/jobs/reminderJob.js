
import cron from 'node-cron';
import { Booking } from '../models/Booking.js';
import { sendSessionReminderEmail } from "../services/emailService.js"

const startReminderJob = () => {

    cron.schedule('*/15 * * * *', async () => {
        try {
            const bookings = await Booking.find({ bookingStatus: 'confirmed', $or: [{ 'remindersSent.reminder24h': false }, { 'remindersSent.reminder1h': false }] }).populate('client', "fullName email").populate('category', "title")

            const currentTime = new Date()

            for (const booking of bookings) {
                const hoursLeft = (new Date(booking.bookingDate + "T" + booking.slotTime.startTime + ":00+05:30") - currentTime) / (1000 * 60 * 60)

                if (hoursLeft > 1 && hoursLeft <= 24 && booking.remindersSent.reminder24h === false) {
                    const sendSuccess = await sendSessionReminderEmail(booking, '24h')
                    if (sendSuccess) {
                        await Booking.findByIdAndUpdate(booking._id, { 'remindersSent.reminder24h': true })
                    }
                }
                if (hoursLeft > 0 && hoursLeft <= 1 && booking.remindersSent.reminder1h === false) {
                    const sendSuccess = await sendSessionReminderEmail(booking, '1h')
                    if (sendSuccess) {
                        await Booking.findByIdAndUpdate(booking._id, { 'remindersSent.reminder1h': true })
                    }
                }
            }

        } catch (error) {
            console.error(error)
        }
    });
}

export {startReminderJob}