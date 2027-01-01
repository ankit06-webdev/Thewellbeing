import { Booking } from "../models/Booking.js";
import { ClinicSettings } from "../models/ClinicSettings.js";
import { User } from "../models/User.js"
import { ServiceCategory } from "../models/ServiceCategory.js"
import razorpay from "../config/razorpay.js";
import { syncCompletedBookings } from "../utils/syncCompletedBookings.js";
import { releaseExpiredHolds } from "../utils/syncExpiredBookings.js";
import { maskMeetLinkOutsideJoinWindow } from "../utils/meetLinkMask.js";

const YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const normalizeHHMM = (value) => {
    if (typeof value !== 'string') return '';
    const trimmed = value.trim();
    if (HH_MM_REGEX.test(trimmed)) return trimmed;
    const parts = trimmed.split(':');
    if (parts.length === 2 && /^\d{1,2}$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1])) {
        const candidate = `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
        if (HH_MM_REGEX.test(candidate)) return candidate;
    }
    return trimmed;
};

const isValidCalendarDate = (dateStr) => {
    if (typeof dateStr !== 'string' || !YYYY_MM_DD_REGEX.test(dateStr)) return false;
    const [year, month, day] = dateStr.split('-').map(Number);
    const utcCheck = new Date(Date.UTC(year, month - 1, day));
    return (
        utcCheck.getUTCFullYear() === year &&
        utcCheck.getUTCMonth() === month - 1 &&
        utcCheck.getUTCDate() === day
    );
};

const getCurrentMinutesIST = (nowMs = Date.now()) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(new Date(nowMs));
    const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
    return hour * 60 + minute;
};

const isSlotStartInPastIST = (bookingDate, startTime, nowMs = Date.now()) => {
    const todayIST = getTodayIST(nowMs);
    if (bookingDate < todayIST) return true;
    if (bookingDate > todayIST) return false;
    const [h, m] = startTime.split(':').map(Number);
    return h * 60 + m <= getCurrentMinutesIST(nowMs);
};

const getScheduleForDate = (dateStr, settings) => {
    const blockedDay = (settings.blockedDates || []).find(
        (b) =>
            new Date(b.date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === dateStr
    );

    if (blockedDay) {
        return {
            allowed: false,
            reason: blockedDay.reason || "Clinic is closed on this date",
            slots: [],
        };
    }

    const day = getDayOfWeekIST(dateStr);
    const daySchedule = (settings.weeklySchedule || []).find((d) => d.dayOfWeek === day);

    if (!daySchedule || !daySchedule.isWorkingDay) {
        return {
            allowed: false,
            reason: "Clinic is closed on this day",
            slots: [],
        };
    }

    return {
        allowed: true,
        reason: null,
        slots: Array.isArray(daySchedule.slots) ? daySchedule.slots : [],
    };
};

const getTodayIST = (nowMs = Date.now()) =>
    new Date(nowMs).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const getDayOfWeekIST = (dateStr) => {
    // 12:00 IST equals 06:30 UTC on the exact same calendar day regardless of server TZ
    return new Date(`${dateStr}T12:00:00+05:30`).getUTCDay();
};

const getAvailableSlots = async (req, res) => {
    try {
        const choosenDate = req.query.date
        if (!choosenDate || !isValidCalendarDate(choosenDate)) {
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

        const schedule = getScheduleForDate(choosenDate, settings)
        if (!schedule.allowed) {
            return res.status(200).json({
                success: true,
                availableSlots: [],
                message: schedule.reason
            })
        }

        await releaseExpiredHolds({ bookingDate: choosenDate })

        const bookings = await Booking.find({
            bookingDate: choosenDate,
            $or: [
                { bookingStatus: 'confirmed' },
                { bookingStatus: 'awaiting_payment', lockExpiresAt: { $gt: new Date() } },
            ],
        }).lean()

        const bookedTimes = bookings.map((t) => normalizeHHMM(t.slotTime.startTime))

        const availableSlots = schedule.slots.filter(
            (slot) => !bookedTimes.includes(normalizeHHMM(slot.startTime))
        )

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
    let createdBookingId = null;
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

        if (!isValidCalendarDate(bookingDate) || bookingDate < getTodayIST()) {
            return res.status(400).json({
                message: "Please provide today or a future valid date in YYYY-MM-DD format"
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

        // Strict server-side schedule & IST past-slot validation
        const settings = await ClinicSettings.findOne().lean()
        if (!settings) {
            return res.status(404).json({
                message: "Clinic settings not initialized yet"
            })
        }

        const schedule = getScheduleForDate(bookingDate, settings)
        if (!schedule.allowed) {
            return res.status(400).json({
                message: schedule.reason || "Clinic is closed on the selected date"
            })
        }

        const matchingSlot = schedule.slots.find(
            (slot) =>
                normalizeHHMM(slot.startTime) === normalizedSlotTime.startTime &&
                normalizeHHMM(slot.endTime) === normalizedSlotTime.endTime
        )
        if (!matchingSlot) {
            return res.status(400).json({
                message: "Selected time slot is not available in the clinic schedule"
            })
        }

        if (isSlotStartInPastIST(bookingDate, normalizedSlotTime.startTime)) {
            return res.status(400).json({
                message: "Cannot book a time slot that has already passed"
            })
        }

        const priceINR = Number(serviceCategory.priceINR)
        if (Number.isNaN(priceINR) || priceINR <= 0) {
            return res.status(400).json({
                message: "Only paid consultation services can be booked"
            })
        }

        // Strict intakeResponses validation (array shape + non-empty answers + required questions)
        if (!Array.isArray(intakeResponses) || intakeResponses.length === 0) {
            return res.status(400).json({
                message: "Intake responses must be a non-empty list of question/answer entries"
            })
        }

        const sanitizedIntakeResponses = []
        for (const item of intakeResponses) {
            const questionText = typeof item?.questionText === 'string' ? item.questionText.trim() : ''
            const answer = typeof item?.answer === 'string' ? item.answer.trim() : ''
            if (!questionText || !answer) {
                return res.status(400).json({
                    message: "Each intake response must include a non-empty question and answer"
                })
            }
            sanitizedIntakeResponses.push({ questionText, answer })
        }

        const questionnaire = Array.isArray(serviceCategory.customQuestionnaire)
            ? serviceCategory.customQuestionnaire
            : []
        for (const q of questionnaire) {
            if (!q?.isRequired) continue
            const qText = typeof q.questionText === 'string' ? q.questionText.trim() : ''
            const matched = sanitizedIntakeResponses.find((resp) => resp.questionText === qText)
            if (!matched || !matched.answer) {
                return res.status(400).json({
                    message: `Please answer required intake question: "${qText}"`
                })
            }
        }

        // Release any expired hold on this exact slot before atomically claiming it
        await releaseExpiredHolds({
            bookingDate,
            startTime: normalizedSlotTime.startTime,
        })

        // Step 1: Atomically claim the slot hold in MongoDB BEFORE creating a Razorpay order.
        // The unique partial index rejects concurrent racers with code 11000 so no orphaned
        // Razorpay orders are ever created.
        const holdDoc = await Booking.create({
            client: user._id,
            category,
            sessionMode,
            bookingDate,
            slotTime: normalizedSlotTime,
            intakeResponses: sanitizedIntakeResponses,
            payment: { amountINR: priceINR, status: 'pending' },
            lockExpiresAt: new Date(Date.now() + 10 * 60 * 1000)
        })
        createdBookingId = holdDoc._id

        // Step 2: Create the Razorpay order only for the single winner holding the slot
        let order
        try {
            order = await razorpay.orders.create({
                amount: Math.round(priceINR * 100),
                currency: "INR",
                receipt: "rcpt_" + holdDoc._id
            })
        } catch (razorpayErr) {
            await Booking.deleteOne({
                _id: holdDoc._id,
                bookingStatus: 'awaiting_payment',
                'payment.orderId': { $exists: false },
            }).catch((cleanupErr) =>
                console.error('[InitiateBooking] Failed to release hold after Razorpay error:', cleanupErr)
            )
            createdBookingId = null
            console.error('[InitiateBooking] Razorpay order creation failed:', razorpayErr)
            return res.status(502).json({
                success: false,
                message: "Payment gateway could not initialize the order. Please try again."
            })
        }

        // Step 3: Attach the Razorpay orderId to the held booking
        let booking
        try {
            booking = await Booking.findByIdAndUpdate(
                holdDoc._id,
                { $set: { 'payment.orderId': order.id } },
                { returnDocument: 'after' }
            )
        } catch (attachErr) {
            console.error(
                `[InitiateBooking] Failed to attach Razorpay orderId ${order.id} to booking ${holdDoc._id}:`,
                attachErr
            )
            await Booking.deleteOne({
                _id: holdDoc._id,
                bookingStatus: 'awaiting_payment',
                'payment.orderId': { $exists: false },
            }).catch(() => {})
            createdBookingId = null
            return res.status(500).json({
                success: false,
                message: "Failed to finalize booking hold. Please try again."
            })
        }
        createdBookingId = null

        res.status(201).json({
            success: true,
            data: booking,
            razorpayOrderId: order.id,
            keyId: process.env.RAZORPAY_API_KEY,
            message: "Booking Created Successfully"
        })

    } catch (error) {
        if (createdBookingId) {
            await Booking.deleteOne({
                _id: createdBookingId,
                bookingStatus: 'awaiting_payment',
                'payment.orderId': { $exists: false },
            }).catch(() => {})
        }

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
        await Promise.all([syncCompletedBookings(), releaseExpiredHolds()])
        const user = await User.findOne({ firebaseUid: req.user.uid }).lean()

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            })
        }
        const rawBookings = await Booking.find({ client: user._id }).populate('category', 'title slug durationMinutes priceINR').sort({ createdAt: -1 }).lean().select('-__v')
        const nowMs = Date.now()
        const bookings = rawBookings.map((booking) => maskMeetLinkOutsideJoinWindow(booking, nowMs))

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
        await Promise.all([syncCompletedBookings(), releaseExpiredHolds()])
        const filter = {}

        if (req.query.status !== undefined) {
            const allowedFilterStatuses = ['awaiting_payment', 'confirmed', 'completed', 'cancelled', 'expired']
            if (typeof req.query.status !== 'string' || !allowedFilterStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid status filter"
                })
            }
            filter.bookingStatus = req.query.status
        }

        if (req.query.date !== undefined) {
            if (typeof req.query.date !== 'string' || !isValidCalendarDate(req.query.date)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date filter (expected YYYY-MM-DD)"
                })
            }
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
        if (error?.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Cannot confirm this booking because another active booking already occupies that slot."
            })
        }
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Failed to update booking details"
        })
    }
}

const getBookingStatusByOrderId = async (req, res) => {
    try {
        await syncCompletedBookings()
        const orderId = typeof req.params.orderId === 'string' ? req.params.orderId.trim() : ''
        if (!orderId) {
            return res.status(400).json({
                success: false,
                message: "Order ID is required"
            })
        }

        const user = await User.findOne({ firebaseUid: req.user.uid }).lean()
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            })
        }

        const booking = await Booking.findOne({
            'payment.orderId': orderId,
            client: user._id,
        })
            .populate('category', 'title slug durationMinutes priceINR')
            .lean()
            .select('-__v')

        if (!booking) {
            return res.status(404).json({
                success: false,
                message: "Booking not found"
            })
        }

        const safeBooking = maskMeetLinkOutsideJoinWindow(booking, Date.now())
        return res.status(200).json({
            success: true,
            data: safeBooking,
        })
    } catch (error) {
        console.error('[BookingStatus] Failed to check booking status:', error)
        return res.status(500).json({
            success: false,
            message: "Failed to check booking status"
        })
    }
}

const releaseBookingHold = async (req, res) => {
    try {
        const orderId = typeof req.params.orderId === 'string' ? req.params.orderId.trim() : ''
        if (!orderId) {
            return res.status(400).json({
                success: false,
                message: "Order ID is required"
            })
        }

        const user = await User.findOne({ firebaseUid: req.user.uid }).lean()
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            })
        }

        const existing = await Booking.findOne({
            'payment.orderId': orderId,
            client: user._id,
        }).select('_id bookingStatus').lean()

        if (!existing) {
            return res.status(200).json({
                success: true,
                released: false,
                alreadyConfirmed: false,
            })
        }

        if (existing.bookingStatus === 'confirmed' || existing.bookingStatus === 'completed') {
            return res.status(200).json({
                success: true,
                released: false,
                alreadyConfirmed: true,
            })
        }

        // Soft-expire instead of deleting so a late payment webhook can still recover/record proof
        const updated = await Booking.findOneAndUpdate(
            {
                _id: existing._id,
                client: user._id,
                bookingStatus: 'awaiting_payment',
            },
            { $set: { bookingStatus: 'expired' } },
            { returnDocument: 'after' }
        ).lean()

        return res.status(200).json({
            success: true,
            released: Boolean(updated),
            alreadyConfirmed: false,
        })
    } catch (error) {
        console.error('[ReleaseHold] Failed to release booking hold:', error)
        return res.status(500).json({
            success: false,
            message: "Failed to release booking hold"
        })
    }
}

export { getAvailableSlots, initiateBooking, getMyBookings, getBookingStatusByOrderId, releaseBookingHold, getAllBookingsAdmin, updateAdminNotes, updateBookingDetailsAdmin }