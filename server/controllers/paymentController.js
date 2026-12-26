import crypto from "crypto"
import { Booking } from "../models/Booking.js"
import { sendBookingConfirmationEmail, sendAdminNewBookingEmail } from "../services/emailService.js";
import { createGoogleMeetEvent } from "../services/googleCalendarService.js";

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

const confirmBookingPayment = async (orderId, paymentId) => {

    const updatedBooking = await Booking.findOneAndUpdate({ 'payment.orderId': orderId, bookingStatus: 'awaiting_payment' }, { bookingStatus: 'confirmed', 'payment.paymentId': paymentId, 'payment.status': 'paid', 'payment.paidAt': new Date() }, { returnDocument: 'after' }).populate('client', 'fullName email phone').populate('category', 'title')

    if (updatedBooking) {
        const needsCalendarEvent =
            !updatedBooking.googleCalendarEventId &&
            !(updatedBooking.sessionMode === 'online' && updatedBooking.googleMeetLink);

        if (needsCalendarEvent) {
            const { googleMeetLink, googleCalendarEventId } = await createGoogleMeetEvent(updatedBooking);
            if (googleMeetLink || googleCalendarEventId) {
                const meetUpdate = {};
                if (googleMeetLink) meetUpdate.googleMeetLink = googleMeetLink;
                if (googleCalendarEventId) meetUpdate.googleCalendarEventId = googleCalendarEventId;
                await Booking.findByIdAndUpdate(updatedBooking._id, meetUpdate);
                if (googleMeetLink) updatedBooking.googleMeetLink = googleMeetLink;
                if (googleCalendarEventId) updatedBooking.googleCalendarEventId = googleCalendarEventId;
            }
        }

        const [clientEmailResult] = await Promise.allSettled([
            sendBookingConfirmationEmail(updatedBooking),
            sendAdminNewBookingEmail(updatedBooking),
        ]);

        if (clientEmailResult.status === 'fulfilled' && clientEmailResult.value) {
            await Booking.findByIdAndUpdate(updatedBooking._id, { 'remindersSent.confirmation': true })
        }

        return { status: 200, success: true, message: 'Booking Confirmed', data: updatedBooking };
    }

    const booking = await Booking.findOne({ 'payment.orderId': orderId })
    if (booking && booking.bookingStatus === 'confirmed') {
        return { status: 200, success: true, message: "Booking already confirmed", data: booking };

    }
    return { status: 404, success: false, message: "Booking not found", data: booking };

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

        const body = razorpay_order_id + "|" + razorpay_payment_id

        const isAuthentic = isValidSignature(body, process.env.RAZORPAY_API_SECRET, razorpay_signature)

        if (!isAuthentic) {
            return res.status(400).json({ success: false, message: 'Invalid payment signature' });
        }

        const result = await confirmBookingPayment(razorpay_order_id, razorpay_payment_id)
        return res.status(result.status).json(result)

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