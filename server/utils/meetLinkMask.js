const YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const HH_MM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const MEET_JOIN_WINDOW_MS = 10 * 60 * 1000; // Unlock Meet link 10 minutes before session start

/**
 * Masks googleMeetLink outside the 10-minute early-join window through session end.
 * Works safely on both Mongoose documents and plain (.lean()) objects.
 */
export const maskMeetLinkOutsideJoinWindow = (booking, nowMs = Date.now()) => {
    const plain = booking && typeof booking.toObject === 'function' ? booking.toObject() : booking;
    if (!plain || typeof plain !== 'object') {
        return plain;
    }

    const startTime = typeof plain?.slotTime?.startTime === 'string' ? plain.slotTime.startTime.trim() : '';
    const endTime = typeof plain?.slotTime?.endTime === 'string' ? plain.slotTime.endTime.trim() : '';
    const dateStr = plain?.bookingDate;

    if (
        plain?.sessionMode !== 'online' ||
        plain?.bookingStatus !== 'confirmed' ||
        !dateStr ||
        !YYYY_MM_DD_REGEX.test(dateStr) ||
        !HH_MM_REGEX.test(startTime) ||
        !HH_MM_REGEX.test(endTime)
    ) {
        return { ...plain, googleMeetLink: null, meetOpensAt: null, hasMeetLinkAssigned: false };
    }

    const startMs = new Date(`${dateStr}T${startTime}:00+05:30`).getTime();
    const endMs = new Date(`${dateStr}T${endTime}:00+05:30`).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
        return { ...plain, googleMeetLink: null, meetOpensAt: null, hasMeetLinkAssigned: false };
    }

    const meetOpensAtMs = startMs - MEET_JOIN_WINDOW_MS;
    const isWithinJoinWindow = nowMs >= meetOpensAtMs && nowMs <= endMs;
    const hasMeetLinkAssigned = Boolean(
        typeof plain.googleMeetLink === 'string' && /^https?:\/\//i.test(plain.googleMeetLink.trim())
    );

    return {
        ...plain,
        googleMeetLink: isWithinJoinWindow && hasMeetLinkAssigned ? plain.googleMeetLink : null,
        meetOpensAt: new Date(meetOpensAtMs).toISOString(),
        hasMeetLinkAssigned,
    };
};
