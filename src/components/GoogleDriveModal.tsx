/**
 * Google Drive Manager Modal for QK Farm Management
 * Enables users to export data, view, and organize farm backups and reports in Google Drive.
 */

import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { speciesLabel } from '../utils/speciesLabel';
import { initAuth, googleSignIn } from '../utils/googleAuth';
import {
  listDriveFiles,
  uploadFileToGoogleDrive,
  deleteGoogleDriveFile,
  DriveFileItem,
} from '../utils/googleDriveSync';
import { User } from 'firebase/auth';
import {
  HardDrive,
  Upload,
  FileText,
  FileSpreadsheet,
  Trash2,
  ExternalLink,
  CheckCircle2,
  X,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

interface GoogleDriveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleDriveModal: React.FC<GoogleDriveModalProps> = ({ isOpen, onClose }) => {
  const { animals, harvestYields, animalHarvests, medicalRecords, grazingRotations } = useFarm();

  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = initAuth((currentUser, token) => {
      if (currentUser && token) {
        setUser(currentUser);
        setAccessToken(token);
        setNeedsAuth(false);
        fetchFiles(token);
      } else {
        setUser(currentUser);
        setAccessToken(null);
        setNeedsAuth(!token);
      }
    });

    return () => unsubscribe();
  }, [isOpen]);

  const fetchFiles = async (token: string) => {
    setIsLoadingFiles(true);
    setErrorMessage(null);
    try {
      const files = await listDriveFiles(token);
      setDriveFiles(files);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load files from Google Drive.');
    } finally {
      setIsLoadingFiles(false);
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
        fetchFiles(res.accessToken);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to sign in with Google');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleBackupToDrive = async (format: 'json' | 'csv') => {
    if (!accessToken) return;
    setIsUploading(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      let fileName = `QK_Farm_Backup_${timestamp}.${format}`;
      let content = '';
      let mimeType = 'application/json';

      if (format === 'json') {
        const fullBackup = {
          exportDate: new Date().toISOString(),
          app: 'QK Farm Management',
          animals,
          harvestYields,
          animalHarvests,
          medicalRecords,
          grazingRotations,
        };
        content = JSON.stringify(fullBackup, null, 2);
        mimeType = 'application/json';
      } else {
        // CSV Format
        mimeType = 'text/csv';
        content = 'Category,Tag/Crop/Pasture,Details,Date/Status,Metric\n';
        animals.forEach((a) => {
          content += `Livestock,${a.tagNumber},${a.breed} (${speciesLabel(a.species)}),${a.status},${a.currentWeightLbs || 0} lbs\n`;
        });
        harvestYields.forEach((h) => {
          content += `Crop Harvest,${h.cropName},${h.fieldName},${h.date},${h.totalYield} ${h.yieldUnit}\n`;
        });
        medicalRecords.forEach((m) => {
          content += `Medical,${m.animalTag},${m.title},${m.date},${m.type}\n`;
        });
      }

      const file = await uploadFileToGoogleDrive(accessToken, fileName, content, mimeType);
      setStatusMessage(`Successfully backed up '${file.name}' to your Google Drive!`);
      fetchFiles(accessToken);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to upload backup to Google Drive.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (file: DriveFileItem) => {
    if (!accessToken) return;
    try {
      const success = await deleteGoogleDriveFile(accessToken, file.id, file.name);
      if (success) {
        setStatusMessage(`Deleted '${file.name}' from Google Drive.`);
        fetchFiles(accessToken);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to delete file.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-stone-200 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-purple-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-400 text-purple-950 rounded-xl shadow-xs">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Google Drive Storage & Backup</h2>
              <p className="text-xs text-purple-200">Export, manage, and protect farm records in Google Drive</p>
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
              <HardDrive className="w-12 h-12 text-purple-900 mx-auto mb-3" />
              <h3 className="text-base font-bold text-stone-900">Connect Your Google Drive</h3>
              <p className="text-xs text-stone-600 max-w-md mx-auto mt-1 mb-6">
                Sign in with your Google Account to automatically sync backups, export CSV spreadsheet reports, and access all QK Farm Management files in Google Drive.
              </p>

              <button
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 bg-purple-900 hover:bg-purple-800 text-yellow-300 font-bold text-xs rounded-xl shadow-md transition-all hover:shadow-lg disabled:opacity-50"
              >
                {isSigningIn ? <Loader2 className="w-4 h-4 animate-spin text-yellow-300" /> : <Upload className="w-4 h-4 text-yellow-300" />}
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
                    <CheckCircle2 className="w-3 h-3" /> Drive Connected
                  </span>
                </div>
              </div>

              {/* Action Banners */}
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

              {/* Instant Backup Buttons */}
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Instant Google Drive Backups</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => handleBackupToDrive('json')}
                    disabled={isUploading}
                    className="p-4 bg-white hover:bg-stone-50 border border-stone-200 hover:border-purple-300 rounded-xl text-left transition-all shadow-2xs group flex items-start gap-3"
                  >
                    <div className="p-2 bg-purple-100 text-purple-900 rounded-lg group-hover:scale-105 transition-transform">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-900">Export Full JSON Database</p>
                      <p className="text-[11px] text-stone-500 mt-0.5">Complete farm state snapshot saved to Google Drive</p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleBackupToDrive('csv')}
                    disabled={isUploading}
                    className="p-4 bg-white hover:bg-stone-50 border border-stone-200 hover:border-emerald-300 rounded-xl text-left transition-all shadow-2xs group flex items-start gap-3"
                  >
                    <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg group-hover:scale-105 transition-transform">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-stone-900">Export CSV Spreadsheet</p>
                      <p className="text-[11px] text-stone-500 mt-0.5">Livestock, crop yield & medical tables for Google Sheets</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Existing Drive Files List */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Your Google Drive Farm Files</h3>
                  <button
                    onClick={() => accessToken && fetchFiles(accessToken)}
                    className="text-stone-500 hover:text-purple-900 text-xs flex items-center gap-1 font-medium"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </button>
                </div>

                {isLoadingFiles ? (
                  <div className="py-8 text-center text-xs text-stone-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-purple-900" />
                    <span>Fetching files from Google Drive...</span>
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="py-8 text-center bg-stone-50 rounded-xl border border-dashed border-stone-200 text-xs text-stone-500">
                    No farm backup files found in Google Drive yet. Click an export button above to create one.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                    {driveFiles.map((file) => (
                      <div key={file.id} className="p-3 flex items-center justify-between hover:bg-stone-50 transition-colors text-xs">
                        <div className="flex items-center gap-3 overflow-hidden pr-2">
                          {file.mimeType.includes('csv') || file.mimeType.includes('spreadsheet') ? (
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-purple-700 shrink-0" />
                          )}
                          <div className="overflow-hidden">
                            <p className="font-bold text-stone-900 truncate">{file.name}</p>
                            <p className="text-[10px] text-stone-500">
                              Modified: {file.modifiedTime ? new Date(file.modifiedTime).toLocaleDateString() : 'Recent'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-stone-600 hover:text-purple-900 hover:bg-purple-50 rounded-md transition-colors"
                              title="Open in Google Drive"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            onClick={() => handleDelete(file)}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                            title="Delete file"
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
