
import cron from 'node-cron';
import { Booking } from '../models/Booking.js';
import {
    sendBookingConfirmationEmail,
    sendSessionReminderEmail,
    sendAdminSessionReminderEmail,
} from "../services/emailService.js"
import { syncCompletedBookings } from "../utils/syncCompletedBookings.js"
import { releaseExpiredHolds } from "../utils/syncExpiredBookings.js"

const startReminderJob = () => {

    cron.schedule('*/15 * * * *', async () => {
        try {
            await Promise.all([syncCompletedBookings(), releaseExpiredHolds()])
            const bookings = await Booking.find({
                bookingStatus: 'confirmed',
                $or: [
                    { 'remindersSent.confirmation': false },
                    { 'remindersSent.reminder24h': false },
                    { 'remindersSent.reminder1h': false },
                ],
            }).populate('client', "fullName email phone").populate('category', "title")

            const currentTime = new Date()

            for (const booking of bookings) {
                const sessionStartMs = new Date(booking.bookingDate + "T" + booking.slotTime.startTime + ":00+05:30").getTime()
                const hoursLeft = (sessionStartMs - currentTime.getTime()) / (1000 * 60 * 60)

                // Retry client confirmation email if initial SMTP send failed or timed out
                if (hoursLeft > 0 && booking.remindersSent?.confirmation === false) {
                    const sent = await sendBookingConfirmationEmail(booking)
                    if (sent) {
                        await Booking.findByIdAndUpdate(booking._id, { 'remindersSent.confirmation': true })
                    }
                }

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