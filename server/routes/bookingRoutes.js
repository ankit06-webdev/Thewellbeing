import express from 'express'
import { getAvailableSlots, initiateBooking } from '../controllers/bookingController.js'
import verifyToken from '../middlewares/verifyToken.js'

const router = express.Router()

router.get('/available-slots', getAvailableSlots)
router.post('/initiate', verifyToken, initiateBooking)

export default router;