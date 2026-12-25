import { useSearchParams } from "react-router-dom";
import { formatDate } from "../utils/date";
import Icon from "./Icon";

function PeriodSelector({ periods, period, loading, disabled = false }) {
  const [, setSearchParams] = useSearchParams();
  const emptyLabel = loading ? "読み込み中…" : "選択可能な期間がありません";
  const placeholder = periods.length ? "期間を選択" : emptyLabel;

  return (
    <div className="period-selector">
      <span className="period-selector__face" aria-hidden="true">
        <span
          className={`period-selector__name ${period ? "" : "period-selector__name--placeholder"}`}
        >
          {period ? period.name || "名称未設定" : placeholder}{" "}
          {periods.length > 0 && <Icon name="chevron" size={18} />}
        </span>
        {period && (
          <span className="period-selector__range">
            {formatDate(period.start, "M月d日")} 〜{" "}
            {formatDate(period.end, "M月d日")}
          </span>
        )}
      </span>
      <select
        aria-label="シフト期間を選択"
        value={period?.id ?? ""}
        disabled={disabled || periods.length === 0}
        onChange={(event) => setSearchParams({ period_id: event.target.value })}
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {periods.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name || "名称未設定"}
            （{formatDate(item.start, "yyyy/M/d")} 〜 {formatDate(item.end, "yyyy/M/d")}）
          </option>
        ))}
      </select>
    </div>
  );
}

export default PeriodSelector;
