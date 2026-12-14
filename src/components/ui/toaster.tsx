/**
 * Legacy shadcn `Toaster` entry point.
 *
 * The application renders all toasts with react-hot-toast; the single toast
 * host is mounted in `src/components/common/Toaster.tsx` (rendered by
 * `Layout`). This component intentionally renders nothing so that mounting
 * it anywhere cannot create a duplicate toast host.
 */
export function Toaster() {
  return null;
}
