import nodemailer from 'nodemailer'
import { configDotenv } from 'dotenv'
import { ClinicSettings } from '../models/ClinicSettings.js'

configDotenv()

const transporter = nodemailer.createTransport({
    service: "gmail", // Shortcut for Gmail's SMTP settings - see Well-Known Services
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
});

const escapeHtml = (value) =>
    String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')

const sanitizeHttpUrl = (value) => {
    if (typeof value !== 'string') return ''
    const trimmed = value.trim()
    if (!/^https?:\/\//i.test(trimmed)) return ''
    return escapeHtml(trimmed)
}

const formatTime12Hour = (timeStr) => {
    if (typeof timeStr !== 'string') return ''
    const trimmed = timeStr.trim()
    const match = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)$/)
    if (!match) return trimmed

    const hours24 = Number(match[1])
    const minutes = match[2]
    const period = hours24 >= 12 ? 'PM' : 'AM'
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12
    return `${hours12}:${minutes} ${period}`
}

const getClinicLocationTextAndHtml = async (booking) => {
    if (booking.sessionMode !== 'offline') {
        return { text: '', html: '' }
    }

    try {
        const settings = await ClinicSettings.findOne()
            .select('clinicName clinicAddress')
            .lean()

        const address = settings?.clinicAddress
        if (!address?.fullAddress) {
            return {
                text: '\nLocation: In-Clinic (address details will be shared by the clinic)',
                html: `<p style="margin: 12px 0 0; font-size: 13px; color: #4A4235;"><b>Location:</b> In-Clinic (address details will be shared by the clinic)</p>`,
            }
        }

        const fullLine = [address.fullAddress, address.city].filter(Boolean).join(', ')
        const safeName = escapeHtml(settings?.clinicName || 'The Wellbeing')
        const safeFullLine = escapeHtml(fullLine)
        const safeLandmark = address.landmark ? escapeHtml(address.landmark) : ''
        const safeMapsUrl = sanitizeHttpUrl(address.googleMapsUrl)
        const rawMapsUrl =
            typeof address.googleMapsUrl === 'string' && /^https?:\/\//i.test(address.googleMapsUrl.trim())
                ? address.googleMapsUrl.trim()
                : ''

        const text = [
            `\nClinic Address: ${settings?.clinicName || 'The Wellbeing'} — ${fullLine}`,
            address.landmark ? `Landmark: ${address.landmark}` : '',
            rawMapsUrl ? `Google Maps: ${rawMapsUrl}` : '',
        ]
            .filter(Boolean)
            .join('\n')

        const html = `
            <div style="margin: 14px 0 0; padding-top: 12px; border-top: 1px solid #E8D095;">
                <p style="margin: 0 0 4px; font-size: 13px; color: #1F1B14;"><b>Clinic Address:</b> ${safeName} — ${safeFullLine}</p>
                ${safeLandmark ? `<p style="margin: 0 0 8px; font-size: 12px; color: #786E5D;">Landmark: ${safeLandmark}</p>` : ''}
                ${
                    safeMapsUrl
                        ? `<p style="margin: 8px 0 0;"><a href="${safeMapsUrl}" style="display: inline-block; background: #1F1B14; color: #ffffff; text-decoration: none; padding: 9px 16px; border-radius: 999px; font-weight: 600; font-size: 13px;">Open in Google Maps →</a></p>`
                        : ''
                }
            </div>
        `

        return { text, html }
    } catch (err) {
        console.error('[EmailService] Failed to load clinic address:', err)
        return { text: '', html: '' }
    }
}

const getClientPortalUrl = () => {
    const firstClientUrl = (process.env.CLIENT_URL || '')
        .split(',')
        .map((u) => u.trim().replace(/\/+$/, ''))
        .filter(Boolean)[0]
    if (!firstClientUrl || !/^https?:\/\//i.test(firstClientUrl)) return ''
    return `${firstClientUrl}/portal`
}

const buildSessionDetails = async (booking, { includeMeetLink = true } = {}) => {
    const clientName = booking.client?.fullName || 'Client'
    const clientEmail = booking.client?.email || ''
    const clientPhone = booking.client?.phone || ''
    const serviceTitle = booking.category?.title || 'Therapy Session'
    const bookingDate = booking.bookingDate || ''
    const startTime = formatTime12Hour(booking.slotTime?.startTime || '')
    const endTime = formatTime12Hour(booking.slotTime?.endTime || '')
    const isOnline = booking.sessionMode === 'online'
    const modeLabel = isOnline ? 'Online (Google Meet)' : 'In-Clinic'

    const rawMeetUrl =
        isOnline && typeof booking.googleMeetLink === 'string' && /^https?:\/\//i.test(booking.googleMeetLink.trim())
            ? booking.googleMeetLink.trim()
            : ''
    const safeMeetUrl = isOnline ? sanitizeHttpUrl(booking.googleMeetLink) : ''

    let meetText = ''
    let meetHtml = ''
    if (isOnline && includeMeetLink) {
        meetText = rawMeetUrl ? `\nGoogle Meet Link: ${rawMeetUrl}` : ''
        meetHtml = safeMeetUrl
            ? `<p style="margin: 14px 0 0;"><a href="${safeMeetUrl}" style="display: inline-block; background: #BF9532; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 999px; font-weight: 600; font-size: 14px;">Join Google Meet →</a></p>`
            : ''
    } else if (isOnline && !includeMeetLink) {
        const portalUrl = getClientPortalUrl()
        const safePortalUrl = sanitizeHttpUrl(portalUrl)
        meetText = `\nGoogle Meet Link: Your join link will be sent in your 1-hour reminder email and unlocks in your Client Portal 10 minutes before the session.${portalUrl ? `\nClient Portal: ${portalUrl}` : ''}`
        meetHtml = `
            <div style="margin: 14px 0 0; padding-top: 12px; border-top: 1px solid #E8D095;">
                <p style="margin: 0; font-size: 13px; color: #4A4235;">Your Google Meet link will be sent in your <b>1-hour reminder email</b> and unlocks in your Client Portal <b>10 minutes before</b> the session.</p>
                ${
                    safePortalUrl
                        ? `<p style="margin: 10px 0 0;"><a href="${safePortalUrl}" style="display: inline-block; background: #1F1B14; color: #ffffff; text-decoration: none; padding: 9px 16px; border-radius: 999px; font-weight: 600; font-size: 13px;">Open Client Portal →</a></p>`
                        : ''
                }
            </div>
        `
    }

    const location = await getClinicLocationTextAndHtml(booking)

    return {
        raw: {
            clientName,
            clientEmail,
            clientPhone,
            serviceTitle,
            bookingDate,
            startTime,
            endTime,
            modeLabel,
            meetText,
            locationText: location.text,
            bookingRef: booking._id ? String(booking._id) : '',
        },
        safe: {
            clientName: escapeHtml(clientName),
            clientEmail: escapeHtml(clientEmail),
            clientPhone: escapeHtml(clientPhone),
            serviceTitle: escapeHtml(serviceTitle),
            bookingDate: escapeHtml(bookingDate),
            startTime: escapeHtml(startTime),
            endTime: escapeHtml(endTime),
            modeLabel: escapeHtml(modeLabel),
            meetHtml,
            locationHtml: location.html,
            bookingRef: escapeHtml(booking._id ? String(booking._id) : ''),
        },
    }
}

const getAdminConsoleUrl = () => {
    const firstClientUrl = (process.env.CLIENT_URL || '')
        .split(',')
        .map((u) => u.trim().replace(/\/+$/, ''))
        .filter(Boolean)[0]
    if (!firstClientUrl || !/^https?:\/\//i.test(firstClientUrl)) return ''
    return `${firstClientUrl}/admin`
}

const sendBookingConfirmationEmail = async (booking) => {
    try {
        if (!booking?.client?.email) {
            return false
        }

        const { raw, safe } = await buildSessionDetails(booking, { includeMeetLink: false })
        const formattedAmount = Number(booking.payment?.amountINR || 0).toLocaleString('en-IN')
        const safeAmount = escapeHtml(formattedAmount)

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: booking.client.email,
            subject: "Booking Confirmed - The Wellbeing Clinic",
            text: `Hi ${raw.clientName},\n\nYour consultation has been confirmed.\nService: ${raw.serviceTitle}\nDate: ${raw.bookingDate}\nTime: ${raw.startTime} – ${raw.endTime} IST\nMode: ${raw.modeLabel}\nAmount Paid: ₹${formattedAmount}${raw.meetText}${raw.locationText}\n\nWarm regards,\nThe Wellbeing Clinic`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #FFFEFA; border: 1px solid #E8D095; border-radius: 14px; color: #1F1B14;">
                    <h2 style="color: #9C7520; margin-top: 0;">Booking Confirmed — The Wellbeing Clinic</h2>
                    <p>Hi <b>${safe.clientName}</b>,</p>
                    <p style="color: #4A4235;">Your consultation has been confirmed. Here are your session details:</p>
                    <div style="background: #FDF9EE; border: 1px solid #E8D095; padding: 16px; border-radius: 10px; margin: 16px 0;">
                        <p style="margin: 6px 0;"><b>Service:</b> ${safe.serviceTitle}</p>
                        <p style="margin: 6px 0;"><b>Date:</b> ${safe.bookingDate}</p>
                        <p style="margin: 6px 0;"><b>Time:</b> ${safe.startTime} – ${safe.endTime} IST</p>
                        <p style="margin: 6px 0;"><b>Mode:</b> ${safe.modeLabel}</p>
                        <p style="margin: 6px 0;"><b>Amount Paid:</b> ₹${safeAmount}</p>
                        ${safe.meetHtml}
                        ${safe.locationHtml}
                    </div>
                    <p style="font-size: 13px; color: #786E5D;">Warm regards,<br/>The Wellbeing Clinic</p>
                </div>
            `
        });
        console.log(`[EmailService] Confirmation email sent to ${booking.client.email} (booking ${booking._id})`)
        return true
    } catch (error) {
        console.error(`[EmailService] Failed to send confirmation email to ${booking?.client?.email} (booking ${booking?._id}):`, error?.message || error)
        return false
    }
}

const sendSessionReminderEmail = async (booking, reminderType) => {
    try {
        if (!booking?.client?.email) {
            return false
        }

        const subject = reminderType === '24h'
            ? "Reminder: Your session is tomorrow - The Wellbeing Clinic"
            : "Reminder: Your session starts in 1 hour - The Wellbeing Clinic"

        const reminderMessage = reminderType === '24h'
            ? "This is a gentle reminder that your session is scheduled for tomorrow."
            : "Your session starts in about 1 hour. Please be ready 5 minutes early in a quiet space."

        const { raw, safe } = await buildSessionDetails(booking, {
            includeMeetLink: reminderType === '1h',
        })

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: booking.client.email,
            subject: subject,
            text: `Hi ${raw.clientName},\n\n${reminderMessage}\nService: ${raw.serviceTitle}\nDate: ${raw.bookingDate}\nTime: ${raw.startTime} – ${raw.endTime} IST\nMode: ${raw.modeLabel}${raw.meetText}${raw.locationText}\n\nWarm regards,\nThe Wellbeing Clinic`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #FFFEFA; border: 1px solid #E8D095; border-radius: 14px; color: #1F1B14;">
                    <h2 style="color: #9C7520; margin-top: 0;">Session Reminder — The Wellbeing Clinic</h2>
                    <p>Hi <b>${safe.clientName}</b>,</p>
                    <p style="color: #4A4235;">${escapeHtml(reminderMessage)}</p>
                    <div style="background: #FDF9EE; border: 1px solid #E8D095; padding: 16px; border-radius: 10px; margin: 16px 0;">
                        <p style="margin: 6px 0;"><b>Service:</b> ${safe.serviceTitle}</p>
                        <p style="margin: 6px 0;"><b>Date:</b> ${safe.bookingDate}</p>
                        <p style="margin: 6px 0;"><b>Time:</b> ${safe.startTime} – ${safe.endTime} IST</p>
                        <p style="margin: 6px 0;"><b>Mode:</b> ${safe.modeLabel}</p>
                        ${safe.meetHtml}
                        ${safe.locationHtml}
                    </div>
                    <p style="font-size: 13px; color: #786E5D;">Warm regards,<br/>The Wellbeing Clinic</p>
                </div>
            `
        });

        return true
    } catch (error) {
        console.error(error)
        return false
    }
}

const sendAdminNewBookingEmail = async (booking) => {
    try {
        const adminEmail = (process.env.ADMIN_EMAIL || '').trim()
        if (!adminEmail) {
            console.warn('[EmailService] Skipping admin booking alert: ADMIN_EMAIL missing in .env')
            return false
        }

        const { raw, safe } = await buildSessionDetails(booking, { includeMeetLink: true })
        const formattedAmount = Number(booking.payment?.amountINR || 0).toLocaleString('en-IN')
        const safeAmount = escapeHtml(formattedAmount)
        const adminUrl = getAdminConsoleUrl()
        const safeAdminUrl = sanitizeHttpUrl(adminUrl)

        const subject = `New Booking: ${raw.clientName} — ${raw.bookingDate} at ${raw.startTime} IST`
        const phoneText = raw.clientPhone ? `\nPhone: ${raw.clientPhone}` : ''
        const phoneHtml = safe.clientPhone
            ? `<p style="margin: 6px 0;"><b>Client Phone:</b> ${safe.clientPhone}</p>`
            : ''
        const adminLinkText = adminUrl ? `\nOpen Admin Console: ${adminUrl}` : ''
        const adminLinkHtml = safeAdminUrl
            ? `<p style="margin: 10px 0 0;"><a href="${safeAdminUrl}" style="display: inline-block; background: #1F1B14; color: #ffffff; text-decoration: none; padding: 9px 16px; border-radius: 999px; font-weight: 600; font-size: 13px;">Open Admin Console →</a></p>`
            : ''

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: adminEmail,
            subject,
            text: `New confirmed session booked.\n\nClient: ${raw.clientName}\nEmail: ${raw.clientEmail}${phoneText}\nService: ${raw.serviceTitle}\nDate: ${raw.bookingDate}\nTime: ${raw.startTime} – ${raw.endTime} IST\nMode: ${raw.modeLabel}\nAmount Paid: ₹${formattedAmount}\nRef: ${raw.bookingRef}${raw.meetText}${raw.locationText}${adminLinkText}\n\nNote: View intake responses securely inside the Admin Console.`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #FFFEFA; border: 1px solid #E8D095; border-radius: 14px; color: #1F1B14;">
                    <h2 style="color: #9C7520; margin-top: 0;">New Booking Confirmed</h2>
                    <p style="color: #4A4235;">A client has just confirmed a consultation:</p>
                    <div style="background: #FDF9EE; border: 1px solid #E8D095; padding: 16px; border-radius: 10px; margin: 16px 0;">
                        <p style="margin: 6px 0;"><b>Client:</b> ${safe.clientName}</p>
                        <p style="margin: 6px 0;"><b>Client Email:</b> ${safe.clientEmail || '—'}</p>
                        ${phoneHtml}
                        <p style="margin: 6px 0;"><b>Service:</b> ${safe.serviceTitle}</p>
                        <p style="margin: 6px 0;"><b>Date:</b> ${safe.bookingDate}</p>
                        <p style="margin: 6px 0;"><b>Time:</b> ${safe.startTime} – ${safe.endTime} IST</p>
                        <p style="margin: 6px 0;"><b>Mode:</b> ${safe.modeLabel}</p>
                        <p style="margin: 6px 0;"><b>Amount Paid:</b> ₹${safeAmount}</p>
                        <p style="margin: 6px 0; font-size: 12px; color: #786E5D;"><b>Ref ID:</b> ${safe.bookingRef}</p>
                        ${safe.meetHtml}
                        ${safe.locationHtml}
                        ${adminLinkHtml}
                    </div>
                    <p style="font-size: 12px; color: #786E5D;">For client privacy, intake responses are only accessible inside the authenticated Admin Console.</p>
                </div>
            `
        })
        console.log(`[EmailService] Admin new booking email sent to ${adminEmail} (booking ${booking._id})`)
        return true
    } catch (error) {
        console.error(`[EmailService] Failed to send admin new booking email (booking ${booking?._id}):`, error?.message || error)
        return false
    }
}

const sendAdminSessionReminderEmail = async (booking, reminderType) => {
    try {
        const adminEmail = (process.env.ADMIN_EMAIL || '').trim()
        if (!adminEmail) {
            return false
        }

        const { raw, safe } = await buildSessionDetails(booking)
        const whenLabel = reminderType === '24h' ? 'Tomorrow' : 'in 1 Hour'
        const adminUrl = getAdminConsoleUrl()
        const safeAdminUrl = sanitizeHttpUrl(adminUrl)

        const subject = `Session Reminder (${whenLabel}): ${raw.clientName} — ${raw.startTime} IST`
        const phoneText = raw.clientPhone ? `\nPhone: ${raw.clientPhone}` : ''
        const phoneHtml = safe.clientPhone
            ? `<p style="margin: 6px 0;"><b>Client Phone:</b> ${safe.clientPhone}</p>`
            : ''
        const adminLinkText = adminUrl ? `\nOpen Admin Console: ${adminUrl}` : ''
        const adminLinkHtml = safeAdminUrl
            ? `<p style="margin: 10px 0 0;"><a href="${safeAdminUrl}" style="display: inline-block; background: #1F1B14; color: #ffffff; text-decoration: none; padding: 9px 16px; border-radius: 999px; font-weight: 600; font-size: 13px;">Open Admin Console →</a></p>`
            : ''

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: adminEmail,
            subject,
            text: `Upcoming session reminder (${whenLabel}).\n\nClient: ${raw.clientName}\nEmail: ${raw.clientEmail}${phoneText}\nService: ${raw.serviceTitle}\nDate: ${raw.bookingDate}\nTime: ${raw.startTime} – ${raw.endTime} IST\nMode: ${raw.modeLabel}${raw.meetText}${raw.locationText}${adminLinkText}`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #FFFEFA; border: 1px solid #E8D095; border-radius: 14px; color: #1F1B14;">
                    <h2 style="color: #9C7520; margin-top: 0;">Upcoming Session (${escapeHtml(whenLabel)})</h2>
                    <p style="color: #4A4235;">Reminder for your scheduled consultation with <b>${safe.clientName}</b>:</p>
                    <div style="background: #FDF9EE; border: 1px solid #E8D095; padding: 16px; border-radius: 10px; margin: 16px 0;">
                        <p style="margin: 6px 0;"><b>Client:</b> ${safe.clientName}</p>
                        <p style="margin: 6px 0;"><b>Client Email:</b> ${safe.clientEmail || '—'}</p>
                        ${phoneHtml}
                        <p style="margin: 6px 0;"><b>Service:</b> ${safe.serviceTitle}</p>
                        <p style="margin: 6px 0;"><b>Date:</b> ${safe.bookingDate}</p>
                        <p style="margin: 6px 0;"><b>Time:</b> ${safe.startTime} – ${safe.endTime} IST</p>
                        <p style="margin: 6px 0;"><b>Mode:</b> ${safe.modeLabel}</p>
                        ${safe.meetHtml}
                        ${safe.locationHtml}
                        ${adminLinkHtml}
                    </div>
                </div>
            `
        })
        return true
    } catch (error) {
        console.error('[EmailService] Failed to send admin reminder email:', error)
        return false
    }
}

export {
    sendBookingConfirmationEmail,
    sendSessionReminderEmail,
    sendAdminNewBookingEmail,
    sendAdminSessionReminderEmail,
}
