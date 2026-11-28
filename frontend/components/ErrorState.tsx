/* Palette: panel bg-red-50 with border-red-300, title text-red-900, message text-red-900. */
import BaseButton from "./shared/BaseButton";

export interface ErrorStateProps {
  message: string;
  title?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

export default function ErrorState({
  message,
  title = "Something went wrong",
  onRetry,
  retryLabel = "Try again",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 rounded-md border border-red-300 bg-red-50 p-6 text-center"
    >
      <p className="text-base font-medium text-red-900">{title}</p>
      <p className="text-sm text-red-900">{message}</p>
      {onRetry ? (
        <div className="mt-2">
          <BaseButton variant="secondary" onClick={onRetry}>
            {retryLabel}
          </BaseButton>
        </div>
      ) : null}
    </div>
  );
}
