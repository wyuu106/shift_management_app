import { createElement, useEffect } from "react";
import { useBlocker } from "react-router-dom";

import { ConfirmDialog } from "../components/Feedback";

// 戻り値の確認ポップアップは、無効化される fieldset の外に置く
function useUnsavedChanges(hasUnsavedChanges) {
  const blocker = useBlocker(hasUnsavedChanges);

  // 確認中に保存が成功したら、移動せず画面に留まる
  useEffect(() => {
    if (blocker.state === "blocked" && !hasUnsavedChanges) {
      blocker.reset();
    }
  }, [blocker, hasUnsavedChanges]);

  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (!hasUnsavedChanges) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  if (blocker.state !== "blocked" || !hasUnsavedChanges) {
    return null;
  }

  return createElement(
    ConfirmDialog,
    {
      title: "画面を切り替えますか？",
      cancelLabel: "編集を続ける",
      confirmLabel: "破棄して移動",
      onCancel: () => blocker.reset(),
      onConfirm: () => blocker.proceed(),
    },
    createElement("p", null, "編集中の内容は破棄されます。"),
  );
}

export default useUnsavedChanges;
