import express from 'express'
import mongoose from 'mongoose'
import { configDotenv } from 'dotenv'
import connectDB from './config/db.js'
import cors from 'cors'
import authRoutes from './routes/authRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import ClinicSettingRoutes from './routes/clinicSettingRoutes.js'
import bookingRoutes from './routes/bookingRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import postRoutes from './routes/postRoutes.js'
import { startReminderJob } from './jobs/reminderJob.js'

const app = express()

configDotenv()
connectDB();
startReminderJob()

const normalizeOrigin = (url) => url.trim().replace(/\/+$/, '')

const configuredOrigins = (process.env.CLIENT_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean)

const devOrigins =
    process.env.NODE_ENV === 'production'
        ? []
        : ['http://localhost:5173', 'http://127.0.0.1:5173']

const allowedOrigins = new Set([...configuredOrigins, ...devOrigins])

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow non-browser requests (Razorpay webhooks, curl, Postman, server-to-server)
            if (!origin) return callback(null, true)

            const cleanOrigin = normalizeOrigin(origin)
            if (allowedOrigins.has(cleanOrigin)) {
                return callback(null, true)
            }

            console.warn(`[CORS] Blocked request from origin: ${origin}`)
            return callback(null, false)
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    })
)

app.use(
    express.json({
        verify: (req, _res, buf) => {
            if (req.originalUrl && req.originalUrl.startsWith('/api/v1/payment/webhook')) {
                req.rawBody = buf.toString('utf8');
            }
        }
    })
)


const DB_STATE_LABELS = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
}

app.get("/api/v1/health", (_req, res) => {
    const dbReadyState = mongoose.connection.readyState
    const isHealthy = dbReadyState === 1

    res.status(isHealthy ? 200 : 503).json({
        success: isHealthy,
        status: isHealthy ? 'ok' : 'degraded',
        database: DB_STATE_LABELS[dbReadyState] || 'unknown',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
    })
})

app.use("/api/v1/auth", authRoutes)
app.use("/api/v1/categories", categoryRoutes)
app.use("/api/v1/clinic-settings", ClinicSettingRoutes)
app.use("/api/v1/bookings", bookingRoutes)
app.use("/api/v1/payment", paymentRoutes)
app.use("/api/v1/posts", postRoutes)


app.get("/", (_req, res) => {
    res.send("<h1>The Wellbeing API is running</h1>")
})

// Clean JSON 404 for unknown API routes
app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: `API route not found: ${req.method} ${req.originalUrl}`,
    })
})

// Centralized Express error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            success: false,
            message: 'Invalid JSON payload',
        })
    }

    const statusCode = err.statusCode || err.status || 500
    console.error(`[ServerError] ${req.method} ${req.originalUrl}:`, err)

    res.status(statusCode).json({
        success: false,
        message:
            statusCode >= 500 && process.env.NODE_ENV === 'production'
                ? 'Internal Server Error'
                : err.message || 'Internal Server Error',
    })
})

app.listen(process.env.PORT, (req, res) => {
    console.log(`app listening on PORT ${process.env.PORT}`)
})