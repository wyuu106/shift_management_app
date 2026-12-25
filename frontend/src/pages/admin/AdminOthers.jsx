import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import PageHeader from "../../components/PageHeader";
import { ConfirmDialog } from "../../components/Feedback";
import { clearSession } from "../../utils/api";

import "../staff/staff.css";

function AdminOthers() {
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
        <Link to="/admin/users">
          <span className="menu-list__content">
            <strong>スタッフ管理</strong>
            <small>登録済みスタッフの確認・削除</small>
          </span>
          <b>›</b>
        </Link>

        <Link to="/admin/user-requests">
          <span className="menu-list__content">
            <strong>登録申請</strong>
            <small>新規アカウントを承認・却下</small>
          </span>
          <b>›</b>
        </Link>

        <Link to="/admin/guide">
          <span className="menu-list__content">
            <strong>使用方法</strong>
            <small>各機能の操作手順を確認</small>
          </span>
          <b>›</b>
        </Link>

        <button
          className="menu-list__logout"
          onClick={(event) => setOpener(event.currentTarget)}
        >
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

export default AdminOthers;
