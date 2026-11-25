'use client';

import React, { useEffect } from 'react';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { StudioProvider } from '../contexts/StudioContext';
import LegalConsentGate from './LegalConsentGate';
import { initTelemetry, identify } from '../lib/telemetry';

const TelemetryIdentity = () => {
  const { user } = useAuth();
  useEffect(() => {
    if (user?.id) identify(user.id, {});
  }, [user?.id]);
  return null;
};

const AppProviders = ({ children }) => {
  useEffect(() => {
    initTelemetry();
  }, []);

  return (
    <AuthProvider>
      <TelemetryIdentity />
      <StudioProvider>
        <LegalConsentGate>{children}</LegalConsentGate>
      </StudioProvider>
    </AuthProvider>
  );
};

export default AppProviders;
