import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Shield, AlertCircle, CheckCircle2, XCircle, MapPin, User, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { giveLocationConsent, revokeLocationConsent, getLocationConsent } from '../../utils/locationApi';
import { liveTrackingService } from '../../services/liveTrackingService';

interface LocationConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConsentGiven: () => void;
}

const CONSENT_VERSION = '1.0';

export default function LocationConsentModal({ isOpen, onClose, onConsentGiven }: LocationConsentModalProps) {
  const [loading, setLoading] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [consent, setConsent] = useState<{
    given: boolean;
    givenAt?: string | null;
    version?: string;
  }>({ given: false });
  const [showDetails, setShowDetails] = useState(false);

  const fetchConsent = async () => {
    try {
      const response = await getLocationConsent();
      setConsent(response.consent || { given: false });
    } catch (error) {
      console.error('Failed to fetch consent:', error);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchConsent();
    }
  }, [isOpen]);

  const handleGiveConsent = async () => {
    setLoading(true);
    try {
      await giveLocationConsent(CONSENT_VERSION);
      onConsentGiven();
      onClose();
    } catch (error: any) {
      console.error('Failed to give consent:', error);
      alert(error?.response?.data?.message || 'Failed to give consent. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeConsent = async () => {
    if (!confirm('Are you sure you want to revoke location consent? This will stop all location tracking.')) {
      return;
    }

    setRevoking(true);
    try {
      await revokeLocationConsent();
      // The live tracking service will be stopped by the backend
      liveTrackingService.stopAll('consent_revoked');
    } catch (error: any) {
      console.error('Failed to revoke consent:', error);
      alert(error?.response?.data?.message || 'Failed to revoke consent. Please try again.');
    } finally {
      setRevoking(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-gray-100 p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
              <Shield className="h-5 w-5 text-blue-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">Location Tracking Consent</h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            disabled={loading || revoking}
          >
            <XCircle className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {!consent.given ? (
            // Consent request view
            <>
              <div className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-100">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100">
                  <AlertCircle className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-amber-800">Location Consent Required</p>
                  <p className="mt-0.5 text-sm text-amber-700">
                    This application needs your permission to access your location for attendance tracking and workplace safety.
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm text-gray-600">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                  <div>
                    <p className="font-medium text-gray-900">What data is collected</p>
                    <p>Your GPS coordinates (latitude/longitude), accuracy, and timestamp when you punch in/out or during work hours.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Shield className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                  <div>
                    <p className="font-medium text-gray-900">How it's used</p>
                    <p>To verify attendance, calculate working hours, ensure workplace safety, and enable admin to monitor field employees.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <User className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                  <div>
                    <p className="font-medium text-gray-900">Your rights</p>
                    <p>You can revoke consent at any time from Settings. Location tracking will stop immediately. Data is stored securely and not shared with third parties.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Settings className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                  <div>
                    <p className="font-medium text-gray-900">Control</p>
                    <p>Tracking only runs when you're punched in or logged in. You can pause tracking by revoking consent below.</p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg bg-gray-50 p-4">
                <p className="text-xs text-gray-500">
                  <strong>Consent Version:</strong> {CONSENT_VERSION} • By clicking "Allow Location Access", you agree to the collection and use of your location data as described above. This consent is stored with a timestamp and your IP address for audit purposes.
                </p>
              </div>

              <Button
                onClick={handleGiveConsent}
                disabled={loading}
                className="w-full h-11 bg-blue-600 text-white hover:bg-blue-700"
              >
                {loading ? 'Allowing...' : 'Allow Location Access'}
              </Button>

              <Button
                variant="outline"
                onClick={onClose}
                disabled={loading}
                className="w-full h-10"
              >
                Not Now
              </Button>
            </>
          ) : (
            // Consent given view - show details and revoke option
            <>
              <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-100">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-emerald-800">Consent Given</p>
                  <p className="mt-0.5 text-sm text-emerald-700">
                    Location tracking is active. You can revoke consent at any time.
                  </p>
                </div>
              </div>

              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex justify-between">
                  <span className="text-gray-500">Status</span>
                  <span className="font-medium text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Active
                  </span>
                </div>
                {consent.givenAt && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Given On</span>
                    <span className="font-medium text-gray-900">
                      {new Date(consent.givenAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
                {consent.version && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Version</span>
                    <span className="font-medium text-gray-900">{consent.version}</span>
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                onClick={handleRevokeConsent}
                disabled={revoking}
                className="w-full h-11 text-rose-600 border-rose-200 hover:bg-rose-50"
              >
                {revoking ? 'Revoking...' : 'Revoke Consent'}
              </Button>

              <Button
                variant="outline"
                onClick={onClose}
                disabled={revoking}
                className="w-full h-10"
              >
                Close
              </Button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}