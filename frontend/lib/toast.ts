import toast from "react-hot-toast";

// react-hot-toast 2.6.1 ships "use client" in its bundle, so Toaster can be re-exported
// from this plain module and rendered in the Server Component layout.
export { Toaster } from "react-hot-toast";

/**
 * The only module that imports react-hot-toast (AC-FR-FE-018.7).
 * Pass the id returned by `showLoading` to replace the loading toast with a result.
 */

export interface ToastOptions {
  id?: string;
}

export function showSuccess(message: string, options: ToastOptions = {}): string {
  return toast.success(message, { id: options.id });
}

export function showError(message: string, options: ToastOptions = {}): string {
  return toast.error(message, { id: options.id });
}

export function showLoading(message: string, options: ToastOptions = {}): string {
  return toast.loading(message, { id: options.id });
}

export function dismissToast(id?: string): void {
  toast.dismiss(id);
}
