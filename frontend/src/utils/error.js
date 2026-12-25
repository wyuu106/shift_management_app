export const getErrorMessage = (error) => {
  if (error?.response) {
    const detail = error.response.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      const messages = detail.map((item) => item?.msg).filter((msg) => typeof msg === "string");
      return messages.join("\n") || "入力内容を確認してください";
    }
    if (typeof detail?.message === "string") return detail.message;
    return "サーバーエラー";
  }

  if (error?.request) {
    return "サーバーに接続できません";
  }

  return "エラーが発生しました";
};

// 通信やサーバー側の失敗だけ次の行動を案内する。入力側の理由(4xx)には付けない
export const getRetryHint = (error, action) => {
  if (error?.response) {
    return error.response.status >= 500 ? `時間をおいて、${action}` : "";
  }
  return error?.request ? `電波を確認して、${action}` : "";
};
