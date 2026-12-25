// 管理者画面下部のタブコンポーネント

import { NavLink } from "react-router-dom";

import Icon from "./Icon";
import "./bottomNav.css";

function AdminBottomNav() {
  return (
    <nav className="bottom-nav" aria-label="メインメニュー">
      <NavLink
        to="/admin/shifts"
        className={({ isActive }) =>
          isActive ? "bottom-nav-item active" : "bottom-nav-item"
        }
      >
        <span className="bottom-nav-icon">
          <Icon name="calendar" />
        </span>
        シフト編集
      </NavLink>

      <NavLink
        to="/admin/period"
        className={({ isActive }) =>
          isActive ? "bottom-nav-item active" : "bottom-nav-item"
        }
      >
        <span className="bottom-nav-icon">
          <Icon name="range" />
        </span>
        シフト期間
      </NavLink>

      <NavLink
        to="/admin/others"
        className={({ isActive }) =>
          isActive ? "bottom-nav-item active" : "bottom-nav-item"
        }
      >
        <span className="bottom-nav-icon">
          <Icon name="more" />
        </span>
        その他
      </NavLink>
    </nav>
  );
}

export default AdminBottomNav;
