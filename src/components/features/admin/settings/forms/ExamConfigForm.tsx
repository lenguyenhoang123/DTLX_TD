import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/shared/Field';
import { type JsonMap, num, type FormProps } from '@/components/features/admin/settings/settings-meta';
import { FormFooter } from '@/components/features/admin/settings/forms/FormFooter';

interface ScoreRow {
  part: string;
  score: string | number;
}

interface FeeCodeRow {
  purpose: string;
  code: string;
}

// ORM-006 — exam.config.parts: catalog phần thi theo loại kỳ với
// điểm tối đa/điểm đạt (HDSD §4 "30/27").

interface PartRow {
  code: string;
  label: string;
  fee_code: string;
  max_score: string | number;
  pass_score: string | number;
}

interface PartGroup {
  key: string;
  rows: PartRow[];
}

export function ExamConfigForm({ initial, onSave, pending, canManage }: FormProps) {
  const scores = (initial.passing_scores ?? {}) as JsonMap;
  const fees = (initial.fee_codes ?? {}) as JsonMap;
  const parts = (initial.parts ?? {}) as Record<string, PartRow[]>;
  const [scoreRows, setScoreRows] = useState<ScoreRow[]>(() =>
    Object.entries(scores).map(([part, raw]) => ({ part, score: num(raw) })),
  );
  const [feeRows, setFeeRows] = useState<FeeCodeRow[]>(() =>
    Object.entries(fees).map(([purpose, raw]) => ({ purpose, code: String(raw ?? '') })),
  );
  const [partGroups, setPartGroups] = useState<PartGroup[]>(() =>
    Object.entries(parts).map(([key, rows]) => ({
      key,
      rows: (rows ?? []).map((p) => ({
        code: String(p.code ?? ''),
        label: String(p.label ?? ''),
        fee_code: String(p.fee_code ?? ''),
        max_score: p.max_score ?? '',
        pass_score: p.pass_score ?? '',
      })),
    })),
  );
  const [err, setErr] = useState('');
  const patchScore = (i: number, k: keyof ScoreRow, val: string | number) =>
    setScoreRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  const patchFee = (i: number, k: keyof FeeCodeRow, val: string) =>
    setFeeRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  const patchGroup = (gi: number, k: keyof PartGroup, val: string) =>
    setPartGroups((gs) => gs.map((g, j) => (j === gi ? { ...g, [k]: val } : g)));
  const patchPart = (gi: number, pi: number, k: keyof PartRow, val: string | number) =>
    setPartGroups((gs) =>
      gs.map((g, j) =>
        j === gi
          ? { ...g, rows: g.rows.map((r, x) => (x === pi ? { ...r, [k]: val } : r)) }
          : g,
      ),
    );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const filledScores = scoreRows.filter((r) => r.part.trim());
        if (filledScores.some((r) => num(r.score) < 0 || num(r.score) > 100)) {
          setErr('Điểm đạt phải trong khoảng 0–100.');
          return;
        }
        const filledFees = feeRows.filter((r) => r.purpose.trim() || r.code.trim());
        if (filledFees.some((r) => !r.purpose.trim() || !r.code.trim())) {
          setErr('Mục đích và mã phí không được để trống.');
          return;
        }
        // ORM-006 — validate parts catalog: code/label/fee_code bắt
        // buộc; điểm đạt không vượt điểm tối đa.
        for (const g of partGroups) {
          if (!g.key.trim()) {
            setErr('Khóa catalog phần thi không được để trống.');
            return;
          }
          for (const p of g.rows) {
            if (!p.code.trim() || !p.label.trim() || !p.fee_code.trim()) {
              setErr(`Phần thi trong "${g.key}" cần đủ mã/tên/mã phí.`);
              return;
            }
            const mx = num(p.max_score);
            const ps = num(p.pass_score);
            if (mx < 0 || ps < 0) {
              setErr(`Điểm phần thi "${p.code}" phải >= 0.`);
              return;
            }
            if (p.max_score !== '' && p.pass_score !== '' && ps > mx) {
              setErr(`Điểm đạt "${p.code}" vượt điểm tối đa.`);
              return;
            }
          }
        }
        setErr('');
        onSave({
          passing_scores: Object.fromEntries(
            filledScores.map((r) => [r.part.trim(), num(r.score)]),
          ),
          fee_codes: Object.fromEntries(
            filledFees.map((r) => [r.purpose.trim(), r.code.trim().toUpperCase()]),
          ),
          parts: Object.fromEntries(
            partGroups.map((g) => [
              g.key.trim(),
              g.rows.map((p) => ({
                code: p.code.trim(),
                label: p.label.trim(),
                fee_code: p.fee_code.trim(),
                ...(p.max_score !== '' ? { max_score: num(p.max_score) } : {}),
                ...(p.pass_score !== '' ? { pass_score: num(p.pass_score) } : {}),
              })),
            ]),
          ),
        });
      }}
    >
      <p className="text-xs text-muted-foreground">
        Cấu trúc điểm đạt từng phần thi + trỏ mã phí tại Cài đặt → Biểu phí — không đổi
        cách tính điểm/thu phí hiện hành (chờ Gate G3).
      </p>
      <fieldset className="space-y-2 rounded-md border p-3">
        <legend className="px-1 text-xs font-medium text-muted-foreground">
          Điểm đạt theo phần thi
        </legend>
        {scoreRows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
            <Field label="Phần thi" required>
              <Input
                value={r.part}
                placeholder="LT / H / Đ"
                onChange={(e) => patchScore(i, 'part', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            <Field label="Điểm đạt">
              <Input
                type="number"
                min={0}
                max={100}
                step="any"
                value={r.score}
                onChange={(e) => patchScore(i, 'score', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            {canManage && (
              <Button
                type="button"
                variant="ghost"
                className="ops-row-action justify-self-end"
                aria-label="Xoá phần thi"
                onClick={() => setScoreRows((rs) => rs.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        ))}
        {canManage && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setScoreRows((rs) => [...rs, { part: '', score: '' }])}
          >
            <Plus className="h-4 w-4" /> Thêm phần thi
          </Button>
        )}
      </fieldset>
      <fieldset className="space-y-2 rounded-md border p-3">
        <legend className="px-1 text-xs font-medium text-muted-foreground">
          Mapping mã phí (tham chiếu Biểu phí)
        </legend>
        {feeRows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-3">
            <Field label="Mục đích" required>
              <Input
                value={r.purpose}
                placeholder="exam_LH / absent / yard"
                onChange={(e) => patchFee(i, 'purpose', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            <Field label="Mã phí" required>
              <Input
                value={r.code}
                placeholder="EXAM_LH"
                onChange={(e) => patchFee(i, 'code', e.target.value)}
                disabled={!canManage}
              />
            </Field>
            {canManage && (
              <Button
                type="button"
                variant="ghost"
                className="ops-row-action justify-self-end"
                aria-label="Xoá liên kết phí"
                onClick={() => setFeeRows((rs) => rs.filter((_, j) => j !== i))}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            )}
          </div>
        ))}
        {canManage && (
          <Button
            type="button"
            variant="outline"
            onClick={() => setFeeRows((rs) => [...rs, { purpose: '', code: '' }])}
          >
            <Plus className="h-4 w-4" /> Thêm liên kết phí
          </Button>
        )}
      </fieldset>
      {/* ORM-006 — catalog phần thi + thứ tự thi: mã/tên/mã phí/
          điểm tối đa/điểm đạt ("30/27" theo HDSD §4). */}
      <fieldset className="space-y-3 rounded-md border p-3">
        <legend className="px-1 text-xs font-medium text-muted-foreground">
          Danh mục phần thi — thứ tự hiển thị là thứ tự thi
        </legend>
        {partGroups.map((g, gi) => (
          <div key={gi} className="space-y-2 rounded border p-2">
            <div className="flex items-end gap-2">
              <Field label="Loại kỳ" required className="w-56">
                <Input
                  value={g.key}
                  placeholder="OFFICIAL_EXAM / OFFICIAL_EXAM:C1 / GRADUATION"
                  onChange={(e) => patchGroup(gi, 'key', e.target.value)}
                  disabled={!canManage}
                />
              </Field>
              {canManage && (
                <Button
                  type="button"
                  variant="ghost"
                  aria-label="Xoá nhóm"
                  onClick={() => setPartGroups((gs) => gs.filter((_, j) => j !== gi))}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
            {g.rows.map((p, pi) => (
              <div
                key={pi}
                className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
              >
                <Field label="Mã phần" required>
                  <Input
                    value={p.code}
                    placeholder="LT"
                    onChange={(e) => patchPart(gi, pi, 'code', e.target.value)}
                    disabled={!canManage}
                  />
                </Field>
                <Field label="Tên" required>
                  <Input
                    value={p.label}
                    placeholder="Lý thuyết"
                    onChange={(e) => patchPart(gi, pi, 'label', e.target.value)}
                    disabled={!canManage}
                  />
                </Field>
                <Field label="Mã phí" required>
                  <Input
                    value={p.fee_code}
                    placeholder="L"
                    onChange={(e) => patchPart(gi, pi, 'fee_code', e.target.value)}
                    disabled={!canManage}
                  />
                </Field>
                <Field label="Điểm tối đa">
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={p.max_score}
                    placeholder="30"
                    onChange={(e) => patchPart(gi, pi, 'max_score', e.target.value)}
                    disabled={!canManage}
                  />
                </Field>
                <Field label="Điểm đạt">
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    value={p.pass_score}
                    placeholder="27"
                    onChange={(e) => patchPart(gi, pi, 'pass_score', e.target.value)}
                    disabled={!canManage}
                  />
                </Field>
                {canManage && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="ops-row-action justify-self-end"
                    aria-label="Xoá phần"
                    onClick={() =>
                      setPartGroups((gs) =>
                        gs.map((x, j) =>
                          j === gi
                            ? { ...x, rows: x.rows.filter((_, y) => y !== pi) }
                            : x,
                        ),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
            ))}
            {canManage && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setPartGroups((gs) =>
                    gs.map((x, j) =>
                      j === gi
                        ? {
                            ...x,
                            rows: [
                              ...x.rows,
                              { code: '', label: '', fee_code: '', max_score: '', pass_score: '' },
                            ],
                          }
                        : x,
                    ),
                  )
                }
              >
                <Plus className="h-4 w-4" /> Thêm phần
              </Button>
            )}
          </div>
        ))}
        {canManage && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setPartGroups((gs) => [...gs, { key: '', rows: [] }])
            }
          >
            <Plus className="h-4 w-4" /> Thêm nhóm kỳ
          </Button>
        )}
      </fieldset>
      <FormFooter err={err} pending={pending} canManage={canManage} />
    </form>
  );
}

// documents.rules — required[] + paper_not_allowed[] là danh sách
// doc_type (`[a-zA-Z0-9_-]{1,50}`); trống cả hai = quy tắc chưa cấu
// hình → dossier-status báo rules_configured=false.