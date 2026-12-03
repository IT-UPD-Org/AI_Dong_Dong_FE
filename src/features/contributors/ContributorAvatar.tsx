import { useState } from "react";
import { getInitials } from "./contributor.utils";

interface ContributorAvatarProps {
  name: string;
  avatar?: string;
  size?: "sm" | "md" | "lg";
  emphasis?: "core" | "community";
}

const SIZE_CLASSES: Record<NonNullable<ContributorAvatarProps["size"]>, string> = {
  sm: "size-9 text-xs",
  md: "size-11 text-xs",
  lg: "size-14 text-sm",
};

export function ContributorAvatar({
  name,
  avatar,
  size = "md",
  emphasis = "community",
}: ContributorAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(avatar && !imgFailed);

  const fallbackClass =
    emphasis === "core"
      ? "bg-brand-soft text-brand-text ring-1 ring-brand/20"
      : "bg-surface text-fg-secondary ring-1 ring-border";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold tracking-tight select-none ${SIZE_CLASSES[size]} ${
        showImage ? "bg-surface ring-1 ring-border" : fallbackClass
      }`}
    >
      {showImage ? (
        <img
          src={avatar}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{getInitials(name)}</span>
      )}
    </div>
  );
}
