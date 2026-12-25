import { getCampusShortName } from "../constants/campus";

/** Class code + campus line under a card title, shared by daily/exam chat cards. */
export function TimetableCardSubtitle({
  classCode,
  campus,
}: {
  classCode?: string | null;
  campus?: string | null;
}) {
  return (
    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
      {classCode && <span className="font-mono font-medium text-fg-secondary">{classCode}</span>}
      {classCode && campus && <span aria-hidden="true">·</span>}
      {campus && <span>{getCampusShortName(campus)}</span>}
    </p>
  );
}
