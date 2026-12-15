import type { ReactNode } from "react";
import { Link, useInRouterContext } from "react-router-dom";

interface SafeChatLinkProps {
  to: string;
  className?: string;
  title?: string;
  onClick?: () => void;
  children: ReactNode;
}

/**
 * Uses React Router `<Link>` for zero-reload SPA navigation when inside a Router,
 * and falls back gracefully to `<a>` when rendered in isolated component tests.
 */
export function SafeChatLink({
  to,
  className,
  title,
  onClick,
  children,
}: SafeChatLinkProps) {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return (
      <Link to={to} className={className} title={title} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <a href={to} className={className} title={title} onClick={onClick}>
      {children}
    </a>
  );
}
