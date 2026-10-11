/**
 * Modal to generate, preview, format, and print Google Docs reports for QK Farm Management.
 */

import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { initAuth, googleSignIn, logoutGoogle } from '../utils/googleAuth';
import { createGoogleDocReport, GeneratedDocResult } from '../utils/googleDocsReport';
import { User } from 'firebase/auth';
import {
  FileText,
  Printer,
  ExternalLink,
  Check,
  X,
  Sparkles,
  Loader2,
  Copy,
  LogOut,
  Beef,
  HeartPulse,
  Wheat,
  Compass,
  FileSpreadsheet,
  AlertCircle,
} from 'lucide-react';

interface GoogleDocsReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type ReportType = 'executive' | 'livestock' | 'medical' | 'harvest' | 'grazing';

export const GoogleDocsReportModal: React.FC<GoogleDocsReportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { animals, harvestYields, animalHarvests, medicalRecords, grazingRotations } = useFarm();

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const [reportType, setReportType] = useState<ReportType>('executive');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatedDoc, setGeneratedDoc] = useState<GeneratedDocResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Initialize auth listener
  useEffect(() => {
    if (!isOpen) return;

    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );

    return () => unsubscribe();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to sign in with Google. Please try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    await logoutGoogle();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setGeneratedDoc(null);
  };

  const getReportTitle = (type: ReportType): string => {
    switch (type) {
      case 'executive':
        return 'Full Executive Farm Summary';
      case 'livestock':
        return 'Livestock Roster & Pedigree Report';
      case 'medical':
        return 'Medical & Treatment Log';
      case 'harvest':
        return 'Crop & Wool Harvest Report';
      case 'grazing':
        return 'Rotational Grazing Pasture Report';
    }
  };

  const handleGenerateReport = async () => {
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsGenerating(true);
    setErrorMessage(null);

    try {
      const result = await createGoogleDocReport(token, {
        title: getReportTitle(reportType),
        type: reportType,
        animals,
        harvests: harvestYields,
        animalHarvests,
        medicals: medicalRecords,
        rotations: grazingRotations,
      });

      setGeneratedDoc(result);
    } catch (err: any) {
      console.error('Doc generation error:', err);
      // If 401 unauthorized, token expired -> request re-auth
      if (err.message?.includes('401') || err.message?.includes('Unauthorized')) {
        setNeedsAuth(true);
        setErrorMessage('Google session expired. Please sign in again.');
      } else {
        setErrorMessage(
          err.message || 'Error creating Google Doc. Please check your network and try again.'
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyLink = () => {
    if (generatedDoc?.docUrl) {
      navigator.clipboard.writeText(generatedDoc.docUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-purple-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-purple-950 text-white p-5 flex items-center justify-between border-b border-purple-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-400 text-purple-950 flex items-center justify-center font-bold shadow-md shrink-0">
              <FileText className="w-5 h-5 text-purple-950" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Google Docs Printable Reports
                <span className="px-2 py-0.5 bg-yellow-400 text-purple-950 text-[10px] font-extrabold uppercase rounded-full">
                  Official
                </span>
              </h2>
              <p className="text-xs text-purple-200/90">
                Generate formatted farm reports directly in Google Docs ready to print or export
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-purple-300 hover:text-white hover:bg-purple-900/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* User Sign-In Banner */}
          <div className="p-4 bg-purple-50/70 border border-purple-200/80 rounded-xl flex items-center justify-between gap-4">
            {user ? (
              <div className="flex items-center gap-3 min-w-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    className="w-9 h-9 rounded-full border border-purple-300 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-purple-900 text-yellow-300 font-bold flex items-center justify-center text-xs shrink-0">
                    {user.email?.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-purple-950 truncate">
                    Connected: {user.displayName || user.email}
                  </div>
                  <div className="text-[11px] text-purple-700 truncate">
                    Google Docs & Drive permissions active
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <div className="text-xs font-bold text-purple-950">
                  Connect Google Workspace Account
                </div>
                <div className="text-[11px] text-purple-800">
                  Sign in with Google to create printable reports in your Google Drive.
                </div>
              </div>
            )}

            {user ? (
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 text-xs text-stone-600 hover:text-rose-700 hover:bg-rose-50 border border-stone-200 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 font-medium"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            ) : (
              <button
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="px-4 py-2 bg-white text-stone-700 hover:bg-stone-50 border border-stone-300 rounded-xl text-xs font-bold shadow-xs flex items-center gap-2 shrink-0 transition-colors"
              >
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-purple-800" />
                ) : (
                  <svg className="w-4 h-4" viewBox="0 0 48 48">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Report Selection Section */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-600">
              Select Report Type
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setReportType('executive')}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'executive'
                    ? 'bg-purple-900 text-white border-purple-950 shadow-md ring-2 ring-amber-400'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    reportType === 'executive'
                      ? 'bg-amber-400 text-purple-950'
                      : 'bg-purple-100 text-purple-900'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">Executive Summary</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      reportType === 'executive' ? 'text-purple-200' : 'text-stone-500'
                    }`}
                  >
                    Complete overview: Herd totals, medical logs, crops, & grazing.
                  </div>
                </div>
              </button>

              <button
                onClick={() => setReportType('livestock')}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'livestock'
                    ? 'bg-purple-900 text-white border-purple-950 shadow-md ring-2 ring-amber-400'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    reportType === 'livestock'
                      ? 'bg-amber-400 text-purple-950'
                      : 'bg-purple-100 text-purple-900'
                  }`}
                >
                  <Beef className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">Livestock & Lineage</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      reportType === 'livestock' ? 'text-purple-200' : 'text-stone-500'
                    }`}
                  >
                    Animal roster, ear tags, breeds, weights, and dam/sire pedigree.
                  </div>
                </div>
              </button>

              <button
                onClick={() => setReportType('medical')}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'medical'
                    ? 'bg-purple-900 text-white border-purple-950 shadow-md ring-2 ring-amber-400'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    reportType === 'medical'
                      ? 'bg-amber-400 text-purple-950'
                      : 'bg-purple-100 text-purple-900'
                  }`}
                >
                  <HeartPulse className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">Medical & Treatments</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      reportType === 'medical' ? 'text-purple-200' : 'text-stone-500'
                    }`}
                  >
                    Vaccinations, dosages, withdrawal days, and health logs.
                  </div>
                </div>
              </button>

              <button
                onClick={() => setReportType('harvest')}
                className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'harvest'
                    ? 'bg-purple-900 text-white border-purple-950 shadow-md ring-2 ring-amber-400'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-800 border-stone-200'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    reportType === 'harvest'
                      ? 'bg-amber-400 text-purple-950'
                      : 'bg-purple-100 text-purple-900'
                  }`}
                >
                  <Wheat className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold">Crop & Wool Harvest</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      reportType === 'harvest' ? 'text-purple-200' : 'text-stone-500'
                    }`}
                  >
                    Yield weights, crop types, fiber grades, and shearing records.
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Generated Result View */}
          {generatedDoc && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Google Doc Generated Successfully!</span>
                </div>
                <span className="text-[11px] text-emerald-700">Ready in Google Drive</span>
              </div>

              <div className="text-xs text-emerald-950 font-medium bg-white p-3 rounded-lg border border-emerald-100 truncate">
                📄 {generatedDoc.title}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={generatedDoc.docUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-purple-900 hover:bg-purple-950 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-yellow-300" />
                  <span>Open in Google Docs</span>
                </a>

                <a
                  href={generatedDoc.printUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-purple-950 rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Report Now</span>
                </a>

                <button
                  onClick={handleCopyLink}
                  className="px-3 py-2 bg-white hover:bg-stone-50 border border-stone-300 text-stone-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-stone-500" />
                  )}
                  <span>{copiedLink ? 'Copied Link!' : 'Copy Link'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-stone-500">
            Creates a formatted document in your personal Google Drive
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-stone-600 hover:text-stone-900 text-xs font-medium"
            >
              Cancel
            </button>

            {needsAuth ? (
              <button
                onClick={handleSignIn}
                disabled={isSigningIn}
                className="px-4 py-2.5 bg-purple-900 hover:bg-purple-950 text-yellow-300 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition-colors"
              >
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-yellow-300" />
                ) : (
                  <Sparkles className="w-4 h-4 text-yellow-300" />
                )}
                <span>Sign in to Generate</span>
              </button>
            ) : (
              <button
                onClick={handleGenerateReport}
                disabled={isGenerating}
                className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-purple-950 rounded-xl text-xs font-extrabold shadow-md flex items-center gap-2 transition-all"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-purple-950" />
                    <span>Creating Google Doc...</span>
                  </>
                ) : (
                  <>
                    <FileSpreadsheet className="w-4 h-4 text-purple-950" />
                    <span>Generate Printable Doc</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
