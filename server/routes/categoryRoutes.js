import express from 'express'
import verifyToken from "../middlewares/verifyToken.js";
import verifyAdmin from "../middlewares/requireAdmin.js"

const router = express.Router()

router.post("/login", verifyToken, loginUser)



export default router;