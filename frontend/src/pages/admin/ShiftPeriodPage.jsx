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
import { Notice, SuccessPopup } from "../../components/Feedback";
import { api } from "../../utils/api";
import { dateKey, formatDate } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import "./admin.css";

const WEEKDAYS = ["月", "火", "水", "木", "金", "土", "日"];

function ShiftPeriodPage() {
  const [form, setForm] = useState({ name: "", start: "", end: "" });
  const [businessDates, setBusinessDates] = useState(new Set());
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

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
        leadingCells: (getDay(visibleStart) + 6) % 7,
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

  const save = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!form.start || !form.end || form.start >= form.end) {
      setError("終了日は開始日より後の日付を設定してください。");
      return;
    }

    if (businessDates.size === 0) {
      setError("営業日を1日以上選択してください。");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        ...form,
        name: form.name.trim() || null,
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
          const targets = detail.periods.map((item) =>
            `${item.name || "名称未設定"}（${item.start} 〜 ${item.end}）`,
          ).join("\n");
          if (!window.confirm(
            `${detail.message}\n${targets}\n対象期間全体を新しい1件に置き換えます。\n対象期間のシフト希望は削除されます。確定シフトのデータは保持されます。`,
          )) {
            return;
          }
          payload.overwrite_period_ids = detail.periods.map((item) => item.id);
        }
      }

      setMessage(response.data.message || "期間を保存しました");
    } catch (saveError) {
      setError(getErrorMessage(saveError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page page--ink">
      <PageHeader ink title="シフト期間の設定" />

      <SuccessPopup
        message={message}
        onClose={() => setMessage("")}
      />
      {error && <Notice type="error">{error}</Notice>}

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
              placeholder="例：8月前半シフト"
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
