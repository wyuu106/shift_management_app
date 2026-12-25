import { useState } from "react";
import { useNavigate } from "react-router-dom";

import PageHeader from "../../components/PageHeader";
import { ConfirmDialog } from "../../components/Feedback";
import { clearSession } from "../../utils/api";

import "./staff.css";

function StaffOthers() {
  const navigate = useNavigate();

  const [opener, setOpener] = useState(null);

  const logout = () => {
    clearSession();
    navigate("/login", { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="その他"
      />

      <div className="menu-list card">
        <button className="menu-list__logout" onClick={(event) => setOpener(event.currentTarget)}>
          <span className="menu-list__content">
            <strong>ログアウト</strong>
            <small>ログイン画面へ戻る</small>
          </span>
          <b>›</b>
        </button>
      </div>

      {opener && (
        <ConfirmDialog
          title="ログアウトしますか？"
          confirmLabel="ログアウト"
          danger={false}
          returnFocus={opener}
          onCancel={() => setOpener(null)}
          onConfirm={logout}
        />
      )}
    </div>
  );
}

export default StaffOthers;
