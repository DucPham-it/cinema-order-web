import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, matchPath, NavLink, useLocation, useNavigate } from "react-router";
import { Button } from "../components/ui/button.jsx";
import { useLanguage } from "../lib/i18n.js";
import { useSession } from "./providers.jsx";
import "./cinema-shell.css";

const roles = { admin: "Quản trị viên", manager: "Quản lý rạp", staff: "Nhân viên", customer: "Khách hàng" };
const screens = [
  ["/operations/showtimes", "Suất chiếu", "M3 6h18v15H3z M3 11h18 M8 3v5 M16 3v5"],
  ["/operations/check-in", "Soát vé", "M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6 M8 12l3 3 5-6"],
  ["/operations/bookings", "Đơn đặt vé", "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z M15 5v14", ["admin", "manager"]],
  ["/operations/reports", "Doanh thu", "M4 20V4 M4 20h17 M9 16v-5 M14 16V5 M19 16V8", ["admin", "manager"]],
  ["/admin/catalog", "Danh mục", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z", ["admin"]],
  ["/admin/users", "Người dùng", "M3 21v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M6 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0 M17 4a4 4 0 0 1 0 7 M18 14a5 5 0 0 1 4 5v2", ["admin"]],
  ["/admin/users/new", "Tạo nhân viên", "M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 8v6 M16 11h6", ["admin"]],
  ["/admin/users/password", "Reset nhân viên", "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3", ["admin"]],
];

function Icon({ path }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"><path d={path} /></svg>;
}

function useTheme() {
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined" && document.documentElement.dataset.theme === "dark"
  );
  function toggleTheme() {
    setDark(prev => {
      const next = !prev;
      if (typeof document !== "undefined") {
        document.documentElement.dataset.theme = next ? "dark" : "light";
      }
      try {
        localStorage.setItem("starlight-theme", next ? "dark" : "light");
      } catch {}
      return next;
    });
  }
  return { dark, toggleTheme };
}

function useNavigationFocus(toggle, header, close) {
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 64rem)");
    // CSS can hide the focused link before matchMedia fires.
    let last = document.activeElement;
    function remember(event) { last = event.target; }
    function resize() {
      close(null);
      const active = document.activeElement;
      const previous = active === document.body ? last : active;
      if (!previous?.isConnected || previous.getClientRects().length ||
          !previous.closest(".cinema-header, .work-rail")) return;
      if (!wide.matches) {
        toggle.current.focus();
        return;
      }
      // The header shortcut and the workspace link can share a URL.
      const sameTarget = link => link.href === previous.href && link.getClientRects().length;
      const equivalent = Array.from(document.querySelectorAll(".work-rail a")).find(sameTarget)
        ?? Array.from(header.current.querySelectorAll("#cinema-links a")).find(sameTarget);
      (equivalent ?? document.querySelector(".work-rail [aria-current]") ?? header.current.querySelector(".cinema-brand")).focus();
    }
    document.addEventListener("focusin", remember);
    wide.addEventListener("change", resize);
    return () => {
      document.removeEventListener("focusin", remember);
      wide.removeEventListener("change", resize);
    };
  }, [toggle, header, close]);
}

function Navigation({ session, hasRoute, workspace, links, operator }) {
  const { key } = useLocation();
  const navigate = useNavigate();
  const [openedAt, setOpenedAt] = useState(null);
  const open = openedAt !== null;
  const toggle = useRef(null);
  const header = useRef(null);
  const { user, ready } = session;
  const role = user?.role;
  const { dark, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  useNavigationFocus(toggle, header, setOpenedAt);

  useLayoutEffect(() => {
    // Wait for the router to commit. A dirty form can block navigation.
    if (open && openedAt !== key) {
      setOpenedAt(null);
      document.getElementById("main-content")?.focus();
    }
  }, [key, open, openedAt]);

  useEffect(() => {
    if (!open) return;
    // Collapsing on pointerdown/blur would move the target before pointerup.
    function outside(event) {
      if (!header.current?.contains(event.target)) setOpenedAt(null);
    }
    document.addEventListener("click", outside, true);
    return () => document.removeEventListener("click", outside, true);
  }, [open]);

  function handleKey(event) {
    if (!open) return;
    if (event.key === "Escape") {
      setOpenedAt(null);
      toggle.current.focus();
    } else if (event.key === "Tab") {
      const bar = event.currentTarget;
      requestAnimationFrame(() => {
        if (!bar.contains(document.activeElement)) setOpenedAt(null);
      });
    }
  }
  function handleSignOut() {
    if (!ready || session.logoutStatus === "pending") return;
    navigate("/", { replace: true });
    void session.signOut();
  }
  return <header ref={header} className="cinema-header" onKeyDown={handleKey}>
    <div className="cinema-bar">
      <Link className="cinema-brand" to={operator ? "/operations/showtimes" : "/"}>
        <span className="logo-wordmark">
          <span className="logo-reel" aria-hidden="true" />
          STARLIGHT
        </span>
        <small className="logo-sub">MOVIES UNDER THE STARS</small>
      </Link>
      {role && <span className="role-label">{roles[role]}</span>}
      <button className="cinema-toggle" type="button" ref={toggle} aria-expanded={open} aria-controls="cinema-links"
        onClick={() => setOpenedAt(open ? null : key)}><Icon path={open ? "M5 5l14 14 M19 5L5 19" : "M3 6h18 M3 12h18 M3 18h18"} />Menu</button>
      <nav id="cinema-links" aria-label="Điều hướng chính" className={open ? "is-open" : ""}>
        {links.length > 0 && <div className="mobile-work"><WorkLinks links={links} /></div>}
        {!operator && <>
          <NavLink to="/schedule">Lịch chiếu</NavLink>
          <NavLink to="/book">Đặt vé</NavLink>
        </>}
        {hasRoute("lookup") && <NavLink to="/lookup">Tra cứu đặt chỗ</NavLink>}
        {ready && role === "customer" && hasRoute("me/bookings") && <NavLink to="/me/bookings">Vé của tôi</NavLink>}
        {!ready ? <span role="status">Đang kiểm tra phiên…</span> : user ? <>
          <div className="work-shortcuts">
            {links.length > 0 && <Link to="/operations/showtimes">Vận hành</Link>}
            {!workspace && links.length > 0 && <Link to="/operations/check-in">Soát vé</Link>}
            {!workspace && role === "admin" && <><Link to="/admin/users">Người dùng</Link>
              <Link to="/admin/users/new">Tạo nhân viên</Link>
              <Link to="/admin/users/password">Reset nhân viên</Link></>}
          </div>
          <NavLink to="/profile">Hồ sơ</NavLink><NavLink to="/account/password">Đổi mật khẩu</NavLink>
          <Button variant="outline" onClick={handleSignOut}>Đăng xuất</Button>
        </> : <>
          <NavLink className="nav-auth-ghost" to="/login">Đăng nhập</NavLink>
          <NavLink className="nav-auth-gold" to="/register">Đăng ký</NavLink>
        </>}
        <div className="appearance-controls">
          <select
            id="languagePreference"
            className="language-select"
            data-no-translate=""
            aria-label="Ngôn ngữ"
            title="Ngôn ngữ"
            value={language}
            onChange={event => setLanguage(event.target.value)}
          >
            <option value="vi">VI</option>
            <option value="en">EN</option>
          </select>
          <button
            type="button"
            className="theme-toggle-btn"
            aria-label={dark ? "Giao diện sáng" : "Giao diện tối"}
            title={dark ? "Giao diện sáng" : "Giao diện tối"}
            aria-pressed={dark}
            onClick={toggleTheme}
          >
            {dark ? "☀" : "☾"}
          </button>
        </div>
      </nav>
    </div>
  </header>;
}

function WorkLinks({ links }) {
  return links.map(([path, title, icon]) =>
    <NavLink key={path} to={path} end={path === "/admin/users"}><Icon path={icon} />{title}</NavLink>);
}

export function CinemaShell({ hasRoute, children }) {
  const session = useSession();
  const { user, version, logoutRedirect, clearLogoutRedirect } = session;
  const { pathname } = useLocation();
  useEffect(() => {
    if (logoutRedirect && pathname === logoutRedirect) clearLogoutRedirect();
  }, [logoutRedirect, pathname, clearLogoutRedirect]);
  const operator = ["admin", "manager", "staff"].includes(user?.role);
  const links = operator ? screens.filter(([, , , allowed]) => !allowed || allowed.includes(user.role)) : [];
  const workspace = operator && ["admin", "operations"].some(prefix => matchPath(prefix + "/*", pathname));
  const title = links.find(([path]) => matchPath(path, pathname))?.[1];
  const isHome = pathname === "/";
  return <>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <Navigation key={[user?.id, user?.role, version].join(":")} session={session} hasRoute={hasRoute} workspace={workspace} links={links} operator={operator} />
    {import.meta.env.VITE_DATA_SOURCE === "mock" && <div className="mock-banner" role="note">Dữ liệu mô phỏng · Không dùng vé hoặc tài khoản thật</div>}
    {session.logoutStatus === "pending" && <p className="container" role="status">Đang đăng xuất…</p>}
    {session.ready && session.logoutStatus === "failed" && <div className="container">
      <p role="alert">Đã xóa phiên trên thiết bị, nhưng chưa xác nhận đăng xuất với máy chủ.</p>
      <Button variant="outline" onClick={session.signOut}>Thử lại đăng xuất</Button>
    </div>}
    <div className={workspace ? "work-layout" : undefined}>
      {workspace && <nav className="work-rail" aria-label="Nghiệp vụ rạp">
        <span>{roles[user.role]} / Vận hành</span><WorkLinks links={links} />
      </nav>}
      <main id="main-content" tabIndex={-1} className={workspace ? "work-main" : isHome ? "home-main" : "container"}>
        {title && <div className="work-path"><Link to="/">Trang chủ</Link> / {roles[user.role]} / <span>{title}</span></div>}
        {children}
      </main>
    </div>
    <footer className={`cinema-footer${workspace ? " operations-footer" : ""}`}>
      <div className="cinema-footer-inner">
        <div className="cinema-footer-logo">
          <span className="logo-wordmark">
            <span className="logo-reel" aria-hidden="true" />
            STARLIGHT
          </span>
          <small className="logo-sub">MOVIES UNDER THE STARS</small>
        </div>
        <div>
          <strong>Starlight Cinema</strong>
          <p>{workspace ? "Hệ thống vận hành rạp chiếu phim" : "Trải nghiệm điện ảnh, theo cách của bạn."}</p>
        </div>
        <div className="cinema-footer-links">
          {!workspace && <>
            {hasRoute("lookup") && <Link to="/lookup">Tra cứu vé</Link>}
            <Link to="/schedule">Lịch chiếu</Link>
          </>}
          <span>© 2026 Starlight Cinema</span>
        </div>
      </div>
    </footer>
  </>;
}
