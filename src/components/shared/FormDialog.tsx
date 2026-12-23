import type { ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  pending?: boolean;
  footer?: ReactNode;
  validationSummary?: string;
  /** Dialog width override (default max-w-3xl). */
  className?: string;
  /** Overlay class override, e.g. a higher z-index for stacked dialogs. */
  overlayClassName?: string;
  /** Override initial focus (e.g. focus the main input instead of the close button). */
  onOpenAutoFocus?: (event: Event) => void;
}

/** Modal form dialog matching the existing ops-record-dialog chrome. */
export function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
  overlayClassName,
  onOpenAutoFocus,
  pending,
  footer,
  validationSummary,
}: Props) {
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!pending) onOpenChange(value);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={cn('ui-overlay fixed inset-0 z-40', overlayClassName)} />
        <Dialog.Content
          aria-busy={pending || undefined}
          onOpenAutoFocus={onOpenAutoFocus}
          onEscapeKeyDown={(e) => {
            if (pending) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (pending) e.preventDefault();
          }}
          className={cn(
            'ops-record-dialog ui-modal ui-v4-form fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl bg-card shadow-xl',
            className,
          )}
          {...(!description ? { 'aria-describedby': undefined } : {})}
        >
          <div className="ops-dialog-head">
            <div>
              <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Đóng biểu mẫu"
                disabled={pending}
                className="ui-dialog-close"
              >
                <X size={19} />
              </button>
            </Dialog.Close>
          </div>
          <div className="ops-dialog-body">{children}</div>
          {(footer || validationSummary) && (
            <div className="ui-form-footer">
              {validationSummary && (
                <p role="status" className="ui-validation-summary">
                  {validationSummary}
                </p>
              )}
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
