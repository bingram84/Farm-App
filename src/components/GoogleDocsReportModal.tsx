/**
 * Modal to generate, preview, format, and print Google Docs & PDF inspection reports for QK Farm Management.
 * Supports both Google Workspace Drive cloud export and 100% offline printable PDF generation.
 */

import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { initAuth, googleSignIn, logoutGoogle } from '../utils/googleAuth';
import { createGoogleDocReport, GeneratedDocResult } from '../utils/googleDocsReport';
import { reportError } from '../utils/errorReporting';
import { FarmReportPrintView, FarmReportType } from './FarmReportPrintView';
import { User } from 'firebase/auth';
import {
  FileText,
  Printer,
  ExternalLink,
  Check,
  CheckCircle2,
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
  Download,
  Share2,
  HardDrive
} from 'lucide-react';

interface GoogleDocsReportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GoogleDocsReportModal: React.FC<GoogleDocsReportModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { farmName, animals, harvestYields, animalHarvests, medicalRecords, grazingRotations } = useFarm();

  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const [reportType, setReportType] = useState<FarmReportType>('executive');
  const [activeTab, setActiveTab] = useState<'docs' | 'pdf'>('docs');
  const [isPreviewingPrint, setIsPreviewingPrint] = useState<boolean>(false);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generatedDoc, setGeneratedDoc] = useState<GeneratedDocResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Initialize auth listener
  useEffect(() => {
    if (!isOpen) {
      setIsPreviewingPrint(false);
      setGeneratedDoc(null);
      setErrorMessage(null);
      return;
    }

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

  // If in Print Preview Mode, show full-screen printable document
  if (isPreviewingPrint) {
    return (
      <div className="fixed inset-0 z-[120] overflow-y-auto bg-white">
        <FarmReportPrintView
          reportType={reportType}
          onBack={() => setIsPreviewingPrint(false)}
          operatorName={user?.displayName || farmName + ' Operator'}
        />
      </div>
    );
  }

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setErrorMessage(null);
    try {
      const result = await googleSignIn([
        'https://www.googleapis.com/auth/documents',
        'https://www.googleapis.com/auth/drive.file'
      ]);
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

  const getReportTitle = (type: FarmReportType): string => {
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

  const handleGenerateGoogleDoc = async () => {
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
      reportError(err, 'third_party', 'google_docs_report');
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
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in">
      <div className="bg-[#0e1117] text-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-800 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-[#090b0e] text-white p-5 flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-bold shadow-md shrink-0">
              <FileText className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <span>Farm Reports & Compliance</span>
                <span className="px-2 py-0.5 bg-emerald-500 text-stone-950 text-[10px] font-extrabold uppercase rounded-full">
                  Audit Ready
                </span>
              </h2>
              <p className="text-xs text-stone-400">
                Generate formatted reports for Google Docs or export printable inspection PDFs
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-white hover:bg-stone-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-[#0e1117]">
          
          {/* Output Format Switcher */}
          <div className="grid grid-cols-2 p-1 bg-stone-900 border border-stone-800 rounded-xl gap-1">
            <button
              onClick={() => setActiveTab('docs')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'docs'
                  ? 'bg-emerald-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Google Docs (Cloud)</span>
            </button>
            <button
              onClick={() => setActiveTab('pdf')}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'pdf'
                  ? 'bg-emerald-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-white'
              }`}
            >
              <Printer className="w-4 h-4" />
              <span>Printable PDF (Offline)</span>
            </button>
          </div>

          {/* User Sign-In Banner (Only needed for Google Docs) */}
          {activeTab === 'docs' && (
            <div className="p-3.5 bg-stone-900/80 border border-stone-800 rounded-xl flex items-center justify-between gap-4">
              {user ? (
                <div className="flex items-center gap-3 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-8 h-8 rounded-full border border-emerald-500/40 shrink-0 object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-emerald-500 text-stone-950 font-bold flex items-center justify-center text-xs shrink-0">
                      {user.email?.charAt(0).toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {user.displayName || user.email}
                    </div>
                    <div className="text-[11px] text-emerald-400 truncate flex items-center gap-1">
                      <Check className="w-3 h-3" /> Google Docs connected
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="text-xs font-bold text-white">
                    Connect Google Workspace Account
                  </div>
                  <div className="text-[11px] text-stone-400">
                    Creates collaborative documents saved into your Google Drive.
                  </div>
                </div>
              )}

              {user ? (
                <button
                  onClick={handleLogout}
                  className="px-2.5 py-1 text-xs text-stone-400 hover:text-rose-400 hover:bg-stone-800 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 font-medium"
                >
                  <LogOut className="w-3 h-3" />
                  Sign Out
                </button>
              ) : (
                <button
                  onClick={handleSignIn}
                  disabled={isSigningIn}
                  className="px-3 py-1.5 bg-[#12161f] text-stone-200 hover:bg-stone-800 border border-stone-700 hover:border-emerald-500/50 rounded-lg text-xs font-semibold shadow-xs flex items-center gap-1.5 shrink-0 transition-colors"
                >
                  {isSigningIn ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                  ) : (
                    <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>Sign in with Google</span>
                </button>
              )}
            </div>
          )}

          {activeTab === 'pdf' && (
            <div className="p-3.5 bg-emerald-950/30 border border-emerald-500/30 rounded-xl flex items-center justify-between text-xs text-emerald-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>100% Offline Ready: Formatted for direct printing, thermal printers, and PDF saving.</span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-rose-950/40 border border-rose-500/40 rounded-xl text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Report Selection Section */}
          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 font-mono">
              Select Report Template
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              
              {/* Report 1 */}
              <button
                onClick={() => setReportType('executive')}
                className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'executive'
                    ? 'bg-emerald-950/40 text-white border-emerald-500 shadow-md ring-1 ring-emerald-400'
                    : 'bg-stone-900/60 hover:bg-stone-900 text-stone-300 border-stone-800'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  reportType === 'executive' ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
                }`}>
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Full Executive Summary</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Herd census, sick count, active pastures & annual harvest yields.
                  </div>
                </div>
              </button>

              {/* Report 2 */}
              <button
                onClick={() => setReportType('livestock')}
                className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'livestock'
                    ? 'bg-emerald-950/40 text-white border-emerald-500 shadow-md ring-1 ring-emerald-400'
                    : 'bg-stone-900/60 hover:bg-stone-900 text-stone-300 border-stone-800'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  reportType === 'livestock' ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
                }`}>
                  <Beef className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Livestock Lineage & Registry</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Ear tags, breeds, sex, sire/dam lineage, weights & registration #.
                  </div>
                </div>
              </button>

              {/* Report 3 */}
              <button
                onClick={() => setReportType('medical')}
                className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'medical'
                    ? 'bg-emerald-950/40 text-white border-emerald-500 shadow-md ring-1 ring-emerald-400'
                    : 'bg-stone-900/60 hover:bg-stone-900 text-stone-300 border-stone-800'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  reportType === 'medical' ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
                }`}>
                  <HeartPulse className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Veterinary Medical Log</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Medications, dosages, prescribing vets & withdrawal hold clearance.
                  </div>
                </div>
              </button>

              {/* Report 4 */}
              <button
                onClick={() => setReportType('grazing')}
                className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'grazing'
                    ? 'bg-emerald-950/40 text-white border-emerald-500 shadow-md ring-1 ring-emerald-400'
                    : 'bg-stone-900/60 hover:bg-stone-900 text-stone-300 border-stone-800'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  reportType === 'grazing' ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
                }`}>
                  <Compass className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Rotational Grazing Ledger</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Paddock rotations, head counts, days occupied & rest periods.
                  </div>
                </div>
              </button>

              {/* Report 5 */}
              <button
                onClick={() => setReportType('harvest')}
                className={`p-3 rounded-xl border text-left flex items-start gap-3 transition-all ${
                  reportType === 'harvest'
                    ? 'bg-emerald-950/40 text-white border-emerald-500 shadow-md ring-1 ring-emerald-400'
                    : 'bg-stone-900/60 hover:bg-stone-900 text-stone-300 border-stone-800'
                }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  reportType === 'harvest' ? 'bg-emerald-400 text-stone-950' : 'bg-stone-800 text-stone-300'
                }`}>
                  <Wheat className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Harvest & Wool Fleece Yields</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Field crops, tonnage, round bales & wool micron clip records.
                  </div>
                </div>
              </button>

            </div>
          </div>

          {/* Google Doc Success Card */}
          {generatedDoc && activeTab === 'docs' && (
            <div className="p-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Google Doc Generated Successfully!</span>
                </div>
                <span className="text-[11px] text-stone-400 font-mono">Saved in Google Drive</span>
              </div>

              <div className="text-xs text-stone-200 font-medium bg-black/40 p-2.5 rounded-lg border border-stone-800 truncate font-mono">
                📄 {generatedDoc.title}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={generatedDoc.docUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-stone-950 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open in Google Docs</span>
                </a>

                <a
                  href={generatedDoc.printUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 border border-stone-700 transition-colors"
                >
                  <Printer className="w-3.5 h-3.5 text-stone-400" />
                  <span>Print Document</span>
                </a>

                <button
                  onClick={handleCopyLink}
                  className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-300 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-stone-400" />
                  )}
                  <span>{copiedLink ? 'Copied Link!' : 'Copy Drive Link'}</span>
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-[#090b0e] border-t border-stone-800 flex items-center justify-between shrink-0">
          <div className="text-[11px] text-stone-400 font-mono">
            {activeTab === 'docs' ? 'Collaborative document in Google Drive' : '100% Offline · Compatible with all printers'}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-stone-400 hover:text-stone-200 text-xs font-medium"
            >
              Close
            </button>

            {activeTab === 'docs' ? (
              needsAuth ? (
                <button
                  onClick={handleSignIn}
                  disabled={isSigningIn}
                  className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-stone-950 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition-colors"
                >
                  {isSigningIn ? (
                    <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-stone-950" />
                  )}
                  <span>Sign in to Generate Doc</span>
                </button>
              ) : (
                <button
                  onClick={handleGenerateGoogleDoc}
                  disabled={isGenerating}
                  className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-stone-950 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition-all"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                      <span>Creating Google Doc...</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="w-4 h-4 text-stone-950" />
                      <span>Create Google Doc</span>
                    </>
                  )}
                </button>
              )
            ) : (
              <button
                onClick={() => setIsPreviewingPrint(true)}
                className="px-4 py-2 bg-emerald-400 hover:bg-emerald-300 text-stone-950 rounded-xl text-xs font-bold shadow-md flex items-center gap-2 transition-all"
              >
                <Printer className="w-4 h-4 text-stone-950" />
                <span>Preview & Print PDF</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
