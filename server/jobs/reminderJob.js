
import cron from 'node-cron';
import { Booking } from '../models/Booking.js';
import {
    sendSessionReminderEmail,
    sendAdminSessionReminderEmail,
} from "../services/emailService.js"

const startReminderJob = () => {

    cron.schedule('*/15 * * * *', async () => {
        try {
            const bookings = await Booking.find({ bookingStatus: 'confirmed', $or: [{ 'remindersSent.reminder24h': false }, { 'remindersSent.reminder1h': false }] }).populate('client', "fullName email phone").populate('category', "title")

            const currentTime = new Date()

            for (const booking of bookings) {
                const hoursLeft = (new Date(booking.bookingDate + "T" + booking.slotTime.startTime + ":00+05:30") - currentTime) / (1000 * 60 * 60)

                if (hoursLeft > 1 && hoursLeft <= 24 && booking.remindersSent.reminder24h === false) {
                    const [clientResult] = await Promise.allSettled([
                        sendSessionReminderEmail(booking, '24h'),
                        sendAdminSessionReminderEmail(booking, '24h'),
                    ])
                    if (clientResult.status === 'fulfilled' && clientResult.value) {
                        await Booking.findByIdAndUpdate(booking._id, { 'remindersSent.reminder24h': true })
                    }
                }
                if (hoursLeft > 0 && hoursLeft <= 1 && booking.remindersSent.reminder1h === false) {
                    const [clientResult] = await Promise.allSettled([
                        sendSessionReminderEmail(booking, '1h'),
                        sendAdminSessionReminderEmail(booking, '1h'),
                    ])
                    if (clientResult.status === 'fulfilled' && clientResult.value) {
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