/**
 * Google Calendar Sync Modal for QK Farm Management
 * Syncs veterinary schedules, pasture moves, crop harvest targets, and breeding dates directly to Google Calendar.
 */

import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { initAuth, googleSignIn } from '../utils/googleAuth';
import {
  createGoogleCalendarEvent,
  listGoogleCalendarEvents,
  deleteGoogleCalendarEvent,
  FarmCalendarEvent,
} from '../utils/googleCalendarSync';
import { User } from 'firebase/auth';
import {
  Calendar,
  CalendarCheck,
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
  HeartPulse,
  Compass,
  Wheat,
  CalendarClock,
  Sparkles,
} from 'lucide-react';

interface GoogleCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleCalendarModal: React.FC<GoogleCalendarModalProps> = ({ isOpen, onClose }) => {
  const { animals, harvestYields, medicalRecords, grazingRotations } = useFarm();

  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);
  const [isLoadingEvents, setIsLoadingEvents] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = initAuth((currentUser, token) => {
      if (currentUser && token) {
        setUser(currentUser);
        setAccessToken(token);
        setNeedsAuth(false);
        fetchEvents(token);
      } else {
        setUser(currentUser);
        setAccessToken(null);
        setNeedsAuth(!token);
      }
    });

    return () => unsubscribe();
  }, [isOpen]);

  const fetchEvents = async (token: string) => {
    setIsLoadingEvents(true);
    setErrorMessage(null);
    try {
      const items = await listGoogleCalendarEvents(token);
      setCalendarEvents(items);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch Google Calendar events.');
    } finally {
      setIsLoadingEvents(false);
    }
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    try {
      const res = await googleSignIn();
      if (res?.accessToken) {
        setUser(res.user);
        setAccessToken(res.accessToken);
        setNeedsAuth(false);
        fetchEvents(res.accessToken);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to sign in with Google');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSyncAllFarmEvents = async () => {
    if (!accessToken) return;
    setIsSyncing(true);
    setStatusMessage(null);
    setErrorMessage(null);

    let createdCount = 0;

    try {
      // 1. Sync Medical Records
      for (const med of medicalRecords) {
        const farmEvt: FarmCalendarEvent = {
          summary: `Veterinary Care - Animal ${med.animalTag}`,
          description: `Treatment: ${med.title}\nType: ${med.type}\nAdministered By: ${med.administeredBy}\nNotes: ${med.notes || 'None'}`,
          startIsoDate: med.date,
          category: 'medical',
        };
        await createGoogleCalendarEvent(accessToken, farmEvt);
        createdCount++;
      }

      // 2. Sync Grazing Pasture Moves
      for (const rot of grazingRotations) {
        const farmEvt: FarmCalendarEvent = {
          summary: `Pasture Rotation - ${rot.pastureName}`,
          description: `Group: ${rot.groupName}\nHead Count: ${rot.headCount}\nMove Scheduled Date: ${rot.startDate}`,
          startIsoDate: rot.startDate,
          endIsoDate: rot.endDate || rot.startDate,
          category: 'grazing',
        };
        await createGoogleCalendarEvent(accessToken, farmEvt);
        createdCount++;
      }

      // 3. Sync Crop Harvest Dates
      for (const harvest of harvestYields) {
        const farmEvt: FarmCalendarEvent = {
          summary: `Harvest Log - ${harvest.cropName}`,
          description: `Location: ${harvest.fieldName}\nQuantity: ${harvest.totalYield} ${harvest.yieldUnit}\nQuality Grade: ${harvest.qualityGrade || 'Standard'}`,
          startIsoDate: harvest.date,
          category: 'harvest',
        };
        await createGoogleCalendarEvent(accessToken, farmEvt);
        createdCount++;
      }

      setStatusMessage(`Successfully synced ${createdCount} farm events directly to Google Calendar!`);
      fetchEvents(accessToken);
    } catch (err: any) {
      setErrorMessage(err.message || 'Error syncing events to Google Calendar.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDelete = async (eventItem: any) => {
    if (!accessToken) return;
    try {
      const success = await deleteGoogleCalendarEvent(accessToken, eventItem.id, eventItem.summary);
      if (success) {
        setStatusMessage(`Removed '${eventItem.summary}' from Google Calendar.`);
        fetchEvents(accessToken);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete calendar event.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-stone-900/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="relative my-auto bg-white rounded-2xl shadow-2xl border border-stone-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-6 py-4 bg-purple-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-400 text-purple-950 rounded-xl shadow-xs">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Google Calendar Farm Schedule</h2>
              <p className="text-xs text-purple-200">Sync veterinary care, pasture moves, and harvest dates directly to Calendar</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-purple-200 hover:text-white hover:bg-purple-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          
          {needsAuth ? (
            <div className="text-center py-8 bg-stone-50 rounded-2xl border border-stone-200 p-6">
              <Calendar className="w-12 h-12 text-purple-900 mx-auto mb-3" />
              <h3 className="text-base font-bold text-stone-900">Connect Google Calendar</h3>
              <p className="text-xs text-stone-600 max-w-md mx-auto mt-1 mb-6">
                Sign in with Google to automatically add farm reminders, veterinary medical tasks, rotational grazing pasture moves, and breeding schedules to your Google Calendar.
              </p>

              <button
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 bg-purple-900 hover:bg-purple-800 text-yellow-300 font-bold text-xs rounded-xl shadow-md transition-all hover:shadow-lg disabled:opacity-50"
              >
                {isSigningIn ? <Loader2 className="w-4 h-4 animate-spin text-yellow-300" /> : <CalendarCheck className="w-4 h-4 text-yellow-300" />}
                <span>Sign in with Google</span>
              </button>
            </div>
          ) : (
            <>
              {/* Account Header */}
              <div className="flex items-center justify-between p-3 bg-purple-50 rounded-xl border border-purple-200 text-xs">
                <div className="flex items-center gap-2.5">
                  {user?.photoURL ? (
                    <img src={user.photoURL} alt="User" className="w-7 h-7 rounded-full border border-purple-300" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-purple-800 text-yellow-300 font-bold flex items-center justify-center">
                      {user?.email?.[0].toUpperCase() || 'G'}
                    </div>
                  )}
                  <div>
                    <p className="font-bold text-stone-900">{user?.displayName || 'Connected Account'}</p>
                    <p className="text-stone-500 text-[11px]">{user?.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3 h-3" /> Calendar Connected
                  </span>
                </div>
              </div>

              {/* Status Banners */}
              {statusMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {errorMessage && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* One-Click Sync Banner */}
              <div className="p-4 bg-gradient-to-br from-purple-900 to-purple-950 text-white rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-yellow-300" />
                    <h3 className="text-sm font-bold text-yellow-300">Sync All Farm Reminders</h3>
                  </div>
                  <p className="text-xs text-purple-200 mt-1 max-w-sm">
                    Automatically push all current veterinary schedules, pasture moves, and crop harvest target dates directly into your primary Google Calendar.
                  </p>
                </div>

                <button
                  onClick={handleSyncAllFarmEvents}
                  disabled={isSyncing}
                  className="px-4 py-2.5 bg-yellow-400 hover:bg-yellow-300 text-purple-950 font-bold text-xs rounded-xl transition-all shadow-sm shrink-0 flex items-center gap-2 disabled:opacity-50"
                >
                  {isSyncing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-purple-950" />
                      <span>Syncing...</span>
                    </>
                  ) : (
                    <>
                      <CalendarCheck className="w-4 h-4 text-purple-950" />
                      <span>Sync to Google Calendar</span>
                    </>
                  )}
                </button>
              </div>

              {/* Calendar Events List */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Upcoming QK Farm Calendar Events</h3>
                  <button
                    onClick={() => accessToken && fetchEvents(accessToken)}
                    className="text-stone-500 hover:text-purple-900 text-xs flex items-center gap-1 font-medium"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </button>
                </div>

                {isLoadingEvents ? (
                  <div className="py-8 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-purple-900" />
                    <span>Fetching events from Google Calendar...</span>
                  </div>
                ) : calendarEvents.length === 0 ? (
                  <div className="py-8 text-center bg-stone-50 rounded-xl border border-dashed border-stone-200 text-xs text-stone-500">
                    No synced farm events in Google Calendar yet. Click 'Sync to Google Calendar' above to post your farm schedule.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                    {calendarEvents.map((evt) => (
                      <div key={evt.id} className="p-3 flex items-center justify-between hover:bg-stone-50 transition-colors text-xs">
                        <div className="flex items-center gap-3 overflow-hidden pr-2">
                          <div className="p-2 bg-purple-100 text-purple-900 rounded-lg shrink-0">
                            <Calendar className="w-4 h-4" />
                          </div>
                          <div className="overflow-hidden">
                            <p className="font-bold text-stone-900 truncate">{evt.summary}</p>
                            <p className="text-[10px] text-stone-500">
                              Date: {evt.start?.date || evt.start?.dateTime?.split('T')[0] || 'Scheduled'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {evt.htmlLink && (
                            <a
                              href={evt.htmlLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-stone-600 hover:text-purple-900 hover:bg-purple-50 rounded-md transition-colors"
                              title="Open in Google Calendar"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            onClick={() => handleDelete(evt)}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                            title="Remove event"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-stone-50 border-t border-stone-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-stone-700 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
