export function AccountAvatar({ src }) {
  return <span className={src ? "cinema-avatar has-avatar" : "cinema-avatar"} aria-hidden="true">
    {src && <img src={src} alt="" />}
  </span>;
}
