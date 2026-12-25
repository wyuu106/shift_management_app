import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../../components/PageHeader";
import Calender from "../../components/Calender";
import ShiftEditSheet from "../../components/ShiftEditSheet";
import {
  Empty,
  ErrorMessage,
  ErrorPopup,
  Loading,
  SuccessPopup,
} from "../../components/Feedback";
import { api } from "../../utils/api";
import { dateKey } from "../../utils/date";
import { getErrorMessage, getRetryHint } from "../../utils/error";
import { periodLabel } from "../../utils/share";
import useUnsavedChanges from "../../hooks/useUnsavedChanges";
import { useSearchParams } from "react-router-dom";
import PeriodSelector from "../../components/PeriodSelector";
import ConflictReload from "../../components/ConflictReload";
import "./admin.css";

const IMPORTED_MESSAGE = "スタッフの希望をシフト案に反映しました";

function AdminShifts() {
  const loadRequest = useRef(0);
  const [searchParams] = useSearchParams();
  const periodId = searchParams.get("period_id");
  const [periods, setPeriods] = useState([]);
  const [period, setPeriod] = useState(null);
  const [users, setUsers] = useState([]);
  const [days, setDays] = useState({});
  const [requests, setRequests] = useState([]);
  const [openDate, setOpenDate] = useState("");
  const [sheetUsers, setSheetUsers] = useState([]);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");
  const [shareText, setShareText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [failure, setFailure] = useState(null);

  const leaveDialog = useUnsavedChanges(hasUnsavedChanges);

  const load = useCallback(async () => {
    const requestId = ++loadRequest.current;
    setStatus("loading");
    setSaving(false);
    setError("");
    setFailure(null);
    try {
      const listRes = await api.get("/periods");
      if (requestId !== loadRequest.current) return;
      setPeriods(listRes.data);
      const selected = await api.get("/period", { params: { period_id: periodId } });
      if (requestId !== loadRequest.current) return;
      const params = { period_id: selected.data.id };
      const [periodRes, usersRes, shiftsRes, requestsRes] = await Promise.all([
        Promise.resolve(selected),
        api.get("/users"),
        api.get("/shifts", { params }),
        api.get("/shift/requests", { params }),
      ]);
      if (requestId !== loadRequest.current) return;
      const initial = {};
      periodRes.data.business_dates.forEach((date) => {
        initial[dateKey(date)] = {};
      });
      shiftsRes.data.forEach((day) => {
        initial[dateKey(day.shift_date)] = Object.fromEntries(
          day.members.map((member) => [
            String(member.user_id),
            { selected: true, remark: member.remark || "" },
          ]),
        );
      });
      setPeriod(periodRes.data);
      setConflict(false);
      setUsers(usersRes.data.filter((user) => user.role !== "admin"));
      setRequests(requestsRes.data);
      setDays(initial);
      setOpenDate("");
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

  const requestMap = useMemo(
    () =>
      new Map(requests.map((day) => [dateKey(day.shift_date), day.members])),
    [requests],
  );
  const calendarShifts = useMemo(() => {
    const userMap = new Map(users.map((user) => [String(user.id), user]));
    if (!period) return [];

    return period.business_dates.map((date) => {
      const key = dateKey(date);
      const members = Object.entries(days[key] || {})
        .filter(([, value]) => value.selected)
        .map(([userId, value]) => ({
          user_id: userId,
          user_name: userMap.get(userId)?.name || userId,
          remark: value.remark,
        }));
      return { shift_date: key, members };
    });
  }, [days, period, users]);
  const shiftCounts = useMemo(() => {
    const counts = new Map();
    calendarShifts.forEach((day) => {
      day.members.forEach(({ user_id: userId }) => {
        counts.set(userId, (counts.get(userId) || 0) + 1);
      });
    });
    return counts;
  }, [calendarShifts]);

  const openSheet = (date) => {
    const countOf = (user) => shiftCounts.get(String(user.id)) || 0;

    // 選択中にカードが動くと押し間違えるため、並び順は開いた時点で固定する
    setSheetUsers([...users].sort((a, b) => countOf(b) - countOf(a)));
    setOpenDate(date);
  };

  const updateMember = (date, userId, changes) => {
    setHasUnsavedChanges(true);

    setDays((current) => ({
      ...current,
      [date]: {
        ...current[date],
        [userId]: {
          selected: false,
          remark: "",
          ...current[date]?.[userId],
          ...changes,
        },
      },
    }));
  };

  const importRequests = () => {
    setHasUnsavedChanges(true);

    setDays((current) => {
      const next = structuredClone(current);
      requests.forEach((day) => {
        const key = dateKey(day.shift_date);
        next[key] ||= {};
        day.members.forEach((member) => {
          next[key][String(member.user_id)] = {
            selected: true,
            remark: member.remark || "",
          };
        });
      });
      return next;
    });
    setMessage(IMPORTED_MESSAGE);
  };

  const save = async (event) => {
    setSaving(true);
    setMessage("");
    const opener = event.currentTarget;
    // 保存中に別の期間へ移ったら、前の期間の結果は反映しない
    const requestId = loadRequest.current;
    try {
      const payload = period.business_dates.map((date) => {
        const key = dateKey(date);
        return {
          shift_date: key,
          members: Object.entries(days[key] || {})
            .filter(([, value]) => value.selected)
            .map(([userId, value]) => ({
              user_id: userId,
              remark: value.remark.trim() || null,
            })),
        };
      });
      const res = await api.put("/shift", payload, {
        params: { period_id: period.id, expected_version: period.shift_version },
      });
      if (requestId !== loadRequest.current) return;
      setPeriod((current) => ({ ...current, shift_version: res.data.version }));
      setHasUnsavedChanges(false);
      setShareText(`${periodLabel(period)}のシフト確認お願いします！`);
      setMessage(res.data.message || "シフトを登録しました");
    } catch (err) {
      if (requestId !== loadRequest.current) return;
      const conflicted = err.response?.status === 409;
      setConflict(conflicted);
      setFailure({
        reason: getErrorMessage(err),
        hint: getRetryHint(err, "もう一度登録してください。"),
        conflicted,
        opener,
      });
    } finally {
      if (requestId === loadRequest.current) setSaving(false);
    }
  };

  return (
    <div className="page page--ink">
      <fieldset className="edit-controls" disabled={saving}>
        <PageHeader
          ink
          title="シフト編集"
          action={
            <button
              className="button"
              onClick={importRequests}
              disabled={status !== "ready"}
            >
              希望を反映
            </button>
          }
        >
          <PeriodSelector
            periods={periods}
            period={period}
            loading={status === "loading"}
            disabled={saving || status === "loading"}
          />
        </PageHeader>
        <SuccessPopup
          message={message}
          detail={
            message === IMPORTED_MESSAGE
              ? "「シフトを登録」を押すと確定します"
              : undefined
          }
          shareText={shareText}
          onClose={() => {
            setMessage("");
            setShareText("");
          }}
        />
        {conflict && <ConflictReload onReload={load} />}
        {status === "loading" && <Loading label="シフト情報を読み込んでいます" />}
        {status === "empty" && (
          <Empty
            icon="＋"
            title="現在のシフト期間はありません"
            description="期間を選択するか、新しいシフト期間を設定してください。"
          />
        )}
        {status === "error" && <ErrorMessage message={error} onRetry={load} />}
        {status === "ready" && (
          <>
            <Calender
              period={period}
              shifts={calendarShifts}
              onDateSelect={openSheet}
              selectedDate={openDate}
              dateActionLabel="シフトを編集"
            />
            <ShiftEditSheet
              date={openDate}
              users={sheetUsers}
              shiftCounts={shiftCounts}
              values={days[openDate]}
              requestedMembers={requestMap.get(openDate)}
              onUpdateMember={(userId, changes) =>
                updateMember(openDate, userId, changes)
              }
              onClose={() => setOpenDate("")}
            />
            <div className="action-bar">
              <button
                className="button button--block"
                onClick={save}
                disabled={saving}
              >
                {saving ? "保存中…" : "シフトを登録"}
              </button>
            </div>
          </>
        )}
      </fieldset>
      {leaveDialog}
      {failure && (
        <ErrorPopup
          title={failure.conflicted ? "登録できませんでした" : "シフトを登録できませんでした"}
          reason={failure.reason}
          note={
            failure.conflicted ? (
              <>
                最新のデータを読み込むと、
                <strong>編集中の内容は破棄されます。</strong>
              </>
            ) : (
              <>
                編集した内容は残っています。
                {failure.hint && <br />}
                {failure.hint}
              </>
            )
          }
          closeLabel="編集に戻る"
          action={
            failure.conflicted
              ? {
                  label: "最新を読み込む",
                  onClick: () => {
                    setFailure(null);
                    load();
                  },
                }
              : undefined
          }
          returnFocus={failure.opener}
          onClose={() => setFailure(null)}
        />
      )}
    </div>
  );
}

export default AdminShifts;
