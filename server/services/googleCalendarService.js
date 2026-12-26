import { google } from 'googleapis';
import { ClinicSettings } from '../models/ClinicSettings.js';

const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isCalendarConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN
  );
}

function getCalendarClient() {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'https://developers.google.com/oauthplayground'
  );
  oauth2Client.setCredentials({
    refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
  });
  return google.calendar({ version: 'v3', auth: oauth2Client });
}

function normalizeHHMM(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (HH_MM_REGEX.test(trimmed)) return trimmed;
  const parts = trimmed.split(':');
  if (parts.length === 2) {
    const candidate = `${String(parseInt(parts[0], 10)).padStart(2, '0')}:${String(
      parseInt(parts[1], 10)
    ).padStart(2, '0')}`;
    if (HH_MM_REGEX.test(candidate)) return candidate;
  }
  return null;
}

/**
 * Creates a Google Calendar event on the clinic calendar.
 * - Online sessions include an auto-generated Google Meet link.
 * - In-clinic sessions attach the clinic location without a Meet link.
 * Returns { googleMeetLink, googleCalendarEventId } or nulls on graceful skip/failure
 * so payment confirmation is never blocked.
 */
export async function createGoogleMeetEvent(booking) {
  if (!booking) {
    return { googleMeetLink: null, googleCalendarEventId: null };
  }

  const isOnline = booking.sessionMode === 'online';

  if (!isCalendarConfigured()) {
    console.warn(
      '[GoogleCalendar] Skipping calendar event: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, or GOOGLE_REFRESH_TOKEN missing in .env'
    );
    return { googleMeetLink: null, googleCalendarEventId: null };
  }

  const startTime = normalizeHHMM(booking.slotTime?.startTime);
  const endTime = normalizeHHMM(booking.slotTime?.endTime);

  if (!booking.bookingDate || !startTime || !endTime) {
    console.warn('[GoogleCalendar] Skipping calendar event: invalid booking date or HH:MM slot');
    return { googleMeetLink: null, googleCalendarEventId: null };
  }

  try {
    const calendar = getCalendarClient();
    const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';

    const startDateTime = `${booking.bookingDate}T${startTime}:00+05:30`;
    const endDateTime = `${booking.bookingDate}T${endTime}:00+05:30`;

    const clientName = booking.client?.fullName || 'Client';
    const serviceTitle = booking.category?.title || 'Therapy Consultation';
    const attendees = [];
    if (booking.client?.email) {
      attendees.push({ email: booking.client.email, displayName: clientName });
    }

    let clinicLocation = '';
    if (!isOnline) {
      try {
        const settings = await ClinicSettings.findOne().select('clinicName clinicAddress').lean();
        const addr = settings?.clinicAddress;
        clinicLocation = [settings?.clinicName, addr?.fullAddress, addr?.city]
          .filter(Boolean)
          .join(', ');
      } catch (locErr) {
        console.warn('[GoogleCalendar] Could not fetch clinic address for event:', locErr?.message);
      }
    }

    const eventResource = {
      summary: isOnline
        ? `${serviceTitle} — ${clientName} | The Wellbeing`
        : `${serviceTitle} (In-Clinic) — ${clientName} | The Wellbeing`,
      description: [
        isOnline
          ? 'Confidential 1-on-1 online therapy session booked via The Wellbeing Clinic.'
          : 'Confidential 1-on-1 in-clinic therapy session booked via The Wellbeing Clinic.',
        `Booking Reference: ${booking._id}`,
        booking.client?.phone ? `Client Phone: ${booking.client.phone}` : '',
        isOnline
          ? 'Please join quietly a few minutes before your scheduled time.'
          : 'Please arrive a few minutes before your scheduled time.',
      ]
        .filter(Boolean)
        .join('\n'),
      ...(clinicLocation ? { location: clinicLocation } : {}),
      start: {
        dateTime: startDateTime,
        timeZone: 'Asia/Kolkata',
      },
      end: {
        dateTime: endDateTime,
        timeZone: 'Asia/Kolkata',
      },
      attendees,
      ...(isOnline
        ? {
            conferenceData: {
              createRequest: {
                requestId: `twb-${booking._id}`,
                conferenceSolutionKey: { type: 'hangoutsMeet' },
              },
            },
          }
        : {}),
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'email', minutes: 24 * 60 },
          { method: 'popup', minutes: 30 },
        ],
      },
    };

    const response = await calendar.events.insert({
      calendarId,
      ...(isOnline ? { conferenceDataVersion: 1 } : {}),
      sendUpdates: attendees.length > 0 ? 'all' : 'none',
      requestBody: eventResource,
    });

    const eventData = response.data || {};
    const videoEntry = eventData.conferenceData?.entryPoints?.find(
      (ep) => ep.entryPointType === 'video'
    );
    const googleMeetLink = isOnline ? eventData.hangoutLink || videoEntry?.uri || null : null;
    const googleCalendarEventId = eventData.id || null;

    if (isOnline && !googleMeetLink) {
      console.warn(
        '[GoogleCalendar] Event created without a Meet link (check calendar conferencing permissions):',
        googleCalendarEventId
      );
    }

    return { googleMeetLink, googleCalendarEventId };
  } catch (error) {
    console.error('[GoogleCalendar] Failed to create calendar event:', error?.message || error);
    return { googleMeetLink: null, googleCalendarEventId: null };
  }
}
