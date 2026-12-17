import React from 'react';
import { Toaster as HotToaster } from 'react-hot-toast';

export default function Toaster() {
  return (
    <HotToaster
      position="top-right"
      gutter={10}
      toastOptions={{
        duration: 4000,
        style: {
          background: '#ffffff',
          color: '#0f172a',
          border: '1px solid #e2e8f0',
          borderRadius: '0.75rem',
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
          padding: '12px 16px',
          fontSize: '0.875rem',
          fontWeight: 500,
        },
        success: {
          duration: 3000,
          style: {
            background: '#ffffff',
            color: '#047857',
            border: '1px solid #a7f3d0',
            borderRadius: '0.75rem',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
            padding: '12px 16px',
            fontSize: '0.875rem',
            fontWeight: 500,
          },
          iconTheme: {
            primary: '#10b981',
            secondary: '#ffffff',
          },
        },
        error: {
          duration: 5000,
          style: {
            background: '#ffffff',
            color: '#b91c1c',
            border: '1px solid #fecaca',
            borderRadius: '0.75rem',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
            padding: '12px 16px',
            fontSize: '0.875rem',
            fontWeight: 500,
          },
          iconTheme: {
            primary: '#ef4444',
            secondary: '#ffffff',
          },
        },
      }}
    />
  );
}
