import BaseButton from "./shared/BaseButton";
import BaseModal from "./shared/BaseModal";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "destructive";
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  confirmVariant = "destructive",
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <BaseModal open={open} title={title} onClose={onCancel}>
      <p className="mb-6 text-sm text-slate-900">{message}</p>
      <div className="flex justify-end gap-2">
        <BaseButton variant="secondary" onClick={onCancel} disabled={loading}>
          {cancelLabel}
        </BaseButton>
        <BaseButton variant={confirmVariant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </BaseButton>
      </div>
    </BaseModal>
  );
}
