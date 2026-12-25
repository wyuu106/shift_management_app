import { useState } from "react";

import { ConfirmDialog } from "./Feedback";

function ConflictReload({ onReload }) {
  const [opener, setOpener] = useState(null);

  return (
    <>
      <button
        type="button"
        className="button button--secondary"
        onClick={(event) => setOpener(event.currentTarget)}
      >
        最新のデータを読み込む
      </button>
      {opener && (
        <ConfirmDialog
          title="最新のデータを読み込みますか？"
          cancelLabel="編集を続ける"
          confirmLabel="破棄して読み込む"
          returnFocus={opener}
          onCancel={() => setOpener(null)}
          onConfirm={() => {
            setOpener(null);
            onReload();
          }}
        >
          <p>編集中の内容は破棄されます。</p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default ConflictReload;
