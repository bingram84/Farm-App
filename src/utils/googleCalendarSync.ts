/**
 * Google Calendar Integration Utility for QK Farm Management
 * Syncs veterinary treatments, pasture rotation moves, crop harvests, and breeding due dates directly to Google Calendar.
 */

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
  event: FarmCalendarEvent
): Promise<GoogleCalendarEventResponse> => {
  try {
    const isFullDay = !event.startIsoDate.includes('T');
    
    // Default 1 hour duration if time specified, or single full day
    const startDate = event.startIsoDate.split('T')[0];
    const endDate = event.endIsoDate ? event.endIsoDate.split('T')[0] : startDate;

    const requestBody: any = {
      summary: `[QK Farm] ${event.summary}`,
      description: `${event.description}\n\nCategory: ${event.category.toUpperCase()}\nManaged via QK Farm Management App`,
      location: event.location || 'QK Farm',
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
    throw error;
  }
};

/**
 * List farm events from Google Calendar
 */
export const listGoogleCalendarEvents = async (accessToken: string): Promise<any[]> => {
  try {
    const now = new Date().toISOString();
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?q=QK%20Farm&timeMin=${encodeURIComponent(now)}&orderBy=startTime&singleEvents=true&maxResults=25`;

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
    throw error;
  }
};
