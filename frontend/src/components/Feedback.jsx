import { useId, useState } from "react";

import { shareWithStaff } from "../utils/share";
import BrushCheck from "./BrushCheck";
import Modal from "./Modal";

export function Loading({ label = "読み込んでいます" }) {
  return (
    <div className="feedback-card" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

export function Empty({ icon = "○", title, description }) {
  return (
    <div className="feedback-card feedback-card--empty">
      <span className="feedback-card__icon" aria-hidden="true">
        {icon}
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ErrorMessage({ message, onRetry }) {
  return (
    <div className="feedback-card feedback-card--error" role="alert">
      <strong>読み込みに失敗しました</strong>
      <p>{message}</p>
      {onRetry && (
        <button className="button button--secondary" onClick={onRetry}>
          もう一度試す
        </button>
      )}
    </div>
  );
}

export function Notice({ type = "success", children }) {
  if (!children) return null;
  return (
    <div className={`notice notice--${type}`} role="status">
      {children}
    </div>
  );
}

function ShareButton({ text }) {
  const [result, setResult] = useState("");

  return (
    <>
      <button
        type="button"
        className="button popup__button"
        onClick={async () => setResult(await shareWithStaff(text))}
      >
        共有する
      </button>
      <span className="popup__share-result" role="status">
        {result}
      </span>
    </>
  );
}

// shareText を渡すと「共有する」ボタンも並べる
export function SuccessPopup({ message, detail, shareText, onClose }) {
  if (!message) return null;

  return (
    <Modal onClose={onClose} label="処理完了">
      <div className="popup-layer">
        <div className="popup popup--success">
          <div className="popup__plate">
            <BrushCheck size={96} />
          </div>

          <h2>{message}</h2>
          {detail && <p>{detail}</p>}

          <div className={shareText ? "popup__actions" : undefined}>
            <button
              type="button"
              className={`button popup__button ${shareText ? "button--secondary" : ""}`}
              onClick={onClose}
              autoFocus
            >
              戻る
            </button>
            {shareText && <ShareButton text={shareText} />}
          </div>
        </div>
      </div>
    </Modal>
  );
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "キャンセル",
  danger = true,
  returnFocus,
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const bodyId = useId();

  return (
    <Modal
      role="alertdialog"
      labelledBy={titleId}
      describedBy={children ? bodyId : undefined}
      returnFocus={returnFocus}
      onClose={onCancel}
    >
      <div className="popup-layer">
        <div className="popup popup--confirm">
          <h2 id={titleId}>{title}</h2>
          {children && (
            <div className="popup__body" id={bodyId}>
              {children}
            </div>
          )}

          <div className="popup__actions">
            <button
              type="button"
              className="button button--secondary popup__button"
              onClick={onCancel}
              data-autofocus
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              className={`button popup__button ${danger ? "button--destructive" : ""}`}
              onClick={onConfirm}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

// action を渡すと「閉じる」と並べた2択になる
export function ErrorPopup({
  title,
  reason,
  note,
  closeLabel = "戻る",
  action,
  returnFocus,
  onClose,
}) {
  const titleId = useId();
  const bodyId = useId();

  return (
    <Modal
      role="alertdialog"
      labelledBy={titleId}
      describedBy={bodyId}
      returnFocus={returnFocus}
      onClose={onClose}
    >
      <div className="popup-layer">
        <div className="popup popup--error">
          <div className="popup__plate">
            {/* 筆書き風の「！」 */}
            <svg aria-hidden="true" width="78" height="78" viewBox="0 0 100 100">
              <path
                fill="currentColor"
                d="M50 12 C59 10 64 17 62 28 C60 41 56 51 54 61 C53 67 47 67 46 61 C43 48 38 35 38 24 C38 16 43 13 50 12Z M49 73 C56 71 61 76 59 83 C57 90 47 91 43 86 C39 80 42 75 49 73Z"
              />
            </svg>
          </div>

          <h2 id={titleId}>{title}</h2>
          <div id={bodyId}>
            <p className="popup__reason">{reason}</p>
            {note && <p className="popup__note">{note}</p>}
          </div>

          <div className={action ? "popup__actions" : undefined}>
            <button
              type="button"
              className={`button popup__button ${action ? "button--secondary" : ""}`}
              onClick={onClose}
              data-autofocus
            >
              {closeLabel}
            </button>
            {action && (
              <button
                type="button"
                className="button button--destructive popup__button"
                onClick={action.onClick}
              >
                {action.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
