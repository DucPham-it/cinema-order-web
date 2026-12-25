import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, matchPath, NavLink, useLocation, useSearchParams } from "react-router";
import { Button } from "../components/ui/button.jsx";
import { MovieSearch } from "../features/catalog/pages.jsx";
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
  ["/admin/users/new", "Tạo nhân viên", "M15 21v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M19 8v6 M16 11h6", ["admin"]],
  ["/admin/users/password", "Reset nhân viên", "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3", ["admin"]],
];

function Icon({ path }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"><path d={path} /></svg>;
}

function readUserAvatar(userId) {
  if (!userId) return "";
  try {
    return localStorage.getItem(`cinefilm.avatar.${userId}`) ?? "";
  } catch {
    return "";
  }
}

function AccountMenu({ user, onSignOut, onNavigate }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const triggerRef = useRef(null);
  const avatarUrl = readUserAvatar(user.id);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        ref={triggerRef}
        type="button"
        className="account-menu-trigger"
        aria-label="Tài khoản cá nhân"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(prev => !prev)}
      >
        <span className="account-avatar-icon" aria-hidden="true">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" />
          ) : (
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
            </svg>
          )}
        </span>
        <span className="account-trigger-name">{user.fullName || roles[user.role] || "Tài khoản"}</span>
        <svg
          className={`account-caret ${open ? "is-open" : ""}`}
          width="11"
          height="11"
          viewBox="0 0 12 12"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M2.2 4.2L6 8.4L9.8 4.2H2.2Z" />
        </svg>
      </button>

      {open && (
        <div className="account-dropdown" role="menu" aria-label="Menu tài khoản">
          <div className="account-dropdown-header">
            <p className="m-0 truncate text-sm font-bold text-[#212156]">{user.fullName || "Tài khoản"}</p>
            <p className="m-0 truncate text-xs text-[#645E69]">{user.email}</p>
          </div>
          <Link
            to="/profile"
            role="menuitem"
            className="account-dropdown-item"
            onClick={() => { setOpen(false); onNavigate?.(); }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
            </svg>
            <span>Trang cá nhân</span>
          </Link>
          <Link
            to="/account/password"
            role="menuitem"
            className="account-dropdown-item"
            onClick={() => { setOpen(false); onNavigate?.(); }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="10" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Đổi mật khẩu</span>
          </Link>
          <div className="account-dropdown-divider" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="account-dropdown-item account-dropdown-danger"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Đăng xuất</span>
          </button>
        </div>
      )}
    </div>
  );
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

function Navigation({ session, hasRoute, workspace, links, q }) {
  const { key } = useLocation();
  const [openedAt, setOpenedAt] = useState(null);
  const open = openedAt !== null;
  const toggle = useRef(null);
  const header = useRef(null);
  const { user, ready } = session;
  const role = user?.role;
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
  return <header ref={header} className="cinema-header" onKeyDown={handleKey}>
    <div className="cinema-bar">
      <Link className="cinema-brand" to="/">
        <span className="cinema-brand-main">✦ CINEFILM</span>
        <small className="cinema-brand-sub">MOVIES UNDER THE STARS</small>
      </Link>
      {role && <span className="role-label">{roles[role]}</span>}
      <div className="cinema-header-search-desktop">
        <MovieSearch key={`desktop-${q}`} initial={q} />
      </div>
      <button className="cinema-toggle" type="button" ref={toggle} aria-expanded={open} aria-controls="cinema-links"
        onClick={() => setOpenedAt(open ? null : key)}><Icon path={open ? "M5 5l14 14 M19 5L5 19" : "M3 6h18 M3 12h18 M3 18h18"} />Menu</button>
      <nav id="cinema-links" aria-label="Điều hướng chính" className={open ? "is-open" : ""}>
        {links.length > 0 && <div className="mobile-work"><WorkLinks links={links} /></div>}
        {hasRoute("lookup") && <NavLink to="/lookup">Tra cứu đặt chỗ</NavLink>}
        {ready && role === "customer" && hasRoute("me/bookings") && <NavLink to="/me/bookings">Vé của tôi</NavLink>}
        {!ready ? <span className="session-loading" role="status">Đang kiểm tra phiên…</span> : user ? <>
          <div className="work-shortcuts">
            {links.length > 0 && <Link to="/operations/showtimes">Vận hành</Link>}
            {!workspace && links.length > 0 && <Link to="/operations/check-in">Soát vé</Link>}
            {!workspace && role === "admin" && <><Link to="/admin/users">Người dùng</Link>
              <Link to="/admin/users/new">Tạo nhân viên</Link>
              <Link to="/admin/users/password">Reset nhân viên</Link></>}
          </div>
          <AccountMenu user={user} onSignOut={session.signOut} onNavigate={() => setOpenedAt(null)} />
        </> : <><NavLink to="/login">Đăng nhập</NavLink><NavLink to="/register">Đăng ký</NavLink></>}
        <div className="cinema-header-search-mobile">
          <MovieSearch key={`mobile-${q}`} initial={q} inputId="movie-search-mobile" />
        </div>
      </nav>
    </div>
  </header>;
}

function WorkLinks({ links }) {
  return links.map(([path, title, icon]) =>
    <NavLink key={path} to={path} end={path === "/admin/users"}><Icon path={icon} />{title}</NavLink>);
}

export function CinemaShell({ hasRoute, footer, children }) {
  const session = useSession();
  const { user, version } = session;
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim();
  const operator = ["admin", "manager", "staff"].includes(user?.role);
  const links = operator ? screens.filter(([, , , allowed]) => !allowed || allowed.includes(user.role)) : [];
  const workspace = operator && ["admin", "operations"].some(prefix => matchPath(prefix + "/*", pathname));
  const title = links.find(([path]) => matchPath(path, pathname))?.[1];
  return <>
    <a className="skip-link" href="#main-content">Đến nội dung chính</a>
    <Navigation key={[user?.id, user?.role, version].join(":")} session={session} hasRoute={hasRoute} workspace={workspace} links={links} q={q} />
    {import.meta.env.VITE_DATA_SOURCE === "mock" && <div className="mock-banner" role="note">Dữ liệu mô phỏng · Không dùng vé hoặc tài khoản thật</div>}
    {session.logoutStatus === "pending" && <p className="container mt-3 text-sm font-semibold text-[#645E69]" role="status">Đang đăng xuất…</p>}
    {session.logoutStatus === "succeeded" && <div className="container mt-3" role="status"><p className="banner-success m-0">Bạn đã đăng xuất thành công!</p></div>}
    {session.ready && session.logoutStatus === "failed" && <div className="container mt-3 panel space-y-2">
      <p role="alert" className="field-error m-0">Đã xóa phiên trên thiết bị, nhưng chưa xác nhận đăng xuất với máy chủ.</p>
      <Button variant="outline" onClick={session.signOut}>Thử lại đăng xuất</Button>
    </div>}
    <div className={workspace ? "work-layout" : undefined}>
      {workspace && <nav className="work-rail" aria-label="Nghiệp vụ rạp">
        <span>{roles[user.role]} / Vận hành</span><WorkLinks links={links} />
      </nav>}
      <main id="main-content" tabIndex={-1} className={workspace ? "work-main" : "container"}>
        {title && <div className="work-path"><Link to="/">Trang chủ</Link> / {roles[user.role]} / <span>{title}</span></div>}
        {children}
      </main>
    </div>
    {footer}
  </>;
}
