import nodemailer from 'nodemailer'
import { configDotenv } from 'dotenv';

configDotenv()

const transporter = nodemailer.createTransport({
    service: "gmail", // Shortcut for Gmail's SMTP settings - see Well-Known Services
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    },
});




const sendBookingConfirmationEmail = async (booking) => {
    try {
        if (!booking.client?.email) {
            return false
        }

        const meetLinkText = booking.sessionMode === 'online' && booking.googleMeetLink
            ? `\nGoogle Meet Link: ${booking.googleMeetLink}`
            : '';

        const meetLinkHtml = booking.sessionMode === 'online' && booking.googleMeetLink
            ? `<p style="margin: 12px 0 0;"><a href="${booking.googleMeetLink}" style="display: inline-block; background: #1D6A5B; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 999px; font-weight: 600; font-size: 14px;">Join Google Meet →</a></p>`
            : '';

        const info = await transporter.sendMail({
            from: process.env.EMAIL_USER, // sender address
            to: booking.client.email, // list of recipients
            subject: "Booking Confirmed - The Wellbeing Clinic", // subject line
            text: `${booking.client.fullName},
             ${booking.category.title}, 
             ${booking.bookingDate}, 
             ${booking.slotTime.startTime}–${booking.slotTime.endTime},
              ${booking.sessionMode}${meetLinkText}`, // plain text body
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
                    <h2 style="color: #0f766e; margin-top: 0;">Booking Confirmed — The Wellbeing Clinic</h2>
                    <p>Hi <b>${booking.client.fullName}</b>,</p>
                    <p>Your consultation has been confirmed. Here are your session details:</p>
                        <div style="background: #f4f7f4; padding: 16px; border-radius: 8px; margin: 16px 0;">
                            <p style="margin: 6px 0;"><b>Service:</b> ${booking.category.title}</p>
                            <p style="margin: 6px 0;"><b>Date:</b> ${booking.bookingDate}</p>
                            <p style="margin: 6px 0;"><b>Time:</b> ${booking.slotTime.startTime} – ${booking.slotTime.endTime}</p>
                            <p style="margin: 6px 0;"><b>Mode:</b> ${booking.sessionMode}</p>
                            <p style="margin: 6px 0;"><b>Amount Paid:</b> ₹${booking.payment.amountINR}</p>
                            ${meetLinkHtml}
                        </div>
                    <p style="font-size: 13px; color: #64748b;">Warm regards,<br/>The Wellbeing Clinic</p>
                </div>
                `
        });
        return true
    } catch (error) {
        console.error(error)
        return false
    }
}

const sendSessionReminderEmail = async (booking, reminderType) => {
    try {
        if(!booking.client?.email){
            return false
        }


        const subject = reminderType === '24h' ?  "Reminder: Your session is tomorrow - The Wellbeing Clinic" : "Reminder: Your session starts in 1 hour - The Wellbeing Clinic"
        
        const reminderMessage = reminderType === '24h' ? "This is a gentle reminder that your session is scheduled for tomorrow." : "Your session starts in about 1 hour. Please be ready 5 minutes early in a quiet space."


        const meetLinkText = booking.sessionMode === 'online' && booking.googleMeetLink
            ? `\nGoogle Meet Link: ${booking.googleMeetLink}`
            : '';

        const meetLinkHtml = booking.sessionMode === 'online' && booking.googleMeetLink
            ? `<p style="margin: 12px 0 0;"><a href="${booking.googleMeetLink}" style="display: inline-block; background: #1D6A5B; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 999px; font-weight: 600; font-size: 14px;">Join Google Meet →</a></p>`
            : '';

        await transporter.sendMail({
            from: process.env.EMAIL_USER, // sender address
            to: booking.client.email, // list of recipients
            subject: subject, // subject line
            text: `${booking.client.fullName},
             ${booking.category.title}, 
             ${booking.bookingDate}, 
             ${booking.slotTime.startTime}–${booking.slotTime.endTime},
              ${booking.sessionMode}${meetLinkText}`, // plain text body
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; color: #1e293b;">
                    <h2 style="color: #0f766e; margin-top: 0;">Session Reminder — The Wellbeing Clinic</h2>
                    <p>Hi <b>${booking.client.fullName}</b>,</p>
                    <p>${reminderMessage}</p>
                        <div style="background: #f4f7f4; padding: 16px; border-radius: 8px; margin: 16px 0;">
                            <p style="margin: 6px 0;"><b>Service:</b> ${booking.category.title}</p>
                            <p style="margin: 6px 0;"><b>Date:</b> ${booking.bookingDate}</p>
                            <p style="margin: 6px 0;"><b>Time:</b> ${booking.slotTime.startTime} – ${booking.slotTime.endTime}</p>
                            <p style="margin: 6px 0;"><b>Mode:</b> ${booking.sessionMode}</p>
                            ${meetLinkHtml}
                        </div>
                    <p style="font-size: 13px; color: #64748b;">Warm regards,<br/>The Wellbeing Clinic</p>
                </div>
                `
        });

        return true
    } catch (error) {
        console.error(error)
        return false
    }
}

export { sendBookingConfirmationEmail, sendSessionReminderEmail }