import { ClinicSettings } from "../models/ClinicSettings.js"

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/
const YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number)
    return h * 60 + m
}

const isValidCalendarDate = (dateStr) => {
    if (typeof dateStr !== 'string' || !YYYY_MM_DD_REGEX.test(dateStr)) return false
    const [year, month, day] = dateStr.split('-').map(Number)
    const utcCheck = new Date(Date.UTC(year, month - 1, day))
    return (
        utcCheck.getUTCFullYear() === year &&
        utcCheck.getUTCMonth() === month - 1 &&
        utcCheck.getUTCDate() === day
    )
}

const getClinicSettings = async (req, res) => {
    try {
        const settings = await ClinicSettings.findOne().lean().select('-__v')
        if (!settings) {
            return res.status(404).json({
                success: false,
                message: "Clinic settings not configured yet"
            })
        }
        res.status(200).json({
            success: true,
            data: settings
        })

    } catch (error) {
        console.error(error)
        res.status(500).json({
            success: false,
            message: "Server Error"
        })
    }
}

const updateClinicSettings = async (req, res) => {
    try {
        const { clinicName, clinicAddress, weeklySchedule, blockedDates } = req.body || {}

        const cleanName = typeof clinicName === 'string' ? clinicName.trim() : ''
        const cleanFullAddress = typeof clinicAddress?.fullAddress === 'string' ? clinicAddress.fullAddress.trim() : ''
        const cleanCity = typeof clinicAddress?.city === 'string' ? clinicAddress.city.trim() : ''
        const cleanLandmark = typeof clinicAddress?.landmark === 'string' ? clinicAddress.landmark.trim() : ''
        const cleanMapsUrl = typeof clinicAddress?.googleMapsUrl === 'string' ? clinicAddress.googleMapsUrl.trim() : ''

        if (!cleanName || !cleanFullAddress || !cleanCity) {
            return res.status(400).json({
                success: false,
                message: "Clinic name, full address, and city are required"
            })
        }

        if (cleanMapsUrl && !/^https?:\/\//i.test(cleanMapsUrl)) {
            return res.status(400).json({
                success: false,
                message: "Google Maps URL must start with http:// or https://"
            })
        }

        if (!Array.isArray(weeklySchedule) || weeklySchedule.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Weekly schedule must be a non-empty array"
            })
        }

        const seenDays = new Set()
        const sanitizedSchedule = []

        for (const dayEntry of weeklySchedule) {
            const dayOfWeek = Number(dayEntry?.dayOfWeek)
            if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
                return res.status(400).json({
                    success: false,
                    message: "Each schedule entry must have a dayOfWeek integer between 0 and 6"
                })
            }
            if (seenDays.has(dayOfWeek)) {
                return res.status(400).json({
                    success: false,
                    message: `Duplicate schedule entry for ${DAY_NAMES[dayOfWeek]}`
                })
            }
            seenDays.add(dayOfWeek)

            const rawSlots = Array.isArray(dayEntry.slots) ? dayEntry.slots : []
            const seenStartTimes = new Set()
            const cleanSlots = []

            for (const slot of rawSlots) {
                const startTime = typeof slot?.startTime === 'string' ? slot.startTime.trim() : ''
                const endTime = typeof slot?.endTime === 'string' ? slot.endTime.trim() : ''

                if (!HH_MM_REGEX.test(startTime) || !HH_MM_REGEX.test(endTime)) {
                    return res.status(400).json({
                        success: false,
                        message: `${DAY_NAMES[dayOfWeek]} has an invalid time format. Use strict 2-digit HH:MM (e.g., 09:00)`
                    })
                }
                if (toMinutes(endTime) <= toMinutes(startTime)) {
                    return res.status(400).json({
                        success: false,
                        message: `${DAY_NAMES[dayOfWeek]}: End time (${endTime}) must be after start time (${startTime})`
                    })
                }
                if (seenStartTimes.has(startTime)) {
                    return res.status(400).json({
                        success: false,
                        message: `${DAY_NAMES[dayOfWeek]} has duplicate slot start time ${startTime}`
                    })
                }
                seenStartTimes.add(startTime)
                cleanSlots.push({ startTime, endTime })
            }

            cleanSlots.sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime))
            sanitizedSchedule.push({
                dayOfWeek,
                isWorkingDay: Boolean(dayEntry.isWorkingDay),
                slots: cleanSlots,
            })
        }

        sanitizedSchedule.sort((a, b) => a.dayOfWeek - b.dayOfWeek)

        const rawBlockedDates = Array.isArray(blockedDates) ? blockedDates : []
        const seenBlockedDates = new Set()
        const sanitizedBlockedDates = []

        for (const item of rawBlockedDates) {
            if (!item?.date) {
                return res.status(400).json({
                    success: false,
                    message: "Each blocked date entry must include a valid date"
                })
            }

            let parsedDate
            let istDateKey
            if (typeof item.date === 'string' && YYYY_MM_DD_REGEX.test(item.date.trim())) {
                istDateKey = item.date.trim()
                if (!isValidCalendarDate(istDateKey)) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid calendar date found in blockedDates: ${istDateKey}`
                    })
                }
                parsedDate = new Date(`${istDateKey}T12:00:00+05:30`)
            } else {
                parsedDate = new Date(item.date)
                if (Number.isNaN(parsedDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid date found in blockedDates"
                    })
                }
                istDateKey = parsedDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
                parsedDate = new Date(`${istDateKey}T12:00:00+05:30`)
            }

            if (Number.isNaN(parsedDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid date found in blockedDates"
                })
            }
            if (seenBlockedDates.has(istDateKey)) {
                continue
            }
            seenBlockedDates.add(istDateKey)
            sanitizedBlockedDates.push({
                date: parsedDate,
                reason: typeof item.reason === 'string' ? item.reason.trim() : '',
            })
        }

        sanitizedBlockedDates.sort((a, b) => a.date - b.date)

        const sanitizedUpdate = {
            clinicName: cleanName,
            clinicAddress: {
                fullAddress: cleanFullAddress,
                city: cleanCity,
                landmark: cleanLandmark,
                googleMapsUrl: cleanMapsUrl,
            },
            weeklySchedule: sanitizedSchedule,
            blockedDates: sanitizedBlockedDates,
        }

        const updatedSettings = await ClinicSettings.findOneAndUpdate(
            {},
            { $set: sanitizedUpdate },
            { returnDocument: 'after', upsert: true, runValidators: true }
        )

        res.status(200).json({
            success: true,
            data: updatedSettings,
            message: "Clinic settings updated successfully"
        })

    } catch (error) {
        console.error(error)
        if (error.name === 'ValidationError') {
            return res.status(400).json({
                success: false,
                message: error.message
            })
        }
        res.status(500).json({
            success: false,
            message: "Server Error"
        })
    }
}

export { getClinicSettings, updateClinicSettings }