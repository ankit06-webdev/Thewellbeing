import express from 'express'
import verifyToken from "../middlewares/verifyToken.js";
import loginUser from "../controllers/authController.js";

const router = express.Router()

router.post("/login", verifyToken, loginUser)



export default router;