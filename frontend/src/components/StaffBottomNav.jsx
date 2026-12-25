// メイン画面下部のタブコンポーネント

import { NavLink } from "react-router-dom";

import Icon from "./Icon";
import "./bottomNav.css";

function StaffBottomNav() {
  return (
    <nav className="bottom-nav" aria-label="メインメニュー">
      <NavLink
        to="/staff/shifts"
        className={({ isActive }) =>
          isActive ? "bottom-nav-item active" : "bottom-nav-item"
        }
      >
        <span className="bottom-nav-icon">
          <Icon name="calendar" />
        </span>
        シフト
      </NavLink>

      <NavLink
        to="/staff/shift/requests"
        className={({ isActive }) =>
          isActive ? "bottom-nav-item active" : "bottom-nav-item"
        }
      >
        <span className="bottom-nav-icon">
          <Icon name="check" />
        </span>
        希望提出
      </NavLink>

      <NavLink
        to="/staff/others"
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

export default StaffBottomNav;
