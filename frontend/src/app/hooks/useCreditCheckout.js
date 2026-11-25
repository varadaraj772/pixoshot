'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import apiService from '../services/apiService';
import { track } from '../lib/telemetry';

const RAZORPAY_SCRIPT_ID = 'razorpay-checkout-js';
const PENDING_ORDERS_KEY = 'pixoshot_pending_orders';
const MAX_PENDING_ORDERS = 25;

const waitForRazorpay = (timeoutMs = 15000) => new Promise((resolve, reject) => {
  if (typeof window === 'undefined') {
    reject(new Error('Checkout is only available in the browser'));
    return;
  }
  if (window.Razorpay) {
    resolve();
    return;
  }

  const existing = document.getElementById(RAZORPAY_SCRIPT_ID);
  if (existing) {
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (window.Razorpay) {
        window.clearInterval(timer);
        resolve();
      } else if (Date.now() - started > timeoutMs) {
        window.clearInterval(timer);
        reject(new Error('Timed out waiting for checkout'));
      }
    }, 100);
    return;
  }

  const script = document.createElement('script');
  script.id = RAZORPAY_SCRIPT_ID;
  script.src = 'https://checkout.razorpay.com/v1/checkout.js';
  script.async = true;
  script.onload = () => resolve();
  script.onerror = () => reject(new Error('Failed to load checkout'));
  document.body.appendChild(script);
});

export const useCreditCheckout = () => {
  const { user, userData, refreshUserData } = useAuth();
  const [activePackId, setActivePackId] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [pendingPurchaseCount, setPendingPurchaseCount] = useState(0);
  const autoRestoreAttempted = useRef(false);

  const readPendingOrders = useCallback(() => {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(localStorage.getItem(PENDING_ORDERS_KEY) || '[]');
      return Array.isArray(parsed)
        ? parsed.filter((value) => typeof value === 'string').slice(-MAX_PENDING_ORDERS)
        : [];
    } catch {
      return [];
    }
  }, []);

  const writePendingOrders = useCallback((ids) => {
    if (typeof window === 'undefined') return;
    const unique = [...new Set(ids.filter(Boolean))].slice(-MAX_PENDING_ORDERS);
    localStorage.setItem(PENDING_ORDERS_KEY, JSON.stringify(unique));
    setPendingPurchaseCount(unique.length);
  }, []);

  const addPendingOrder = useCallback((orderId) => {
    if (!orderId) return;
    writePendingOrders([...readPendingOrders(), orderId]);
  }, [readPendingOrders, writePendingOrders]);

  const removePendingOrder = useCallback((orderId) => {
    if (!orderId) return;
    writePendingOrders(readPendingOrders().filter((id) => id !== orderId));
  }, [readPendingOrders, writePendingOrders]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (document.getElementById(RAZORPAY_SCRIPT_ID)) return;
    const script = document.createElement('script');
    script.id = RAZORPAY_SCRIPT_ID;
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    setPendingPurchaseCount(readPendingOrders().length);
  }, [readPendingOrders]);

  const restorePurchases = useCallback(async () => {
    if (!user) {
      setStatusMessage('Sign in first, then restore your purchase.');
      return { success: false };
    }
    const orderIds = readPendingOrders();
    if (orderIds.length === 0) {
      setStatusMessage('No pending purchases to restore.');
      return { success: true, restored: 0 };
    }

    setIsRestoring(true);
    track('purchase_restore_started', { orders: orderIds.length });
    try {
      const result = await apiService.restoreCreditPurchases(orderIds);
      if (!result.success) {
        throw new Error(result.detail || result.message || 'Could not restore purchase');
      }

      writePendingOrders(result.stillPending || []);
      if (result.restored > 0) {
        await refreshUserData();
        setStatusMessage(
          `Restored ${result.creditsRestored} credits from ${result.restored} purchase(s).`
        );
        track('purchase_restored', {
          restored: result.restored,
          credits: result.creditsRestored,
        });
      } else {
        setStatusMessage(
          'No paid purchase found yet. Credits appear automatically once payment is confirmed — try again shortly.'
        );
      }
      return result;
    } catch (error) {
      console.error('Restore failed:', error);
      setStatusMessage(error.message || 'Could not restore purchase');
      track('purchase_restore_failed', {});
      return { success: false };
    } finally {
      setIsRestoring(false);
    }
  }, [refreshUserData, readPendingOrders, user, writePendingOrders]);

  // If a checkout was interrupted, quietly restore it once after sign-in.
  useEffect(() => {
    if (!user || autoRestoreAttempted.current) return;
    if (readPendingOrders().length === 0) return;
    autoRestoreAttempted.current = true;
    restorePurchases();
  }, [readPendingOrders, restorePurchases, user]);

  const buyCredits = useCallback(async (packId) => {
    try {
      setActivePackId(packId);
      setStatusMessage('Opening secure checkout…');
      track('checkout_started', { pack_id: packId });
      const response = await apiService.createCreditCheckout(packId);
      if (!response.success || !response.order_id || !response.key_id) {
        throw new Error(response.detail || response.message || 'Could not start checkout');
      }

      addPendingOrder(response.order_id);
      await waitForRazorpay();
      const customerName = response.customer?.name || userData?.name || user?.displayName || 'Pixoshot User';
      const customerEmail = response.customer?.email || userData?.email || user?.email || '';

      const checkout = new window.Razorpay({
        key: response.key_id,
        amount: response.amount,
        currency: response.currency || 'USD',
        name: response.name || 'Pixoshot',
        description: response.description || 'Credit purchase',
        order_id: response.order_id,
        prefill: { name: customerName, email: customerEmail },
        notes: response.notes || {},
        theme: { color: '#0f172a' },
        handler: async (razorpayResponse) => {
          try {
            setStatusMessage('Verifying payment…');
            const verified = await apiService.verifyCreditCheckout(
              razorpayResponse.razorpay_order_id,
              razorpayResponse.razorpay_payment_id,
              razorpayResponse.razorpay_signature
            );
            if (verified.success) {
              removePendingOrder(razorpayResponse.razorpay_order_id || response.order_id);
              await refreshUserData();
              setStatusMessage('Payment successful. Credits added.');
              track('checkout_succeeded', {
                pack_id: packId,
                credits: verified.credits || 0,
              });
            } else {
              setStatusMessage(verified.detail || verified.message || 'Payment verification failed.');
              track('checkout_verification_failed', { pack_id: packId });
            }
          } catch (error) {
            console.error('Payment verification failed:', error);
            setStatusMessage(
              'Payment was processed, but confirmation is pending. Use Restore purchase in a moment — you will not be charged twice.'
            );
            track('checkout_handler_error', { pack_id: packId });
          }
        },
      });

      if (typeof checkout.on === 'function') {
        checkout.on('payment.failed', () => {
          removePendingOrder(response.order_id);
          setStatusMessage('Payment was not completed. You can try again.');
          track('checkout_payment_failed', { pack_id: packId });
        });
      }

      checkout.open();
    } catch (error) {
      console.error('Checkout failed:', error);
      setStatusMessage(error.message || 'Could not start checkout');
      track('checkout_failed', { pack_id: packId });
    } finally {
      setActivePackId(null);
    }
  }, [addPendingOrder, refreshUserData, removePendingOrder, user, userData]);

  return {
    buyCredits,
    restorePurchases,
    activePackId,
    statusMessage,
    isRestoring,
    pendingPurchaseCount,
    isProcessing: Boolean(activePackId),
  };
};
