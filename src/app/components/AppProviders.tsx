'use client';

import React, { useEffect } from 'react';
import { StudioProvider } from '../contexts/StudioContext';
import { initTelemetry } from '../lib/telemetry';

const AppProviders = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    initTelemetry();
  }, []);

  return <StudioProvider>{children}</StudioProvider>;
};

export default AppProviders;
