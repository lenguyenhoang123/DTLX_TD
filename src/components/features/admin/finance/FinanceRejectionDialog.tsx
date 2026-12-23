import { useState } from 'react';
import { toast } from 'sonner';
import { Field, Input } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Button } from '@/components/ui/button';
import { validationDetails } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';

interface Props {
  title: string;
  description?: string;
  pending: boolean;
  onClose: () => void;
  onReject: (reason: string) => Promise<void>;
}

export function FinanceRejectionDialog({ title, description, pending, onClose, onReject }: Props) {
  const [reason, setReason] = useState('');
  const [serverError, setServerError] = useState<string>();
  const trimmedReason = reason.trim();
  const tooLong = Array.from(trimmedReason).length > 300;
  const canSubmit = !pending && trimmedReason.length > 0 && !tooLong;

  async function submit() {
    if (!canSubmit) return;
    setServerError(undefined);
    try {
      await onReject(trimmedReason);
    } catch (error) {
      const message = validationDetails(error).find((detail) => detail.field === 'reason')?.message;
      if (message) {
        setServerError(message);
      } else {
        toast.error(getErrorMessage(error));
      }
    }
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      pending={pending}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <Field
          label="Lý do không duyệt"
          required
          error={tooLong ? 'Lý do không duyệt tối đa 300 ký tự' : serverError}
        >
          <Input
            required
            value={reason}
            disabled={pending}
            onChange={(event) => {
              setReason(event.target.value);
              setServerError(undefined);
            }}
          />
        </Field>
        <div className="mt-4 flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={pending} onClick={onClose}>
            Đóng
          </Button>
          <Button type="submit" variant="destructive" loading={pending} disabled={!canSubmit}>
            Không duyệt
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}
