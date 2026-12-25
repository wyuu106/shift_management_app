import { useMemo, useState } from "react";
import {
  eachDayOfInterval,
  eachMonthOfInterval,
  endOfMonth,
  getDay,
  isAfter,
  isBefore,
  parseISO,
  startOfMonth,
} from "date-fns";
import PageHeader from "../../components/PageHeader";
import {
  ConfirmDialog,
  ErrorPopup,
  Notice,
  SuccessPopup,
} from "../../components/Feedback";
import { api } from "../../utils/api";
import { dateKey, formatDate } from "../../utils/date";
import { getErrorMessage, getRetryHint } from "../../utils/error";
import { periodLabel } from "../../utils/share";
import "./admin.css";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];

const formatRange = ({ start, end }) => {
  const endPattern = start.slice(0, 4) === end.slice(0, 4) ? "M月d日" : "yyyy年M月d日";
  return `${formatDate(start, "yyyy年M月d日")} 〜 ${formatDate(end, endPattern)}`;
};

function ShiftPeriodPage() {
  const [form, setForm] = useState({
    name: "",
    start: "",
    end: "",
    deadline: "",
  });
  const [businessDates, setBusinessDates] = useState(new Set());
  const [message, setMessage] = useState("");
  const [shareText, setShareText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState(null);
  const [overlap, setOverlap] = useState(null);

  const dates = useMemo(() => {
    if (!form.start || !form.end || form.start > form.end) return [];
    return eachDayOfInterval({
      start: parseISO(form.start),
      end: parseISO(form.end),
    });
  }, [form.start, form.end]);

  const calendarMonths = useMemo(() => {
    if (dates.length === 0) return [];

    const periodStart = dates[0];
    const periodEnd = dates.at(-1);

    return eachMonthOfInterval({
      start: periodStart,
      end: periodEnd,
    }).map((month) => {
      const monthStart = startOfMonth(month);
      const monthEnd = endOfMonth(month);
      const visibleStart = isBefore(periodStart, monthStart)
        ? monthStart
        : periodStart;
      const visibleEnd = isAfter(periodEnd, monthEnd) ? monthEnd : periodEnd;

      return {
        key: dateKey(month),
        label: formatDate(month, "yyyy年 M月"),
        leadingCells: getDay(visibleStart),
        dates: eachDayOfInterval({
          start: visibleStart,
          end: visibleEnd,
        }),
      };
    });
  }, [dates]);

  const changeDateRange = (name, value) => {
    const next = { ...form, [name]: value };
    setForm(next);
    if (next.start && next.end && next.start <= next.end) {
      const range = eachDayOfInterval({
        start: parseISO(next.start),
        end: parseISO(next.end),
      });
      const defaultBusinessDates = range
        .filter((date) => ![0, 3].includes(getDay(date)))
        .map(dateKey);

      setBusinessDates(new Set(defaultBusinessDates));
    }
  };
  const toggle = (key) =>
    setBusinessDates((current) => {
      const next = new Set(current);

      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }

      return next;
    });

  // 保存ボタンは下にあるので、ページ上部のエラーが見える位置まで戻す
  const showInputError = (text) => {
    setError(text);
    window.scrollTo(0, 0);
  };

  const save = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!form.start || !form.end || form.start >= form.end) {
      showInputError("終了日は開始日より後の日付を設定してください。");
      return;
    }

    if (form.deadline && form.deadline > form.start) {
      showInputError("締切日は開始日以前の日付を設定してください。");
      return;
    }

    if (businessDates.size === 0) {
      showInputError("営業日を1日以上選択してください。");
      return;
    }

    const opener = event.nativeEvent.submitter;
    setSaving(true);

    try {
      const payload = {
        ...form,
        name: form.name.trim() || null,
        deadline: form.deadline || null,
        business_dates: [...businessDates].sort(),
      };
      let response;
      // 再送時もサーバーが重複対象を照合する。対象変更時は再確認する。
      while (!response) {
        try {
          response = await api.put("/period", payload);
        } catch (conflict) {
          const detail = conflict.response?.data?.detail;
          if (conflict.response?.status !== 409 || !Array.isArray(detail?.periods)) {
            throw conflict;
          }
          const confirmed = await new Promise((resolve) => {
            setOverlap({ periods: detail.periods, opener, resolve });
          });
          setOverlap(null);
          if (!confirmed) {
            return;
          }
          payload.overwrite_period_ids = detail.periods.map((item) => item.id);
        }
      }

      const deadline = payload.deadline
        ? `${formatDate(payload.deadline)}までに`
        : "";
      setShareText(`${periodLabel(payload)}のシフトを${deadline}お願いします🙇‍♀️`);
      setMessage(response.data.message || "期間を保存しました");
    } catch (saveError) {
      setFailure({
        reason: getErrorMessage(saveError),
        hint: getRetryHint(saveError, "もう一度保存してください。"),
        opener,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page page--ink">
      <PageHeader ink title="シフト期間の設定" />

      <SuccessPopup
        message={message}
        shareText={shareText}
        onClose={() => setMessage("")}
      />
      {error && <Notice type="error">{error}</Notice>}
      {overlap && (
        <ConfirmDialog
          title="上書きしますか？"
          cancelLabel="やめる"
          confirmLabel="上書きする"
          returnFocus={overlap.opener}
          onCancel={() => overlap.resolve(false)}
          onConfirm={() => overlap.resolve(true)}
        >
          <p>期間が重複しているシフト期間が存在します。</p>
          <ul className="popup__periods" tabIndex={0} aria-label="重複している期間">
            {overlap.periods.map((item) => (
              <li key={item.id}>
                <b>{item.name || "名称未設定"}</b>
                {formatRange(item)}
              </li>
            ))}
          </ul>
          <p>
            対象期間全体を新しい1件に置き換えます。
            <strong>対象期間のシフト希望は削除されます。</strong>
            確定シフトのデータは保持されます。
          </p>
        </ConfirmDialog>
      )}
      {failure && (
        <ErrorPopup
          title="シフト期間を保存できませんでした"
          reason={failure.reason}
          note={
            <>
              入力した内容は残っています。
              {failure.hint && <br />}
              {failure.hint}
            </>
          }
          closeLabel="入力に戻る"
          returnFocus={failure.opener}
          onClose={() => setFailure(null)}
        />
      )}

      <form className="period-form" onSubmit={save}>
        <div className="stack">
          <div className="field">
            <label htmlFor="period-name">期間名</label>
            <input
              id="period-name"
              className="input"
              value={form.name}
              onChange={(event) =>
                setForm({
                  ...form,
                  name: event.target.value,
                })
              }
              placeholder="例：8月前半"
            />
          </div>

          <div className="period-range">
            <div className="field">
              <label htmlFor="period-start">開始日</label>
              <input
                id="period-start"
                type="date"
                className="input"
                value={form.start}
                onChange={(event) =>
                  changeDateRange("start", event.target.value)
                }
              />
            </div>

            <span className="period-range__separator" aria-hidden="true">
              〜
            </span>

            <div className="field">
              <label htmlFor="period-end">終了日</label>
              <input
                id="period-end"
                type="date"
                className="input"
                value={form.end}
                onChange={(event) => changeDateRange("end", event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="period-deadline">締切日（任意）</label>
            <input
              id="period-deadline"
              type="date"
              className="input"
              value={form.deadline}
              onChange={(event) =>
                setForm({
                  ...form,
                  deadline: event.target.value,
                })
              }
            />
          </div>

          {dates.length > 0 && (
            <div>
              <div className="business-date-head">
                <h2>営業日</h2>
                <span aria-live="polite">
                  <strong>{businessDates.size}</strong> / {dates.length}日
                </span>
              </div>
              <p className="business-date-hint">
                日付を押すと、営業と休を切り替えられます
              </p>

              <div className="business-date-calendars">
                {calendarMonths.map((month) => (
                  <section className="business-date-calendar" key={month.key}>
                    <h3>{month.label}</h3>

                    <div
                      className="business-date-weekdays"
                      aria-hidden="true"
                    >
                      {WEEKDAYS.map((weekday) => (
                        <span key={weekday}>{weekday}</span>
                      ))}
                    </div>

                    <div className="business-date-grid">
                      {Array.from({ length: month.leadingCells }).map(
                        (_, index) => (
                          <span
                            className="business-date-grid__empty"
                            key={`empty-${index}`}
                          />
                        ),
                      )}

                      {month.dates.map((date) => {
                        const key = dateKey(date);
                        const active = businessDates.has(key);

                        return (
                          <button
                            type="button"
                            className={active ? "active" : ""}
                            key={key}
                            onClick={() => toggle(key)}
                            aria-pressed={active}
                            aria-label={`${formatDate(date)} ${active ? "営業" : "休"}`}
                          >
                            <strong>{formatDate(date, "d")}</strong>
                            <span>{active ? "営業" : "休"}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            </div>
          )}

          <div className="action-bar">
            <button className="button button--block" disabled={saving}>
              {saving ? "保存中…" : "この期間で保存"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
export default ShiftPeriodPage;
