import express from 'express'
import { getAvailableSlots, initiateBooking, getMyBookings, getBookingStatusByOrderId, releaseBookingHold, getAllBookingsAdmin, updateAdminNotes, updateBookingDetailsAdmin } from '../controllers/bookingController.js'
import verifyToken from '../middlewares/verifyToken.js'
import verifyAdmin from '../middlewares/requireAdmin.js'

const router = express.Router()

router.get('/available-slots', getAvailableSlots)
router.get('/my-bookings', verifyToken, getMyBookings)
router.get('/status/:orderId', verifyToken, getBookingStatusByOrderId)
router.post('/hold/:orderId/release', verifyToken, releaseBookingHold)
router.get('/admin/all', verifyToken, verifyAdmin, getAllBookingsAdmin)
router.patch('/admin/:id/notes', verifyToken, verifyAdmin, updateAdminNotes)
router.patch('/admin/:id/details', verifyToken, verifyAdmin, updateBookingDetailsAdmin)

router.post('/initiate', verifyToken, initiateBooking)

export default router;