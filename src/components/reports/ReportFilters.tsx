import { Search } from "lucide-react";
import type { ReportStatus } from "../../api/reports.api";

interface Props {
  q: string;
  status: ReportStatus | "";
  period: string;
  unit: string;
  onChangeQ: (v: string) => void;
  onChangeStatus: (v: ReportStatus | "") => void;
  onChangePeriod: (v: string) => void;
  onChangeUnit: (v: string) => void;
}

export function ReportFilters({
  q,
  status,
  period,
  unit,
  onChangeQ,
  onChangeStatus,
  onChangePeriod,
  onChangeUnit,
}: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="relative flex-1 min-w-52">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          type="text"
          value={q}
          onChange={(e) => onChangeQ(e.target.value)}
          placeholder="Tìm theo tiêu đề, tóm tắt, đơn vị..."
          className="w-full rounded-lg border border-border bg-elevated py-2 pl-9 pr-3 text-sm text-foreground"
        />
      </div>
      <select
        value={status}
        onChange={(e) => onChangeStatus(e.target.value as ReportStatus | "")}
        className="rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-foreground"
      >
        <option value="">Tất cả trạng thái</option>
        <option value="draft">Bản nháp</option>
        <option value="submitted">Đã gửi duyệt</option>
        <option value="under_review">Đang rà soát</option>
        <option value="revision_required">Yêu cầu chỉnh sửa</option>
        <option value="approved">Đã phê duyệt</option>
        <option value="published">Đã công bố</option>
        <option value="archived">Đã lưu trữ</option>
      </select>
      <input
        type="text"
        value={period}
        onChange={(e) => onChangePeriod(e.target.value)}
        placeholder="Kỳ báo cáo (vd: HK1-2026)"
        className="w-40 rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-foreground"
      />
      <input
        type="text"
        value={unit}
        onChange={(e) => onChangeUnit(e.target.value)}
        placeholder="Đơn vị phụ trách"
        className="w-44 rounded-lg border border-border bg-elevated px-3 py-2 text-sm text-foreground"
      />
    </div>
  );
}
