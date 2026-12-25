import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { eachDayOfInterval, getDay, parseISO } from "date-fns";
import BrushCheck from "../../components/BrushCheck";
import Icon from "../../components/Icon";
import PageHeader from "../../components/PageHeader";
import {
  Empty,
  ErrorMessage,
  Loading,
  Notice,
  SuccessPopup,
} from "../../components/Feedback";
import { api } from "../../utils/api";
import { dateKey, formatDate } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import { useSearchParams } from "react-router-dom";
import PeriodSelector from "../../components/PeriodSelector";
import ConflictReload from "../../components/ConflictReload";
import "./staff.css";

const WEEKEND_CLASSES = {
  0: "request-day__sunday",
  6: "request-day__saturday",
};

function ShiftRequestPage() {
  const loadRequest = useRef(0);
  const [searchParams] = useSearchParams();
  const periodId = searchParams.get("period_id");
  const [periods, setPeriods] = useState([]);
  const [period, setPeriod] = useState(null);
  const [requests, setRequests] = useState({});
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [version, setVersion] = useState(0);
  const [conflict, setConflict] = useState(false);
  const [openRemarks, setOpenRemarks] = useState(new Set());

  useUnsavedChanges(hasUnsavedChanges);

  const load = useCallback(async () => {
    const requestId = ++loadRequest.current;
    setStatus("loading");
    setError("");
    try {
      const listRes = await api.get("/periods");
      if (requestId !== loadRequest.current) return;
      setPeriods(listRes.data);
      const selected = await api.get("/period", {
        params: { period_id: periodId, latest: true },
      });
      if (requestId !== loadRequest.current) return;
      const [periodRes, requestRes] = await Promise.all([
        Promise.resolve(selected),
        api.get("/user/shift/requests", { params: { period_id: selected.data.id } }),
      ]);
      if (requestId !== loadRequest.current) return;
      setPeriod(periodRes.data);
      setVersion(requestRes.data.version);
      setConflict(false);
      setRequests(
        Object.fromEntries(
          requestRes.data.shift_dates.map((item) => [
            dateKey(item.shift_date),
            { selected: true, remark: item.remark || "" },
          ]),
        ),
      );
      // 登録済みの備考は見落とさないよう最初から開いておく
      setOpenRemarks(
        new Set(
          requestRes.data.shift_dates
            .filter((item) => item.remark)
            .map((item) => dateKey(item.shift_date)),
        ),
      );
      setStatus("ready");
      setHasUnsavedChanges(false);
    } catch (err) {
      if (requestId !== loadRequest.current) return;
      setPeriod(null);
      setError(getErrorMessage(err));
      setStatus(err.response?.status === 404 ? "empty" : "error");
    }
  }, [periodId]);
  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => {
      window.clearTimeout(timer);
      loadRequest.current += 1;
    };
  }, [load]);

  const businessDates = useMemo(() => {
    if (!period) return [];
    const allowed = new Set(period.business_dates.map(dateKey));
    return eachDayOfInterval({
      start: parseISO(period.start),
      end: parseISO(period.end),
    })
      .map(dateKey)
      .filter((key) => allowed.has(key));
  }, [period]);

  const update = (key, changes) => {
    setHasUnsavedChanges(true);

    setRequests((current) => ({
      ...current,
      [key]: { selected: false, remark: "", ...current[key], ...changes },
    }));
  };

  const toggleRemark = (key) => {
    setOpenRemarks((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const submit = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const payload = businessDates
        .filter((key) => requests[key]?.selected)
        .map((key) => ({
          shift_date: key,
          remark: requests[key]?.remark.trim() || null,
        }));
      const res = await api.put("/shift/request", payload, {
        params: { period_id: period.id, expected_version: version },
      });
      setVersion(res.data.version);
      setHasUnsavedChanges(false);
      setMessage(res.data.message || "シフト希望を登録しました");
    } catch (err) {
      setError(getErrorMessage(err));
      setConflict(err.response?.status === 409);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page page--ink">
      <fieldset className="edit-controls" disabled={saving}>
        <PageHeader ink title="シフト希望">
          <PeriodSelector
            periods={periods}
            period={period}
            loading={status === "loading"}
            disabled={saving || status === "loading"}
          />
        </PageHeader>
        <SuccessPopup
          message={message}
          onClose={() => setMessage("")}
        />
        {error && status === "ready" && <Notice type="error">{error}</Notice>}
        {conflict && <ConflictReload onReload={load} />}
        {status === "loading" && <Loading label="登録期間を読み込んでいます" />}
        {status === "empty" && (
          <Empty
            icon="休"
            title="受付中の期間がありません"
            description="管理者が期間を設定すると、ここに表示されます。"
          />
        )}
        {status === "error" && <ErrorMessage message={error} onRetry={load} />}
        {status === "ready" && (
          <>
            <div className="request-list">
              {businessDates.map((key) => {
                const selected = Boolean(requests[key]?.selected);
                const remarkOpen = selected && openRemarks.has(key);
                const remark = requests[key]?.remark || "";
                const preview = selected && !remarkOpen ? remark : "";
                const weekday = getDay(parseISO(key));
                return (
                  <article
                    className={`request-day ${selected ? "request-day--selected" : ""}`}
                    key={key}
                  >
                    <div className="request-day__row">
                      <button
                        className="request-day__toggle"
                        onClick={() => update(key, { selected: !selected })}
                        aria-pressed={selected}
                        aria-label={formatDate(key)}
                        aria-describedby={preview ? `remark-${key}` : undefined}
                      >
                        <span className="request-day__check">
                          {selected && <BrushCheck size={28} />}
                        </span>
                        <span className="request-day__date">
                          {formatDate(key, "M月d日")}
                          <small className={WEEKEND_CLASSES[weekday]}>
                            {formatDate(key, "（E）")}
                          </small>
                        </span>
                      </button>
                      {selected && (
                        <button
                          className={`request-day__remark-toggle ${remarkOpen ? "request-day__remark-toggle--open" : ""}`}
                          onClick={() => toggleRemark(key)}
                          aria-expanded={remarkOpen}
                          aria-label={`${formatDate(key)}の備考を${remarkOpen ? "閉じる" : "開く"}`}
                        >
                          {preview && (
                            <span
                              className="request-day__preview"
                              id={`remark-${key}`}
                            >
                              {preview}
                            </span>
                          )}
                          <Icon name="chevron" size={18} />
                        </button>
                      )}
                    </div>
                    {remarkOpen && (
                      <input
                        className="input"
                        aria-label={`${formatDate(key)}の備考`}
                        value={remark}
                        onChange={(e) => update(key, { remark: e.target.value })}
                        placeholder="備考（時間帯など・任意）"
                      />
                    )}
                  </article>
                );
              })}
            </div>
            <div className="action-bar request-action">
              <span aria-live="polite">
                <strong>
                  {businessDates.filter((key) => requests[key]?.selected).length}
                </strong>{" "}
                日を選択中
              </span>
              <button className="button" onClick={submit} disabled={saving}>
                {saving ? "送信中…" : "希望を登録"}
              </button>
            </div>
          </>
        )}
      </fieldset>
    </div>
  );
}

export default ShiftRequestPage;
