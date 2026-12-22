import express from 'express'
import { configDotenv } from 'dotenv'
import connectDB from './config/db.js'
import cors from 'cors'
import authRoutes from './routes/authRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import ClinicSettingRoutes from './routes/clinicSettingRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import postRoutes from './routes/postRoutes.js'
import {startReminderJob} from './jobs/reminderJob.js'

const app = express()

configDotenv()
connectDB();
startReminderJob()
app.use(cors())
app.use(
    express.json({
        verify: (req, _res, buf) => {
            if (req.originalUrl && req.originalUrl.startsWith('/api/v1/payment/webhook')) {
                req.rawBody = buf.toString('utf8');
            }
        }
    })
)


app.use("/api/v1/auth", authRoutes)
app.use("/api/v1/categories", categoryRoutes)
app.use("/api/v1/clinic-settings", ClinicSettingRoutes)
app.use("/api/v1/bookings", bookingRoutes)
app.use("/api/v1/payment", paymentRoutes)
app.use("/api/v1/posts", postRoutes)


app.get("/", (req, res) => {
    res.send("<h1> Hello </h1>")
})

app.listen(process.env.PORT, (req, res) => {
    console.log(`app listening on PORT ${process.env.PORT}`)
})