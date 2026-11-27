import express from 'express'
import verifyToken from "../middlewares/verifyToken.js"
import verifyAdmin from "../middlewares/requireAdmin.js"
import { getClinicSettings, updateClinicSettings} from "../controllers/clinicSettingsController.js"


const router = express.Router()

router.get('/', getClinicSettings)
router.put('/', verifyToken, verifyAdmin, updateClinicSettings)


export default router;