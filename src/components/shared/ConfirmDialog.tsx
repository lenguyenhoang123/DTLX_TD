import * as Dialog from '@radix-ui/react-dialog';
import { useRef } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => void;
  pending?: boolean;
  className?: string;
  confirmLabel?: string;
  tone?: 'default' | 'success' | 'warning' | 'destructive';
  children?: React.ReactNode;
}
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
  pending,
  className,
  confirmLabel = 'Xác nhận',
  tone = 'default',
  children,
}: Props) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const Icon =
    tone === 'destructive' ? ShieldAlert : tone === 'warning' ? AlertTriangle : CheckCircle2;
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="ui-overlay fixed inset-0 z-40" />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            cancelRef.current?.focus();
          }}
          onEscapeKeyDown={(e) => {
            if (pending) e.preventDefault();
          }}
          onInteractOutside={(e) => e.preventDefault()}
          aria-busy={pending || undefined}
          className={cn(
            'ops-record-dialog ui-modal ui-confirm fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-card p-6 shadow-xl',
            className,
          )}
        >
          <span className="ui-confirm-icon" data-tone={tone}>
            <Icon size={24} aria-hidden="true" />
          </span>
          <Dialog.Title className="mt-4 text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">
            {description}
          </Dialog.Description>
          {children && <div className="mt-3">{children}</div>}
          <div className="ui-confirm-actions mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button ref={cancelRef} variant="outline" disabled={pending}>
                Quay lại
              </Button>
            </Dialog.Close>
            <Button
              variant={tone}
              loading={pending}
              onClick={() => {
                if (!pending) onConfirm();
              }}
            >
              {pending ? 'Đang xử lý...' : confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}