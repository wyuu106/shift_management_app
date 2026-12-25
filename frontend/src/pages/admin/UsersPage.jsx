import { useCallback, useEffect, useState } from "react";

import PageHeader from "../../components/PageHeader";
import BackButton from "../../components/BackButton";
import {
  ConfirmDialog,
  Empty,
  ErrorMessage,
  ErrorPopup,
  Loading,
  Notice,
} from "../../components/Feedback";
import { api } from "../../utils/api";
import { getErrorMessage, getRetryHint } from "../../utils/error";

import "./admin.css";

function UsersPage() {
  const [users, setUsers] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [failure, setFailure] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await api.get("/users");

      setUsers(response.data);
      setStatus("ready");
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const remove = async ({ user, opener }) => {
    setTarget(null);
    if (deletingId !== null) return;
    setMessage("");

    try {
      setDeletingId(user.id);
      await api.delete(`/user/${encodeURIComponent(user.id)}`);

      setUsers((currentUsers) =>
        currentUsers.filter((item) => item.id !== user.id),
      );
      setMessage(`${user.name}さんを削除しました`);
    } catch (deleteError) {
      const reopen = "スタッフの一覧を開き直してください。";
      // 404は削除済みの可能性があるので、一覧の確認を案内する
      const hint =
        deleteError.response?.status === 404
          ? reopen
          : getRetryHint(deleteError, reopen);

      setFailure({
        title: `${user.name}さんを削除できませんでした`,
        reason: getErrorMessage(deleteError),
        hint,
        opener,
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="スタッフ管理"
        action={<BackButton to="/admin/others" />}
      />

      {message && <Notice>{message}</Notice>}

      {status === "loading" && <Loading />}

      {status === "error" && <ErrorMessage message={error} onRetry={load} />}

      {status === "ready" &&
        (users.length === 0 ? (
          <Empty title="スタッフがいません" />
        ) : (
          <div className="user-list card">
            {users.map((user) => (
              <div className="user-row" key={user.id}>
                <span className="avatar">{user.name.slice(0, 1)}</span>

                <div>
                  <strong>{user.name}</strong>
                  <small>ID: {user.id}</small>
                </div>

                <span
                  className={`badge ${
                    user.role === "admin" ? "badge--primary" : ""
                  }`}
                >
                  {user.role === "admin" ? "管理者" : "スタッフ"}
                </span>

                {user.role !== "admin" && (
                  <button
                    className="button button--danger button--small"
                    onClick={(event) =>
                      setTarget({ user, opener: event.currentTarget })
                    }
                    disabled={deletingId !== null}
                  >
                    削除
                  </button>
                )}
              </div>
            ))}
          </div>
        ))}

      {target && (
        <ConfirmDialog
          title={`${target.user.name}さんを削除しますか？`}
          confirmLabel="削除する"
          returnFocus={target.opener}
          onCancel={() => setTarget(null)}
          onConfirm={() => remove(target)}
        >
          <p>{target.user.name}さんのシフト希望と確定シフトも削除されます。</p>
        </ConfirmDialog>
      )}

      {failure && (
        <ErrorPopup
          title={failure.title}
          reason={failure.reason}
          note={failure.hint}
          returnFocus={failure.opener}
          onClose={() => setFailure(null)}
        />
      )}
    </div>
  );
}

export default UsersPage;
