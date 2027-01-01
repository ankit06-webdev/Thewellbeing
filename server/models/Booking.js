import mongoose from "mongoose";

const BookingSchema = new mongoose.Schema({
    client: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ServiceCategory',
        required: true
    },
    sessionMode: {
        type: String,
        enum: ['online', 'offline'],
        required: true
    },
    bookingDate: {
        type: String,
        index: true,
        required: true
    },
    slotTime: {
        startTime: {
            type: String,
            required: true
        },
        endTime: {
            type: String,
            required: true
        },
    },
    intakeResponses: [{
        questionText: {
            type: String,
            required: true
        },
        answer: {
            type: String,
            required: true
        },
    }],
    payment: {
        orderId: {
            type: String,
            index: true
        },
        paymentId: {
            type: String,
        },
        amountINR: {
            type: Number,
            required: true
        },
        status: {
            type: String,
            enum: ['pending', 'paid', 'failed', 'refunded'],
            default: 'pending'
        },
        paidAt: {
            type: Date,
        }
    },
    bookingStatus: {
        type: String,
        enum: ['awaiting_payment', 'confirmed', 'completed', 'cancelled', 'expired'],
        default: 'awaiting_payment'
    },
    lockExpiresAt: {
        type: Date
    },
    googleMeetLink: {
        type: String
    },
    googleCalendarEventId: {
        type: String
    },
    adminPrivateNotes: {
        type: String,
        select: false
    },
    remindersSent: {
        confirmation: {
            type: Boolean,
            default: false
        },
        reminder24h: {
            type: Boolean,
            default: false
        },
        reminder1h: {
            type: Boolean,
            default: false
        },
    },
}, { timestamps: true })

BookingSchema.index({ bookingDate: 1, 'slotTime.startTime': 1 }, { unique: true, partialFilterExpression: { bookingStatus: { $in: ['confirmed', 'awaiting_payment'] } } })

// NOTE: Do NOT add a TTL index on lockExpiresAt — destructive deletion causes 404s
// when a Razorpay webhook or /payment/verify arrives shortly after the hold deadline.
// Expired holds are transitioned softly to bookingStatus: 'expired' via releaseExpiredHolds().

export const Booking = mongoose.model('Booking', BookingSchema)