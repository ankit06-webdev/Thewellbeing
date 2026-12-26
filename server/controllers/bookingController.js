import { Booking } from "../models/Booking.js";
import { ClinicSettings } from "../models/ClinicSettings.js";
import { User } from "../models/User.js"
import { ServiceCategory } from "../models/ServiceCategory.js"
import razorpay from "../config/razorpay.js";

const YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const getTodayIST = () =>
    new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const getDayOfWeekIST = (dateStr) => {
    // 12:00 IST equals 06:30 UTC on the exact same calendar day regardless of server TZ
    return new Date(`${dateStr}T12:00:00+05:30`).getUTCDay();
};

const getAvailableSlots = async (req, res) => {
    try {
        const choosenDate = req.query.date
        if (!choosenDate || !YYYY_MM_DD_REGEX.test(choosenDate)) {
            return res.status(400).json({
                message: "Please provide a valid date in YYYY-MM-DD format"
            })
        }

        if (choosenDate < getTodayIST()) {
            return res.status(400).json({
                message: "Choosen a PAST Date"
            })
        }

        const settings = await ClinicSettings.findOne().lean()
        if (!settings) {
            return res.status(404).json({
                message: "Settings not initialized yet"
            })
        }

        const blockedDay = settings.blockedDates.find((b) => (
            new Date(b.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === choosenDate
        ))

        if (blockedDay) {
            return res.status(200).json({
                success: true,
                availableSlots: [],
                message: blockedDay.reason || "Clinic is closed on this date"
            })
        }

        const day = getDayOfWeekIST(choosenDate)
        const daySchedule = settings.weeklySchedule.find((d) => {
            return d.dayOfWeek === day;
        })

        if (!daySchedule || !daySchedule.isWorkingDay) {
            return res.status(200).json({
                success: true,
                availableSlots: [],
                message: "Clinic is closed on this day"
            })
        }

        const bookings = await Booking.find({ bookingDate: choosenDate, $or: [{ bookingStatus: 'confirmed' }, { bookingStatus: 'awaiting_payment', lockExpiresAt: { $gt: new Date() } }] }).lean()

        const bookedTimes = bookings.map((t) => {
            return t.slotTime.startTime
        })

        const availableSlots = daySchedule.slots.filter((slot) => (!bookedTimes.includes(slot.startTime)))

        res.status(200).json({
            success: true,
            date: choosenDate,
            availableSlots,
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Server Error"
        })
    }
}

const initiateBooking = async (req, res) => {
    try {
        const user = await User.findOne({ firebaseUid: req.user.uid })

        if (!user) {
            return res.status(404).json({
                message: "User not Found"
            })
        }

        const { category, sessionMode, bookingDate, slotTime, intakeResponses } = req.body

        if (!category || !sessionMode || !bookingDate || !slotTime || !intakeResponses) {
            return res.status(400).json({
                message: "All required booking fields must be provided"
            })
        }

        if (!YYYY_MM_DD_REGEX.test(bookingDate) || bookingDate < getTodayIST()) {
            return res.status(400).json({
                message: "Please provide today or a future date in YYYY-MM-DD format"
            })
        }

        const serviceCategory = await ServiceCategory.findById(category).lean()

        if (!serviceCategory || !serviceCategory.isActive) {
            return res.status(404).json({
                message: "Service category not found or inactive"
            })
        }

        if (!serviceCategory.allowedModes.includes(sessionMode)) {
            return res.status(400).json({
                message: "Selected session mode is not available for this category"
            })
        }

        if (
            !slotTime?.startTime ||
            !slotTime?.endTime ||
            !HH_MM_REGEX.test(String(slotTime.startTime).trim()) ||
            !HH_MM_REGEX.test(String(slotTime.endTime).trim())
        ) {
            return res.status(400).json({
                message: "Slot times must be in strict 2-digit HH:MM format (e.g., 09:00)"
            })
        }

        const normalizedSlotTime = {
            startTime: String(slotTime.startTime).trim(),
            endTime: String(slotTime.endTime).trim(),
        }

        const alreadyBooked = await Booking.findOne({ bookingDate: bookingDate, 'slotTime.startTime': normalizedSlotTime.startTime, $or: [{ bookingStatus: 'confirmed' }, { bookingStatus: 'awaiting_payment', lockExpiresAt: { $gt: new Date() } }] })

        if (alreadyBooked) {
            return res.status(409).json({
                message: "This Slot is already Booked!!!",
                success: false
            })
        }

        const priceINR = Number(serviceCategory.priceINR)
        if (Number.isNaN(priceINR) || priceINR <= 0) {
            return res.status(400).json({
                message: "Only paid consultation services can be booked"
            })
        }

        const order = await razorpay.orders.create(
            {
                amount: Math.round(priceINR * 100),
                currency: "INR",
                receipt: "rcpt_" + Date.now()
            }
        )

        const booking = await Booking.create({
            client: user._id,
            category,
            sessionMode,
            bookingDate,
            slotTime: normalizedSlotTime,
            intakeResponses,
            payment: { orderId: order.id, amountINR: priceINR },
            lockExpiresAt: new Date(Date.now() + 10 * 60 * 1000)
        })

        res.status(201).json({
            success: true,
            data: booking,
            razorpayOrderId: order.id,
            keyId: process.env.RAZORPAY_API_KEY,
            message: "Booking Created Successfully"
        })

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "This slot is already booked"
            })
        }

        console.error(error)
        res.status(500).json({
            message: "Server Error"
        })
    }
}

const getMyBookings = async (req, res) => {
    try {
        const user = await User.findOne({ firebaseUid: req.user.uid }).lean()

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            })
        }
        const bookings = await Booking.find({ client: user._id }).populate('category', 'title slug durationMinutes priceINR').sort({ createdAt: -1 }).lean().select('-__v')

        res.status(200).json({ success: true, count: bookings.length, data: bookings })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Failed to fetch bookings"
        })
    }

}

const getAllBookingsAdmin = async (req, res) => {
    try {
        const filter = {}

        if (req.query.status) {
            filter.bookingStatus = req.query.status
        }

        if (req.query.date) {
            filter.bookingDate = req.query.date
        }
        const bookings = await Booking.find(filter).populate('category', 'title slug durationMinutes priceINR').populate('client', 'fullName email phone').sort({ createdAt: -1 }).lean().select('+adminPrivateNotes -__v')

        res.status(200).json({ success: true, count: bookings.length, data: bookings })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Failed to fetch bookings"
        })
    }

}

const updateAdminNotes = async (req, res) => {
    try {
        const { adminPrivateNotes } = req.body

        if (adminPrivateNotes === undefined) {
            return res.status(400).json({
                message: "Notes not found"
            })
        }

        const updatedBooking = await Booking.findByIdAndUpdate(req.params.id, { adminPrivateNotes }, { returnDocument: 'after' }).select('+adminPrivateNotes -__v')

        if (!updatedBooking) {
            return res.status(404).json({
                message: "Booking not found"
            })
        }

        res.status(200).json({ success: true, data: updatedBooking, message: "Admin notes updated" })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            message: "Failed to update notes"
        })
    }
}

const updateBookingDetailsAdmin = async (req, res) => {
    try {
        const { googleMeetLink, bookingStatus } = req.body
        const update = {}

        if (googleMeetLink !== undefined) {
            const trimmed = typeof googleMeetLink === 'string' ? googleMeetLink.trim() : ''
            if (trimmed && !/^https?:\/\//i.test(trimmed)) {
                return res.status(400).json({
                    success: false,
                    message: "Meet link must start with http:// or https://"
                })
            }
            update.googleMeetLink = trimmed
        }

        if (bookingStatus !== undefined) {
            const allowedStatuses = ['awaiting_payment', 'confirmed', 'completed', 'cancelled']
            if (!allowedStatuses.includes(bookingStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid booking status"
                })
            }
            update.bookingStatus = bookingStatus
        }

        if (Object.keys(update).length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid fields provided to update"
            })
        }

        const updatedBooking = await Booking.findByIdAndUpdate(
            req.params.id,
            update,
            { returnDocument: 'after', runValidators: true }
        )
            .populate('category', 'title slug durationMinutes priceINR')
            .populate('client', 'fullName email phone')
            .select('+adminPrivateNotes -__v')

        if (!updatedBooking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            })
        }

        res.status(200).json({
            success: true,
            data: updatedBooking,
            message: "Booking details updated"
        })
    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Failed to update booking details"
        })
    }
}

export { getAvailableSlots, initiateBooking, getMyBookings, getAllBookingsAdmin, updateAdminNotes, updateBookingDetailsAdmin }