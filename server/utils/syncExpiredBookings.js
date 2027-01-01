import { Booking } from '../models/Booking.js';

/**
 * Soft-expires any 'awaiting_payment' booking whose hold deadline has passed.
 * Preserves the document (unlike a MongoDB TTL index) so late Razorpay webhooks
 * can still recover the booking or record captured payment proof safely.
 * Never throws so callers (cron, GET, initiateBooking) remain resilient.
 */
export const releaseExpiredHolds = async ({ bookingDate, startTime, now = new Date() } = {}) => {
    try {
        const filter = {
            bookingStatus: 'awaiting_payment',
            lockExpiresAt: { $lte: now },
        };

        if (bookingDate) {
            filter.bookingDate = bookingDate;
        }
        if (startTime) {
            filter['slotTime.startTime'] = startTime;
        }

        const result = await Booking.updateMany(filter, {
            $set: { bookingStatus: 'expired' },
        });

        const count = result?.modifiedCount || 0;
        if (count > 0) {
            console.log(`[ExpiredHolds] Released ${count} expired awaiting_payment hold(s).`);
        }
        return count;
    } catch (error) {
        console.error('[ExpiredHolds] Failed to release expired holds:', error?.message || error);
        return 0;
    }
};

/**
 * Drops the legacy destructive MongoDB TTL index on lockExpiresAt if it still
 * exists in an already-initialized database (e.g., MongoDB Atlas).
 */
export const dropLegacyBookingTTLIndex = async () => {
    try {
        const indexes = await Booking.collection.indexes();
        const ttlIndexes = indexes.filter(
            (idx) =>
                idx?.expireAfterSeconds !== undefined &&
                idx?.key &&
                Object.prototype.hasOwnProperty.call(idx.key, 'lockExpiresAt')
        );

        for (const idx of ttlIndexes) {
            await Booking.collection.dropIndex(idx.name);
            console.log(`[BookingIndex] Dropped legacy TTL index "${idx.name}" on lockExpiresAt.`);
        }
    } catch (error) {
        // Ignore missing collection (NamespaceNotFound = 26) or missing index (IndexNotFound = 27)
        if (error?.code === 26 || error?.code === 27) {
            return;
        }
        console.error('[BookingIndex] Failed to check/drop legacy TTL index:', error?.message || error);
    }
};
