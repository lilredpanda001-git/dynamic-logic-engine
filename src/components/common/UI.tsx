import type { ReactNode } from "react";

export function AppIcon({ src, className = "" }: { src: string; className?: string }) {
  return <img alt="" className={`app-icon ${className}`} src={src} />;
}

export function Avatar({
  displayName,
  photoDataUrl,
  color,
  className = "",
}: {
  displayName: string;
  photoDataUrl?: string | null;
  color?: string;
  className?: string;
}) {
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "C";

  return photoDataUrl ? (
    <img
      className={`avatar ${className}`}
      src={photoDataUrl}
      alt=""
      style={{ outlineColor: color }}
    />
  ) : (
    <span
      className={`avatar avatar-fallback ${className}`}
      style={{ backgroundColor: color ?? "#6366F1", outlineColor: color }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function ActionIcon({ name }: { name: "edit" | "delete" }) {
  return name === "edit" ? (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
      <path
        d="m10.9 2.4 2.7 2.7M2.5 13.5l2.9-.6 7.7-7.7a1.9 1.9 0 0 0-2.7-2.7l-7.7 7.7-.2 3.3Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
      <path
        d="M3 4.5h10M6 4.5V3h4v1.5m2 0-.5 9h-7l-.5-9m3 2.5v4m2-4v4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" onMouseDown={(event) => event.stopPropagation()}>
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

export function ScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <div className="screen-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function StatusFooter({ right }: { right: string }) {
  return (
    <div className="status-footer">
      <span>
        <i />
        All changes saved
      </span>
      <span>{right}</span>
    </div>
  );
}
