import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from './Modal';

const HOLD_MS = 1500;

export default function LogoutModal({
  open,
  username,
  busy = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  username?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const holdingRef = useRef(false);
  const timerRef = useRef(0);
  const startRef = useRef(0);
  const doneRef = useRef(false);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const stop = useCallback(() => {
    holdingRef.current = false;
    window.clearInterval(timerRef.current);
    setProgress(0);
  }, []);

  const start = useCallback(() => {
    if (busy || holdingRef.current) return;
    holdingRef.current = true;
    doneRef.current = false;
    startRef.current = performance.now();
    window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      if (!holdingRef.current) return;
      const next = Math.min(1, (performance.now() - startRef.current) / HOLD_MS);
      setProgress(next);
      if (next >= 1) {
        window.clearInterval(timerRef.current);
        holdingRef.current = false;
        if (!doneRef.current) {
          doneRef.current = true;
          onConfirmRef.current();
        }
      }
    }, 30);
  }, [busy]);

  useEffect(() => {
    if (!open) {
      stop();
      setProgress(0);
    }
    return () => {
      holdingRef.current = false;
      window.clearInterval(timerRef.current);
    };
  }, [open, stop]);

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!busy) onCancel();
      }}
      title="Confirm logout"
      eyebrow="Account"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn hold-btn"
            disabled={busy}
            aria-label="Hold to confirm logout"
            onPointerDown={(event) => {
              event.preventDefault();
              start();
            }}
            onPointerUp={stop}
            onPointerLeave={stop}
            onPointerCancel={stop}
            onKeyDown={(event) => {
              if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
                event.preventDefault();
                start();
              }
            }}
            onKeyUp={(event) => {
              if (event.key === ' ' || event.key === 'Enter') stop();
            }}
            onBlur={stop}
            onContextMenu={(event) => event.preventDefault()}
          >
            <span className="hold-fill" style={{ width: `${Math.round(progress * 100)}%` }} aria-hidden="true" />
            <span className="hold-label">
              {busy ? 'Logging out…' : progress > 0 ? 'Keep holding…' : 'Hold to log out'}
            </span>
          </button>
        </>
      }
    >
      <p className="modal-text">
        Are you sure you want to log out{username ? ` of ${username}` : ''}? Press and hold the red button for about
        two seconds to confirm.
      </p>
    </Modal>
  );
}
