import type { ReactNode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { queryClient } from '@/lib/query-client';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { ChangeReasonDialog } from '@/components/shared/ChangeReasonDialog';
import { VersionConflictDialog } from '@/components/shared/VersionConflictDialog';
import '@/lib/toast-silence';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        {children}
        {/* Hộp dùng chung cho YC-22: nhập lý do (428) và xung đột phiên bản (409). */}
        <ChangeReasonDialog />
        <VersionConflictDialog />
        <Toaster
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{ className: 'ui-toast' }}
        />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
