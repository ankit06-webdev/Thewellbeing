import { Booking } from '../models/Booking.js';

const YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Wait 30 minutes after the scheduled IST end time before auto-completing
export const AUTO_COMPLETE_GRACE_MINUTES = 30;
export const AUTO_COMPLETE_GRACE_MS = AUTO_COMPLETE_GRACE_MINUTES * 60 * 1000;

const getTodayIST = (nowMs = Date.now()) =>
    new Date(nowMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/**
 * Transitions any 'confirmed' booking whose scheduled IST end time
 * plus the 30-minute grace period has passed to 'completed'.
 * Runs safely without throwing so callers (cron or GET handlers) never fail.
 */
export const syncCompletedBookings = async (nowMs = Date.now()) => {
    try {
        const todayIST = getTodayIST(nowMs);
        const candidates = await Booking.find({
            bookingStatus: 'confirmed',
            bookingDate: { $lte: todayIST },
        })
            .select('_id bookingDate slotTime')
            .lean();

        if (!candidates.length) {
            return 0;
        }

        const idsToComplete = [];

        for (const booking of candidates) {
            const dateStr = typeof booking?.bookingDate === 'string' ? booking.bookingDate.trim() : '';
            const rawEnd = booking?.slotTime?.endTime || booking?.slotTime?.startTime || '';
            const endTime = typeof rawEnd === 'string' ? rawEnd.trim() : '';

            if (!YYYY_MM_DD_REGEX.test(dateStr) || !HH_MM_REGEX.test(endTime)) {
                continue;
            }

            const endMs = new Date(`${dateStr}T${endTime}:00+05:30`).getTime();
            if (Number.isFinite(endMs) && nowMs >= endMs + AUTO_COMPLETE_GRACE_MS) {
                idsToComplete.push(booking._id);
            }
        }

        if (!idsToComplete.length) {
            return 0;
        }

        const result = await Booking.updateMany(
            { _id: { $in: idsToComplete }, bookingStatus: 'confirmed' },
            { $set: { bookingStatus: 'completed' } }
        );

        const count = result?.modifiedCount || 0;
        if (count > 0) {
            console.log(`[AutoComplete] Marked ${count} past confirmed booking(s) as completed.`);
        }
        return count;
    } catch (error) {
        console.error('[AutoComplete] Failed to sync completed bookings:', error?.message || error);
        return 0;
    }
};
