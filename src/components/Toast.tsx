interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  if (!message) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-pop fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-[#111111] px-5 py-2.5 text-[13px] font-medium text-[#f2f2f2] shadow-xl"
    >
      {message}
    </div>
  );
}
