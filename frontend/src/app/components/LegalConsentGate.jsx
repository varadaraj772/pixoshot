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
  "/tools/shopify-image-checker",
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
        <div className="fixed inset-0 z-[500] flex items-center justify-center bg-zinc-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
            <h2 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
              Review and accept the terms
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">
              Pixoshot uses AI image generation and paid credits. Confirm that you agree to the service terms and privacy policy below.
            </p>

            <ul className="mt-4 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700">
              <li>- Credit purchases are non-refundable except where required by law.</li>
              <li>- Image dimensions follow model presets and may be normalized or resized.</li>
              <li>- Output quality and exact pixel size vary by model and aspect ratio.</li>
              <li>- You must agree to the Terms of Service and Privacy Policy to continue.</li>
            </ul>

            <label className="mt-4 flex min-h-10 items-start gap-3 rounded-lg border border-zinc-200 bg-white p-4 text-sm text-zinc-800">
              <input
                type="checkbox"
                checked={hasAcknowledged}
                onChange={(e) => setHasAcknowledged(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded-sm border-zinc-300 text-emerald-600"
              />
              <span>
                I have read and agree to the{" "}
                <a href="/terms" className="font-semibold underline underline-offset-2">
                  Terms
                </a>{" "}
                and{" "}
                <a href="/privacy" className="font-semibold underline underline-offset-2">
                  Privacy Policy
                </a>
                .
              </span>
            </label>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                onClick={handleAccept}
                disabled={!hasAcknowledged}
                className="min-h-11 flex-1 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRecording ? "Saving..." : "Accept and Continue"}
              </button>
              <button
                onClick={handleDecline}
                className="min-h-11 rounded-lg border border-red-200 bg-white px-4 text-sm font-semibold text-red-600 transition hover:bg-red-50"
              >
                Decline and Exit
              </button>
            </div>

            {error && (
              <p className="mt-3 text-sm font-medium text-red-600">
                {error}
              </p>
            )}

            <p className="mt-4 text-xs leading-relaxed text-zinc-500">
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
