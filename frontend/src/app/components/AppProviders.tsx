'use client';

import React, { useEffect } from 'react';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { StudioProvider } from '../contexts/StudioContext';
import { initTelemetry, identify } from '../lib/telemetry';

const TelemetryIdentity = () => {
  const { user } = useAuth();
  useEffect(() => {
    if (user?.id) identify(user.id, {});
  }, [user?.id]);
  return null;
};

const AppProviders = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    initTelemetry();
  }, []);

  return (
    <AuthProvider>
      <TelemetryIdentity />
      <StudioProvider>{children}</StudioProvider>
    </AuthProvider>
  );
};

export default AppProviders;
