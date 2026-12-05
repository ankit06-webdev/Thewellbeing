import express from 'express'
import verifyToken from "../middlewares/verifyToken.js";
import {verifyPayment, handleWebhook} from "../controllers/paymentController.js";

const router = express.Router()

router.post("/verify", verifyToken, verifyPayment)
router.post("/webhook", handleWebhook)



export default router;