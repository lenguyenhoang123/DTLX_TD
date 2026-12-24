function formatNumber(value: number): string {
  return value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

function usableNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export interface QuotaFormulaRow {
  key: string;
  label: string;
  points?: number | null;
  prev_remainder?: number | null;
}

/**
 * Công thức phân bổ bằng số liệu thật của kỳ hiện tại.
 * Không tự tính lại số suất; mọi kết quả hiển thị lấy từ máy chủ.
 */
export function QuotaFormula({
  target,
  totalPoints,
  rows,
}: {
  target?: number | null;
  totalPoints?: number | null;
  rows: readonly QuotaFormulaRow[];
}) {
  const validTarget = usableNumber(target) && target > 0 ? target : null;
  const validTotalPoints =
    usableNumber(totalPoints) && totalPoints > 0 ? totalPoints : null;

  if (validTarget === null || validTotalPoints === null) {
    return (
      <div className="space-y-1 rounded-md border bg-muted/30 p-3 text-sm">
        <p className="font-medium text-foreground">
          Suất lấy phần nguyên, phần lẻ chuyển sang kỳ sau
        </p>
        <p className="text-muted-foreground">Chưa đủ dữ liệu để tính</p>
      </div>
    );
  }

  const formulaRows = rows.flatMap((row) =>
    usableNumber(row.points) ? [{ ...row, points: row.points }] : [],
  );

  return (
    <div className="space-y-1.5 rounded-md border bg-muted/30 p-3 text-sm">
      <p className="text-foreground">
        <span className="font-semibold">Công thức phân bổ:</span> (Điểm nhà đầu tư ×{' '}
        <b>{formatNumber(validTarget)}</b> / <b>{formatNumber(validTotalPoints)}</b>) +
        Phần lẻ khoá trước
      </p>
      <p className="font-medium text-foreground">
        Suất lấy phần nguyên, phần lẻ chuyển sang kỳ sau
      </p>
      {formulaRows.length > 0 && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">Áp dụng:</span>{' '}
          {formulaRows.map((row, index) => (
            <span key={row.key}>
              {index > 0 ? '; ' : ''}
              <span className="font-medium text-foreground">{row.label}</span>:{' '}
              ({formatNumber(row.points)} × {formatNumber(validTarget)} /{' '}
              {formatNumber(validTotalPoints)}) +{' '}
              {formatNumber(usableNumber(row.prev_remainder) ? row.prev_remainder : 0)}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** Ghi chú làm tròn và quy tắc xe hết hạn giấy phép theo cách tính của máy chủ. */
export function QuotaNotes() {
  return (
    <div className="space-y-1 text-xs leading-relaxed text-muted-foreground">
      <p>
        <span className="font-semibold text-foreground">Đang đào tạo:</span> học viên của nhà đầu tư ở mọi khoá, đã khai
        giảng và chưa đạt sát hạch (bước 3 đến 8), tính đến lúc xem.
      </p>
      <p>
        <span className="font-semibold text-foreground">Quy tắc làm tròn:</span> Suất lấy
        phần nguyên, phần lẻ chuyển sang kỳ sau. Phần lẻ của mỗi nhà đầu tư được tính
        theo tỷ lệ điểm, lấy tối đa 2 chữ số thập phân (bỏ phần dư dưới 0,01, không làm
        tròn lên) rồi cộng phần lẻ khoá trước; phần nguyên là số suất được nộp, phần lẻ
        còn lại chuyển sang kỳ sau.
      </p>
      <p>
        <span className="font-semibold text-foreground">Xe hết hạn giấy phép:</span> Xe
        đã xoá hoặc có giấy phép hết hạn trước ngày hôm nay không được tính điểm; giáo
        viên gắn với xe đó cũng không được tính, kể cả khi giáo viên đang hoạt động và
        chứng chỉ còn hạn. Xe còn hạn đến hết ngày hôm nay vẫn được tính.
      </p>
    </div>
  );
}
