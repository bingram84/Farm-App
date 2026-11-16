/**
 * Google Calendar Integration Utility for QK Farm Management
 * Syncs veterinary treatments, pasture rotation moves, crop harvests, and breeding due dates directly to Google Calendar.
 */
import { reportError } from './errorReporting';

export interface FarmCalendarEvent {
  summary: string;
  description: string;
  startIsoDate: string; // YYYY-MM-DD or ISO
  endIsoDate?: string;
  location?: string;
  category: 'medical' | 'grazing' | 'harvest' | 'breeding' | 'general';
}

export interface GoogleCalendarEventResponse {
  id: string;
  htmlLink: string;
  summary: string;
  start: { date?: string; dateTime?: string };
}

/**
 * Add a farm event directly to the user's Primary Google Calendar
 */
export const createGoogleCalendarEvent = async (
  accessToken: string,
  event: FarmCalendarEvent,
  farmName: string = 'QK Farm'
): Promise<GoogleCalendarEventResponse> => {
  try {
    const isFullDay = !event.startIsoDate.includes('T');
    
    // Default 1 hour duration if time specified, or single full day
    const startDate = event.startIsoDate.split('T')[0];
    const endDate = event.endIsoDate ? event.endIsoDate.split('T')[0] : startDate;

    const requestBody: any = {
      summary: `[${farmName}] ${event.summary}`,
      description: `${event.description}\n\nCategory: ${event.category.toUpperCase()}\nManaged via ${farmName} Management App`,
      location: event.location || farmName,
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 1440 }, // 1 day before
          { method: 'popup', minutes: 120 },  // 2 hours before
        ],
      },
    };

    if (isFullDay) {
      requestBody.start = { date: startDate };
      requestBody.end = { date: endDate };
    } else {
      requestBody.start = { dateTime: event.startIsoDate, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      const endTime = new Date(new Date(event.startIsoDate).getTime() + 3600000).toISOString();
      requestBody.end = { dateTime: endTime, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
    }

    const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Google Calendar API Error (${res.status}): ${errText}`);
    }

    return await res.json();
  } catch (error) {
    console.error('Google Calendar Event Creation Error:', error);
    reportError(error, 'third_party', 'google-calendar-create-event');
    throw error;
  }
};

/**
 * List farm events from Google Calendar
 */
export const listGoogleCalendarEvents = async (accessToken: string, farmName: string = 'QK Farm'): Promise<any[]> => {
  try {
    const now = new Date().toISOString();
    const queryTerm = encodeURIComponent(farmName);
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?q=${queryTerm}&timeMin=${encodeURIComponent(now)}&orderBy=startTime&singleEvents=true&maxResults=25`;

    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Failed to list Google Calendar events: ${errText}`);
    }

    const data = await res.json();
    return data.items || [];
  } catch (error) {
    console.error('Google Calendar List Error:', error);
    reportError(error, 'third_party', 'google-calendar-list-events');
    throw error;
  }
};

/**
 * Delete a calendar event with mandatory user confirmation dialog
 */
export const deleteGoogleCalendarEvent = async (
  accessToken: string,
  eventId: string,
  summary: string
): Promise<boolean> => {
  const confirmed = window.confirm(
    `Are you sure you want to remove '${summary}' from your Google Calendar?`
  );
  if (!confirmed) return false;

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!res.ok && res.status !== 204) {
      const errText = await res.text();
      throw new Error(`Failed to delete Google Calendar event: ${errText}`);
    }

    return true;
  } catch (error) {
    console.error('Delete Calendar Event Error:', error);
    reportError(error, 'third_party', 'google-calendar-delete-event');
    throw error;
  }
};

/**
 * Generates and triggers download of an iCalendar (.ics) file for offline or Google Calendar import
 */
export const downloadICSFile = (events: FarmCalendarEvent[], farmName: string = 'QK Farm') => {
  const nowStr = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  
  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${farmName}//Farm Management Schedule//EN`,
    `X-WR-CALNAME:${farmName} Schedule`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ];

  events.forEach((evt, idx) => {
    const startDateClean = evt.startIsoDate.replace(/-/g, '').split('T')[0];
    const endDateClean = evt.endIsoDate 
      ? evt.endIsoDate.replace(/-/g, '').split('T')[0] 
      : startDateClean;

    icsLines.push(
      'BEGIN:VEVENT',
      `UID:farm-evt-${idx}-${Date.now()}@${farmName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
      `DTSTAMP:${nowStr}`,
      `DTSTART;VALUE=DATE:${startDateClean}`,
      `DTEND;VALUE=DATE:${endDateClean}`,
      `SUMMARY:[${farmName}] ${evt.summary.replace(/\n/g, ' ')}`,
      `DESCRIPTION:${evt.description.replace(/\n/g, '\\n')}`,
      `LOCATION:${evt.location || farmName}`,
      `CATEGORIES:${evt.category.toUpperCase()}`,
      'END:VEVENT'
    );
  });

  icsLines.push('END:VCALENDAR');

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const fileName = `${farmName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_schedule.ics`;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
