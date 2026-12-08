import express from 'express'
import { getAvailableSlots, initiateBooking, getMyBookings, getAllBookingsAdmin, updateAdminNotes} from '../controllers/bookingController.js'
import verifyToken from '../middlewares/verifyToken.js'
import verifyAdmin from '../middlewares/requireAdmin.js'

const router = express.Router()

router.get('/available-slots', getAvailableSlots)
router.get('/my-bookings', verifyToken, getMyBookings)
router.get('/admin/all', verifyToken, verifyAdmin, getAllBookingsAdmin)
router.patch('/admin/:id/notes', verifyToken, verifyAdmin, updateAdminNotes)

router.post('/initiate', verifyToken, initiateBooking)

export default router;