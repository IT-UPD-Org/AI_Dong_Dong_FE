import { BlocksAvatar } from "@winkfold/avatars/blocks";
import "@winkfold/avatars/styles.css";

interface UserAvatarProps {
  email?: string;
  name?: string;
  className: string;
}

export function UserAvatar({ email, name, className }: UserAvatarProps) {
  const seed = (email?.trim() || name?.trim() || "user").toLowerCase();

  return (
    <BlocksAvatar
      name={seed}
      shape="circle"
      motion="hover"
      embedStyles={false}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    />
  );
}
