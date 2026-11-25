"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "../contexts/AuthContext";
import apiService from "../services/apiService";

const CONSENT_KEY = "pixoshot_legal_consent_v2";
const CONSENT_VERSION = "2026-11-15";
const CONSENT_DOCUMENTS = ["/terms", "/privacy"];
const PUBLIC_PATHS = new Set([
  "/",
  "/terms",
  "/privacy",
  "/pricing",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/tools/amazon-image-checker",
  "/auth/google/callback",
  "/declined",
]);

const LegalConsentGate = ({ children }) => {
  const { user, isAuthenticated, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [isReady, setIsReady] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [hasAcknowledged, setHasAcknowledged] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState("");
  const consentSyncedRef = useRef(false);
  const consentSyncKey = useMemo(
    () => (user?.id ? `${user.id}:${CONSENT_VERSION}` : null),
    [user?.id]
  );
  const isPublicRoute = useMemo(() => PUBLIC_PATHS.has(pathname), [pathname]);
  const canRecordServerConsent = useMemo(() => isAuthenticated && Boolean(user), [isAuthenticated, user]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(CONSENT_KEY);
      if (stored === CONSENT_VERSION) {
        setAccepted(true);
      }
    } catch (error) {
      console.error("Failed to read legal consent:", error);
    } finally {
      setIsReady(true);
    }
  }, []);

  useEffect(() => {
    if (isPublicRoute) {
      setAccepted(true);
    }
  }, [isPublicRoute]);

  useEffect(() => {
    if (!isReady || !canRecordServerConsent || consentSyncedRef.current || !accepted) {
      return;
    }

    const syncConsent = async () => {
      try {
        const response = await apiService.getLegalConsent();
        if (response?.success && response?.consent?.version === CONSENT_VERSION) {
          consentSyncedRef.current = true;
          return;
        }

        const recordResponse = await apiService.recordLegalConsent(CONSENT_VERSION, CONSENT_DOCUMENTS);
        if (recordResponse?.success) {
          consentSyncedRef.current = true;
          return;
        }

        throw new Error(recordResponse?.detail || recordResponse?.message || "Failed to record legal consent");
      } catch (syncError) {
        console.error("Failed to sync legal consent:", syncError);
        consentSyncedRef.current = false;
        setError("We could not verify your acceptance on the server. Please try again.");
        setAccepted(false);
        try {
          window.localStorage.removeItem(CONSENT_KEY);
        } catch (removeError) {
          console.error("Failed to clear local consent after sync error:", removeError);
        }
      }
    };

    syncConsent();
  }, [accepted, canRecordServerConsent, consentSyncKey, isReady]);

  const persistLocalConsent = () => {
    if (!hasAcknowledged) return;

    try {
      window.localStorage.setItem(CONSENT_KEY, CONSENT_VERSION);
      setAccepted(true);
    } catch (error) {
      console.error("Failed to persist legal consent:", error);
    }
  };

  const handleAccept = async () => {
    if (!hasAcknowledged) {
      return;
    }

    setError("");

    if (!canRecordServerConsent) {
      persistLocalConsent();
      return;
    }

    try {
      setIsRecording(true);
      const response = await apiService.recordLegalConsent(CONSENT_VERSION, CONSENT_DOCUMENTS);
      if (!response?.success) {
        throw new Error(response?.detail || response?.message || "Failed to save legal consent");
      }
      persistLocalConsent();
      consentSyncedRef.current = true;
    } catch (recordError) {
      console.error("Failed to record legal consent:", recordError);
      setError("We could not save your acceptance on the server. Please try again.");
      setAccepted(false);
      try {
        window.localStorage.removeItem(CONSENT_KEY);
      } catch (removeError) {
        console.error("Failed to clear legal consent after record error:", removeError);
      }
    } finally {
      setIsRecording(false);
    }
  };

  const handleDecline = async () => {
    try {
      window.localStorage.removeItem(CONSENT_KEY);
    } catch (removeError) {
      console.error("Failed to clear legal consent:", removeError);
    }

    try {
      await signOut();
    } catch (signOutError) {
      console.error("Sign-out failed after decline:", signOutError);
    } finally {
      router.replace("/declined");
    }
  };

  if (isPublicRoute) {
    return children;
  }

  return (
    <>
      {children}
      {isReady && !accepted && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4">
          <div className="w-full max-w-xl rounded-[2rem] border border-slate-200 bg-white p-6 md:p-8 shadow-2xl">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400">
              Before You Continue
            </p>
            <h2 className="mt-3 text-2xl md:text-3xl font-black tracking-tight text-slate-900">
              Review and accept the terms
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Pixoshot uses AI image generation and paid credits. By continuing, you confirm that
              you understand the service terms, privacy policy, and pricing behavior below.
            </p>

            <div className="mt-5 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
              <p>• Credit purchases are non-refundable except where required by law.</p>
              <p>• Image dimensions are based on model presets and may be normalized or resized.</p>
              <p>• The output quality and exact pixel size can vary by model and aspect ratio.</p>
              <p>• You must agree to the Terms of Service and Privacy Policy before using Pixoshot.</p>
            </div>

            <label className="mt-5 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={hasAcknowledged}
                onChange={(e) => setHasAcknowledged(e.target.checked)}
                className="mt-1 rounded border-slate-300 text-slate-900 focus:ring-slate-500"
              />
              <span>
                I have read and agree to the{" "}
                <a href="/terms" className="font-bold underline underline-offset-2">
                  Terms
                </a>{" "}
                and{" "}
                <a href="/privacy" className="font-bold underline underline-offset-2">
                  Privacy Policy
                </a>
                .
              </span>
            </label>

            <button
              onClick={handleAccept}
              disabled={!hasAcknowledged}
              className="mt-6 w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-bold text-white transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isRecording ? "Saving Acceptance..." : "Accept and Continue"}
            </button>

            <button
              onClick={handleDecline}
              className="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition-all hover:bg-slate-50"
            >
              Decline and Exit
            </button>

            {error && (
              <p className="mt-3 text-sm font-medium text-rose-600">
                {error}
              </p>
            )}

            <p className="mt-4 text-[11px] leading-5 text-slate-400">
              We store a server-side consent record with your account, acceptance time, version,
              IP address, and user agent for audit purposes.
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default LegalConsentGate;
