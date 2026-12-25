import { formatDate } from "./date";

export const periodLabel = ({ name, start, end }) =>
  name || `${formatDate(start, "M月d日")}〜${formatDate(end, "M月d日")}`;

// 共有メニューを開く。使えない端末ではコピーし、画面に出す結果の文を返す
export const shareWithStaff = async (message) => {
  // URLを別に渡すと案内文を落とすアプリがあるため、1つの文にまとめる
  const text = `${message}\n${window.location.origin}/staff/shifts`;

  if (navigator.share) {
    try {
      await navigator.share({ text });
      return "";
    } catch (error) {
      // 共有をやめたときと、共有メニューが既に開いているとき
      if (["AbortError", "InvalidStateError"].includes(error.name)) return "";
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    return "案内文をコピーしました";
  } catch {
    return "共有できませんでした";
  }
};
