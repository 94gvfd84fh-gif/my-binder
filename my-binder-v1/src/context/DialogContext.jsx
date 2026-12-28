import { createContext, useCallback, useEffect, useRef, useState } from "react";
import "../components/dialog.css";

// eslint-disable-next-line react-refresh/only-export-components
export const DialogContext = createContext({
  showToast: () => {},
  confirmAction: () => Promise.resolve(false),
});

let nextToastId = 1;

export default function DialogProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const dialogRef = useRef(null);
  const resolverRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = "info", durationMs = 3600) => {
      const id = nextToastId++;
      setToasts((current) => [
        ...current.slice(-2),
        { id, message, type, durationMs, leaving: false },
      ]);
      if (durationMs > 0) {
        const fadeStart = Math.max(durationMs - 500, 0);
        window.setTimeout(() => {
          setToasts((current) =>
            current.map((toast) =>
              toast.id === id ? { ...toast, leaving: true } : toast
            )
          );
        }, fadeStart);
        window.setTimeout(() => {
          dismissToast(id);
        }, durationMs);
      }
    },
    [dismissToast]
  );

  const confirmAction = useCallback(
    ({
      title = "Please confirm",
      message,
      confirmLabel = "Confirm",
      cancelLabel = "Cancel",
      danger = false,
    }) => {
      return new Promise((resolve) => {
        if (resolverRef.current) {
          resolverRef.current(false);
        }
        resolverRef.current = resolve;
        setConfirmState({ title, message, confirmLabel, cancelLabel, danger });
      });
    },
    []
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmState && !dialog.open) {
      dialog.showModal();
    } else if (!confirmState && dialog.open) {
      dialog.close();
    }
  }, [confirmState]);

  function finishConfirm(accepted) {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setConfirmState(null);
    if (resolve) resolve(accepted);
  }

  return (
    <DialogContext.Provider value={{ showToast, confirmAction }}>
      {children}

      {toasts.length > 0 && (
        <div className="beacon-toast-stack" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div
              className={`beacon-toast ${toast.type}${toast.leaving ? " leaving" : ""}`}
              key={toast.id}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(toast.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="beacon-confirm-dialog"
        aria-modal="true"
        onCancel={(event) => {
          event.preventDefault();
          finishConfirm(false);
        }}
      >
        {confirmState && (
          <>
            <h3>{confirmState.title}</h3>
            <p>{confirmState.message}</p>
            <div className="beacon-confirm-actions">
              <button type="button" onClick={() => finishConfirm(false)}>
                {confirmState.cancelLabel}
              </button>
              <button
                type="button"
                className={confirmState.danger ? "confirm-danger" : "confirm-primary"}
                onClick={() => finishConfirm(true)}
              >
                {confirmState.confirmLabel}
              </button>
            </div>
          </>
        )}
      </dialog>
    </DialogContext.Provider>
  );
}
