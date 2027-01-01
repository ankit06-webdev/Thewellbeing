import crypto from "crypto"
import { Booking } from "../models/Booking.js"
import { User } from "../models/User.js"
import { sendBookingConfirmationEmail, sendAdminNewBookingEmail } from "../services/emailService.js";
import { createGoogleMeetEvent } from "../services/googleCalendarService.js";
import { maskMeetLinkOutsideJoinWindow } from "../utils/meetLinkMask.js";

const isValidSignature = (payload, secret, signature) => {

    const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(payload)
        .digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'utf8');
    const signatureBuffer = Buffer.from(signature, 'utf8');

    const isAuthentic =
        expectedBuffer.length === signatureBuffer.length &&
        crypto.timingSafeEqual(expectedBuffer, signatureBuffer);

    return isAuthentic
}

const withTimeout = (promise, ms, label) =>
    Promise.race([
        promise,
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
        ),
    ]);

const confirmBookingPayment = async (orderId, paymentId) => {
    const confirmFields = {
        bookingStatus: 'confirmed',
        'payment.paymentId': paymentId,
        'payment.status': 'paid',
        'payment.paidAt': new Date(),
    };

    // Happy path: booking is still within its active awaiting_payment hold
    let updatedBooking = await Booking.findOneAndUpdate(
        { 'payment.orderId': orderId, bookingStatus: 'awaiting_payment' },
        confirmFields,
        { returnDocument: 'after' }
    )
        .populate('client', 'fullName email phone')
        .populate('category', 'title');

    // Late webhook / verify recovery: if the hold was soft-expired, try to safely reclaim
    // the slot (the unique partial index guarantees we can never double-book).
    if (!updatedBooking) {
        const existing = await Booking.findOne({ 'payment.orderId': orderId });
        if (!existing) {
            return { status: 404, success: false, message: "Booking not found", data: null };
        }

        if (existing.bookingStatus === 'confirmed' || existing.bookingStatus === 'completed') {
            return { status: 200, success: true, message: "Booking already confirmed", data: existing };
        }

        if (existing.bookingStatus === 'expired') {
            try {
                updatedBooking = await Booking.findOneAndUpdate(
                    { _id: existing._id, bookingStatus: 'expired' },
                    confirmFields,
                    { returnDocument: 'after' }
                )
                    .populate('client', 'fullName email phone')
                    .populate('category', 'title');

                if (updatedBooking) {
                    console.log(`[PaymentConfirm] Recovered soft-expired booking ${updatedBooking._id} for order ${orderId}`);
                }
            } catch (recoverErr) {
                if (recoverErr?.code === 11000) {
                    // Another client booked the slot after expiry — preserve captured payment proof!
                    const recorded = await Booking.findByIdAndUpdate(
                        existing._id,
                        {
                            $set: {
                                'payment.paymentId': paymentId,
                                'payment.status': 'paid',
                                'payment.paidAt': new Date(),
                            },
                        },
                        { returnDocument: 'after' }
                    );
                    console.error(
                        `[PaymentConfirm][DOUBLE_BOOKING_CONFLICT] Payment ${paymentId} captured for expired order ${orderId} (booking ${existing._id}), but slot ${existing.bookingDate} ${existing.slotTime?.startTime} is already taken.`
                    );
                    return {
                        status: 409,
                        success: false,
                        message: "Payment was received after your hold expired and the slot has been booked by someone else. Please contact the clinic for priority rescheduling or a refund.",
                        data: recorded,
                    };
                }
                throw recoverErr;
            }
        } else {
            return { status: 409, success: false, message: `Booking is currently ${existing.bookingStatus}`, data: existing };
        }
    }

    if (updatedBooking) {
        const needsCalendarEvent =
            !updatedBooking.googleCalendarEventId &&
            !(updatedBooking.sessionMode === 'online' && updatedBooking.googleMeetLink);

        if (needsCalendarEvent) {
            const calendarPromise = createGoogleMeetEvent(updatedBooking).then(
                async ({ googleMeetLink, googleCalendarEventId }) => {
                    if (googleMeetLink || googleCalendarEventId) {
                        const meetUpdate = {};
                        if (googleMeetLink) meetUpdate.googleMeetLink = googleMeetLink;
                        if (googleCalendarEventId) meetUpdate.googleCalendarEventId = googleCalendarEventId;
                        await Booking.findByIdAndUpdate(updatedBooking._id, meetUpdate);
                    }
                    return { googleMeetLink, googleCalendarEventId };
                }
            );

            try {
                const { googleMeetLink, googleCalendarEventId } = await withTimeout(
                    calendarPromise,
                    6000,
                    'Google Calendar event creation'
                );
                if (googleMeetLink) updatedBooking.googleMeetLink = googleMeetLink;
                if (googleCalendarEventId) updatedBooking.googleCalendarEventId = googleCalendarEventId;
            } catch (calErr) {
                console.error('[PaymentConfirm] Calendar event still running or timed out:', calErr?.message || calErr);
                // Prevent unhandled rejection if calendarPromise fails after timeout
                calendarPromise.catch((err) =>
                    console.error('[PaymentConfirm] Late calendar error:', err?.message || err)
                );
            }
        }

        // Send client & admin emails asynchronously so slow/blocked SMTP never times out payment verification
        Promise.allSettled([
            sendBookingConfirmationEmail(updatedBooking),
            sendAdminNewBookingEmail(updatedBooking),
        ]).then(([clientEmailResult]) => {
            if (clientEmailResult.status === 'fulfilled' && clientEmailResult.value) {
                Booking.findByIdAndUpdate(updatedBooking._id, {
                    'remindersSent.confirmation': true,
                }).catch((err) => console.error('[PaymentConfirm] Failed to mark confirmation sent:', err));
            }
        }).catch((err) => console.error('[PaymentConfirm] Async email error:', err));

        return { status: 200, success: true, message: 'Booking Confirmed', data: updatedBooking };
    }

    return { status: 404, success: false, message: "Booking not found", data: null };
}


const verifyPayment = async (req, res) => {
    try {

        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: 'Missing payment details'
            })
        }

        const apiSecret = process.env.RAZORPAY_API_SECRET
        if (!apiSecret) {
            console.error('[PaymentVerify] RAZORPAY_API_SECRET is not configured')
            return res.status(500).json({
                success: false,
                message: 'Payment verification is not configured on the server'
            })
        }

        const user = await User.findOne({ firebaseUid: req.user.uid }).select('_id').lean()
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            })
        }

        const ownedBooking = await Booking.findOne({ 'payment.orderId': razorpay_order_id })
            .select('_id client')
            .lean()
        if (!ownedBooking) {
            return res.status(404).json({
                success: false,
                message: 'Booking not found'
            })
        }
        if (String(ownedBooking.client) !== String(user._id)) {
            return res.status(403).json({
                success: false,
                message: 'Access denied for this booking'
            })
        }

        const body = razorpay_order_id + "|" + razorpay_payment_id

        const isAuthentic = isValidSignature(body, apiSecret, razorpay_signature)

        if (!isAuthentic) {
            return res.status(400).json({ success: false, message: 'Invalid payment signature' });
        }

        const result = await confirmBookingPayment(razorpay_order_id, razorpay_payment_id)
        const safeData = result.data ? maskMeetLinkOutsideJoinWindow(result.data, Date.now()) : null
        return res.status(result.status).json({ ...result, data: safeData })

    } catch (error) {
        console.error(error)
        res.status(500).json({ success: false, message: "Payment verification failed" })
    }

}

const handleWebhook = async (req, res) => {
    try {

        const signature = req.headers['x-razorpay-signature'];

        if (!signature) {
            return res.status(400).json({ success: false, message: "Signature not found" })
        }

        const secret = process.env.RAZORPAY_WEBHOOK_SECRET
        if (!secret) {
            console.error('[PaymentWebhook] RAZORPAY_WEBHOOK_SECRET is not configured')
            return res.status(500).json({ success: false, message: "Webhook secret not configured" })
        }

        const payload = req.rawBody
        if (!payload) {
            return res.status(400).json({ success: false, message: "Raw webhook payload missing" })
        }

        const isAuthentic = isValidSignature(payload, secret, signature)

        if (!isAuthentic) {
            return res.status(400).json({ success: false, message: 'Invalid payment signature' });
        }

        if (req.body?.event !== 'payment.captured') {
            return res.status(200).json({ received: true })
        }

        const paymentEntity = req.body?.payload?.payment?.entity
        if (!paymentEntity?.order_id || !paymentEntity?.id) {
            return res.status(400).json({ success: false, message: "Incomplete payment webhook payload" })
        }

        const orderId = paymentEntity.order_id
        const paymentId = paymentEntity.id

        const result = await confirmBookingPayment(orderId, paymentId)
        return res.status(result.status).json(result)

    } catch (error) {
        console.error(error)
        res.status(500).json({ success: false, message: "Payment verification failed" })
    }

}

export { verifyPayment, handleWebhook }