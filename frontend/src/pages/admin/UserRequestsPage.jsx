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

function UserRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [failure, setFailure] = useState(null);

  const load = useCallback(async () => {
    try {
      const response = await api.get("/requests");

      setRequests(response.data);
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

  const processRequest = async (request, shouldApprove, opener) => {
    if (processingId !== null) return;
    setMessage("");

    try {
      setProcessingId(request.id);
      if (shouldApprove) {
        await api.post(`/approve/request/${request.id}`);
      } else {
        await api.put(`/reject/request/${request.id}`);
      }

      setRequests((currentRequests) =>
        currentRequests.filter((item) => item.id !== request.id),
      );
      setMessage(
        `${request.name}さんの申請を${shouldApprove ? "承認" : "却下"}しました`,
      );
    } catch (processError) {
      const reason = getErrorMessage(processError);
      const reopen = "申請の一覧を開き直してください。";
      let hint = getRetryHint(processError, reopen);
      // 重複は未処理のまま残る。処理済みなどの場合は一覧で確認してもらう
      if (!hint) {
        hint = reason.includes("使われています")
          ? "申請は未処理のまま残っています。"
          : reopen;
      }

      setFailure({
        title: `${request.name}さんの申請を${shouldApprove ? "承認" : "却下"}できませんでした`,
        reason,
        hint,
        opener,
      });
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="登録申請"
        description="新しく届いたスタッフのアカウント申請を確認できます。"
        action={<BackButton to="/admin/others" />}
      />

      {message && <Notice>{message}</Notice>}

      {status === "loading" && <Loading />}

      {status === "error" && <ErrorMessage message={error} onRetry={load} />}

      {status === "ready" &&
        (requests.length === 0 ? (
          <Empty
            icon="✓"
            title="未処理の申請はありません"
          />
        ) : (
          <div className="approval-list">
            {requests.map((request) => (
              <article className="approval-card card" key={request.id}>
                <span className="avatar">{request.name.slice(0, 1)}</span>

                <div>
                  <strong>{request.name}</strong>
                  <small>申請ID #{request.id}</small>
                </div>

                <div className="approval-card__actions">
                  <button
                    className="button button--secondary button--small"
                    onClick={(event) =>
                      setRejecting({ request, opener: event.currentTarget })
                    }
                    disabled={processingId !== null}
                  >
                    却下
                  </button>

                  <button
                    className="button button--small"
                    onClick={(event) =>
                      processRequest(request, true, event.currentTarget)
                    }
                    disabled={processingId !== null}
                  >
                    承認
                  </button>
                </div>
              </article>
            ))}
          </div>
        ))}

      {rejecting && (
        <ConfirmDialog
          title={`${rejecting.request.name}さんの申請を却下しますか？`}
          confirmLabel="却下する"
          returnFocus={rejecting.opener}
          onCancel={() => setRejecting(null)}
          onConfirm={() => {
            setRejecting(null);
            processRequest(rejecting.request, false, rejecting.opener);
          }}
        />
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

export default UserRequestsPage;
