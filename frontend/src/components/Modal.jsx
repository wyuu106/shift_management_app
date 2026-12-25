import { useEffect, useRef } from "react";

function Modal({
  children,
  onClose,
  label,
  labelledBy,
  describedBy,
  role,
  returnFocus,
}) {
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(returnFocus);

  useEffect(() => {
    const dialog = dialogRef.current;
    // 開く前に処理中で無効になったボタンは、呼び出し側が戻り先を渡す
    const previousFocus = returnFocusRef.current || document.activeElement;
    dialog.showModal();
    // 低い画面で見出しや警告が流れないように、スクロールはさせない
    dialog.querySelector("[data-autofocus]")?.focus({ preventScroll: true });
    return () => {
      dialog.close();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="app-modal"
      role={role}
      aria-describedby={describedBy}
      aria-label={label}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = [...dialogRef.current.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])',
        )].filter((element) => !element.matches(":disabled") && element.getClientRects().length);
        const first = controls[0];
        const last = controls.at(-1);
        if (!first) {
          event.preventDefault();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }}
    >
      {children}
    </dialog>
  );
}

export default Modal;
