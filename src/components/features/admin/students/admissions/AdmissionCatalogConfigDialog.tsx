import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  ADMISSION_CAMPUSES_KEY,
  ADMISSION_CLASSES_KEY,
  PUBLIC_ADMISSION_CATALOG_KEY,
  useDeleteAdmissionCampus,
  useListAdmissionCampuses,
  useListTrainingClasses,
  useSetCampusTrainingClass,
  useUpsertAdmissionCampus,
  useUpsertTrainingClass,
  type ApiAdmissionCampus,
  type ApiTrainingClass,
} from '@/api/admissions';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Button } from '@/components/ui/button';
import { Checkbox, Tabs } from '@/components/ui/premium-controls';
import { GPLX_CLASSES_ORDERED } from '@/components/features/admissions/admissions-domain';
import { StatusBadge } from '@/components/features/admin/common';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/stores/auth';
import { normalizeFieldName, validationDetails } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';

interface ClassDraft {
  isNew: boolean;
  code: string;
  name: string;
  short_label: string;
  license_class: string;
  legal_basis: string;
  min_age: string;
  seniority_years: string;
  safe_km: string;
  training_days: string;
  allowed_existing_classes: string;
  vehicle_desc: string;
  duration_label: string;
  curriculum_desc: string;
  tuition_fee: string;
  sort_order: string;
  is_active: boolean;
  online_enabled: boolean;
}

interface CampusDraft {
  isNew: boolean;
  code: string;
  short_name: string;
  name: string;
  address: string;
  phone: string;
  official_code: string;
  sort_order: string;
  is_active: boolean;
  class_codes: string[];
}

const CAMPUS_FORM_FIELDS = new Set([
  'code', 'short_name', 'name', 'address', 'phone', 'official_code', 'sort_order',
  'class_codes', 'is_active',
]);

const COMMON_PRIMARY_CODES = ['A1', 'A', 'B.01', 'B', 'C1', 'C', 'D'];

function toClassDraft(tc?: ApiTrainingClass): ClassDraft {
  if (!tc) {
    return {
      isNew: true,
      code: '',
      name: '',
      short_label: '',
      license_class: '',
      legal_basis: '',
      min_age: '18',
      seniority_years: '0',
      safe_km: '0',
      training_days: '90',
      allowed_existing_classes: '',
      vehicle_desc: '',
      duration_label: '',
      curriculum_desc: '',
      tuition_fee: '',
      sort_order: '50',
      is_active: true,
      online_enabled: true,
    };
  }
  return {
    isNew: false,
    code: tc.code,
    name: tc.name,
    short_label: tc.short_label ?? '',
    license_class: tc.license_class,
    legal_basis: tc.legal_basis ?? '',
    min_age: String(tc.min_age),
    seniority_years: String(tc.seniority_years),
    safe_km: String(tc.safe_km),
    training_days: String(tc.training_days),
    allowed_existing_classes: tc.allowed_existing_classes ?? '',
    vehicle_desc: tc.vehicle_desc ?? '',
    duration_label: tc.duration_label ?? '',
    curriculum_desc: tc.curriculum_desc ?? '',
    tuition_fee: tc.tuition_fee != null ? String(tc.tuition_fee) : '',
    sort_order: String(tc.sort_order),
    is_active: tc.is_active,
    online_enabled: tc.online_enabled,
  };
}

function toCampusDraft(
  cp: ApiAdmissionCampus | undefined,
  defaultClassCodes: string[],
): CampusDraft {
  if (!cp) {
    return {
      isNew: true,
      code: '',
      short_name: '',
      name: '',
      address: '',
      phone: '',
      official_code: '',
      sort_order: '30',
      is_active: true,
      class_codes: [...defaultClassCodes],
    };
  }
  return {
    isNew: false,
    code: cp.code,
    short_name: cp.short_name,
    name: cp.name,
    address: cp.address,
    phone: cp.phone,
    official_code: cp.official_code ?? '',
    sort_order: String(cp.sort_order),
    is_active: cp.is_active,
    class_codes: [...(cp.class_codes ?? [])],
  };
}

export function AdmissionCatalogManager({
  defaultSection = 'campuses',
  embedded = false,
}: {
  defaultSection?: 'campuses' | 'classes';
  embedded?: boolean;
}) {
  const permissions = useAuthStore((s) => s.permissions);
  const canManage =
    permissions.has('setting:manage') || permissions.has('course:manage');

  const [section, setSection] = useState<'classes' | 'campuses'>(defaultSection);
  const [selectedCampusScope, setSelectedCampusScope] = useState<string>('');
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'online' | 'active'>('active');

  const classesQuery = useListTrainingClasses();
  const campusesQuery = useListAdmissionCampuses();
  const upsertClass = useUpsertTrainingClass();
  const upsertCampus = useUpsertAdmissionCampus();
  const deleteCampus = useDeleteAdmissionCampus();
  const setCampusClass = useSetCampusTrainingClass();

  const [editingClass, setEditingClass] = useState<ClassDraft | null>(null);
  const [editingCampus, setEditingCampus] = useState<CampusDraft | null>(null);
  const [campusErrors, setCampusErrors] = useState<Record<string, string>>({});
  const [deletingCampus, setDeletingCampus] = useState<ApiAdmissionCampus | null>(null);

  const classes = useMemo(() => classesQuery.data?.data ?? [], [classesQuery.data]);
  const campuses = useMemo(() => campusesQuery.data?.data ?? [], [campusesQuery.data]);
  const activeClasses = useMemo(() => classes.filter((c) => c.is_active), [classes]);

  // Default selectedCampusScope to the first campus as soon as campuses load
  useEffect(() => {
    if (!selectedCampusScope && campuses.length > 0) {
      setSelectedCampusScope(campuses[0].code);
    } else if (
      selectedCampusScope &&
      selectedCampusScope !== '__GLOBAL__' &&
      campuses.length > 0 &&
      !campuses.some((c) => c.code === selectedCampusScope)
    ) {
      setSelectedCampusScope(campuses[0].code);
    }
  }, [campuses, selectedCampusScope]);

  const activeCampusObj = useMemo(
    () =>
      selectedCampusScope && selectedCampusScope !== '__GLOBAL__'
        ? campuses.find((c) => c.code === selectedCampusScope) ?? null
        : null,
    [campuses, selectedCampusScope],
  );

  const activeCampusEnabledSet = useMemo(
    () => new Set((activeCampusObj?.class_codes ?? []).map((c) => c.toUpperCase())),
    [activeCampusObj],
  );

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return classes.filter((tc) => {
      const enabledInScope = activeCampusObj
        ? activeCampusEnabledSet.has(tc.code.toUpperCase())
        : (tc.campus_codes?.length ?? 0) > 0 || tc.online_enabled;
      if (filterMode === 'online' && !enabledInScope) return false;
      if (filterMode === 'active' && !tc.is_active) return false;
      if (!q) return true;
      return (
        tc.code.toLowerCase().includes(q) ||
        tc.name.toLowerCase().includes(q) ||
        tc.license_class.toLowerCase().includes(q) ||
        (tc.short_label ?? '').toLowerCase().includes(q)
      );
    });
  }, [classes, search, filterMode, activeCampusObj, activeCampusEnabledSet]);

  const invalidateCatalog = () => {
    void queryClient.invalidateQueries({ queryKey: [ADMISSION_CLASSES_KEY] });
    void queryClient.invalidateQueries({ queryKey: [ADMISSION_CAMPUSES_KEY] });
    void queryClient.invalidateQueries({ queryKey: PUBLIC_ADMISSION_CATALOG_KEY });
  };

  const handleToggleClassForCampus = async (campus: ApiAdmissionCampus, tc: ApiTrainingClass) => {
    if (!canManage) return;
    const currentlyEnabled = (campus.class_codes ?? []).some(
      (c) => c.toUpperCase() === tc.code.toUpperCase(),
    );
    try {
      await setCampusClass.mutateAsync({
        campusCode: campus.code,
        classCode: tc.code,
        onlineEnabled: !currentlyEnabled,
      });
      invalidateCatalog();
      toast.success(
        !currentlyEnabled
          ? `Đã bật hạng ${tc.code} cho cơ sở ${campus.short_name}`
          : `Đã ẩn hạng ${tc.code} khỏi cơ sở ${campus.short_name}`,
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleToggleCampusActive = async (cp: ApiAdmissionCampus) => {
    if (!canManage) return;
    try {
      await upsertCampus.mutateAsync({
        code: cp.code,
        data: {
          short_name: cp.short_name,
          name: cp.name,
          address: cp.address,
          phone: cp.phone,
          sort_order: cp.sort_order,
          is_active: !cp.is_active,
        },
      });
      invalidateCatalog();
      toast.success(
        !cp.is_active
          ? `Đã mở lại nơi ghi danh ${cp.short_name}`
          : `Đã tạm ẩn nơi ghi danh ${cp.short_name} khỏi trang Tuyển sinh`,
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSaveClass = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;
    const cleanCode = editingClass.code.trim();
    if (!cleanCode || !editingClass.name.trim() || !editingClass.license_class.trim()) {
      toast.error('Vui lòng nhập đủ mã hạng, tên hạng và hạng giấy phép lái xe.');
      return;
    }
    try {
      await upsertClass.mutateAsync({
        code: cleanCode,
        data: {
          name: editingClass.name.trim(),
          short_label: editingClass.short_label.trim() || null,
          license_class: editingClass.license_class.trim().toUpperCase(),
          legal_basis: editingClass.legal_basis.trim() || null,
          min_age: Number(editingClass.min_age) || 18,
          seniority_years: Number(editingClass.seniority_years) || 0,
          safe_km: Number(editingClass.safe_km) || 0,
          training_days: Number(editingClass.training_days) || 0,
          allowed_existing_classes: editingClass.allowed_existing_classes.trim() || null,
          vehicle_desc: editingClass.vehicle_desc.trim() || null,
          duration_label: editingClass.duration_label.trim() || null,
          curriculum_desc: editingClass.curriculum_desc.trim() || null,
          tuition_fee: editingClass.tuition_fee.trim()
            ? Number(editingClass.tuition_fee.replace(/\D/g, ''))
            : null,
          sort_order: Number(editingClass.sort_order) || 100,
          is_active: editingClass.is_active,
          online_enabled: editingClass.online_enabled,
        },
      });
      if (editingClass.isNew && activeCampusObj && editingClass.online_enabled) {
        await setCampusClass.mutateAsync({
          campusCode: activeCampusObj.code,
          classCode: cleanCode,
          onlineEnabled: true,
        });
      }
      invalidateCatalog();
      setEditingClass(null);
      toast.success(`Đã lưu cấu hình hạng ${cleanCode}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSaveCampus = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCampus || upsertCampus.isPending) return;
    setCampusErrors({});
    const cleanCode = editingCampus.code.trim().toUpperCase();
    const officialCode = editingCampus.official_code.trim();
    if (officialCode !== '' && !/^[0-9]{5}$/.test(officialCode)) {
      setCampusErrors({ official_code: 'Mã do Sở Xây dựng cấp phải gồm đúng 5 chữ số.' });
      return;
    }
    if (
      !cleanCode ||
      !editingCampus.short_name.trim() ||
      !editingCampus.name.trim() ||
      !editingCampus.address.trim() ||
      !editingCampus.phone.trim()
    ) {
      toast.error('Vui lòng nhập đầy đủ mã cơ sở, tên, địa chỉ và số điện thoại.');
      return;
    }
    try {
      await upsertCampus.mutateAsync({
        code: cleanCode,
        data: {
          short_name: editingCampus.short_name.trim(),
          name: editingCampus.name.trim(),
          address: editingCampus.address.trim(),
          phone: editingCampus.phone.trim(),
          official_code: officialCode,
          sort_order: Number(editingCampus.sort_order) || 100,
          is_active: editingCampus.is_active,
          class_codes: editingCampus.class_codes,
        },
      });
      invalidateCatalog();
      setSelectedCampusScope(cleanCode);
      setEditingCampus(null);
      toast.success(`Đã lưu nơi ghi danh ${cleanCode} và danh mục hạng của cơ sở`);
    } catch (err) {
      const fields = Object.fromEntries(validationDetails(err).flatMap(({ field, message }) => {
        const key = normalizeFieldName(field ?? '');
        return CAMPUS_FORM_FIELDS.has(key) && message ? [[key, message] as const] : [];
      }));
      if (Object.keys(fields).length) {
        setCampusErrors(fields);
      } else {
        toast.error(getErrorMessage(err));
      }
    }
  };

  const defaultNewCampusClasses = useMemo(
    () =>
      activeClasses
        .filter((c) => COMMON_PRIMARY_CODES.includes(c.code.toUpperCase()))
        .map((c) => c.code),
    [activeClasses],
  );

  return (
    <div className="space-y-4">
      <Tabs
        label="Nhóm cấu hình tuyển sinh"
        value={section}
        onChange={setSection}
        items={[
          { value: 'campuses', label: `Nơi ghi danh / Cơ sở (${campuses.length})` },
          { value: 'classes', label: 'Danh mục hạng đào tạo theo cơ sở' },
        ]}
      />

      {section === 'campuses' ? (
        editingCampus ? (
          <form onSubmit={(e) => void handleSaveCampus(e)} className="space-y-4 rounded-xl border p-4">
            <h3 className="border-b pb-2 font-semibold">
              {editingCampus.isNew
                ? 'Thêm nơi ghi danh / cơ sở mới'
                : `Chỉnh sửa nơi ghi danh ${editingCampus.code}`}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Mã nơi ghi danh"
                required
                error={campusErrors.code}
                hint="Mã ngắn dùng để gắn khóa học & hạng xe theo cơ sở (VD: CS1, CS2, TA, BL)"
              >
                <Input
                  disabled={!editingCampus.isNew}
                  placeholder="VD: CS1, CS2"
                  value={editingCampus.code}
                  onChange={(e) => setEditingCampus({ ...editingCampus, code: e.target.value })}
                />
              </Field>
              <Field label="Tên gọi tắt" required error={campusErrors.short_name}>
                <Input
                  placeholder="VD: Cơ sở 1, Cơ sở 2"
                  value={editingCampus.short_name}
                  onChange={(e) =>
                    setEditingCampus({ ...editingCampus, short_name: e.target.value })
                  }
                />
              </Field>
              <Field
                label="Tên trường / đơn vị & điểm ghi danh hiển thị trên thẻ chọn"
                required
                error={campusErrors.name}
                className="sm:col-span-2"
              >
                <Input
                  placeholder="VD: Trường ... – Trung tâm đào tạo lái xe"
                  value={editingCampus.name}
                  onChange={(e) => setEditingCampus({ ...editingCampus, name: e.target.value })}
                />
              </Field>
              <Field label="Địa chỉ tiếp nhận hồ sơ" required error={campusErrors.address} className="sm:col-span-2">
                <Input
                  placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố"
                  value={editingCampus.address}
                  onChange={(e) =>
                    setEditingCampus({ ...editingCampus, address: e.target.value })
                  }
                />
              </Field>
              <Field label="Số điện thoại tuyển sinh của cơ sở" required error={campusErrors.phone}>
                <Input
                  placeholder="02xx xxx xxx"
                  value={editingCampus.phone}
                  onChange={(e) => setEditingCampus({ ...editingCampus, phone: e.target.value })}
                />
              </Field>
              <Field
                label="Mã do Sở Xây dựng cấp"
                error={campusErrors.official_code}
                hint="Mã chính thức của khóa và học viên bắt đầu bằng mã này"
              >
                <Input
                  inputMode="numeric"
                  placeholder="Ví dụ: 12345"
                  value={editingCampus.official_code}
                  onChange={(e) => {
                    setCampusErrors((errors) => ({ ...errors, official_code: '' }));
                    setEditingCampus({ ...editingCampus, official_code: e.target.value });
                  }}
                />
              </Field>
              <Field label="Thứ tự hiển thị" error={campusErrors.sort_order}>
                <Input
                  type="number"
                  value={editingCampus.sort_order}
                  onChange={(e) =>
                    setEditingCampus({ ...editingCampus, sort_order: e.target.value })
                  }
                />
              </Field>
            </div>

            {/* Per-Campus Training Classes Selection */}
            <fieldset className="space-y-2.5 rounded-xl border bg-muted/20 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <legend className="text-xs font-bold uppercase tracking-wider text-foreground">
                  Các hạng đào tạo mở tuyển sinh tại cơ sở này ({editingCampus.class_codes.length}{' '}
                  hạng)
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() =>
                      setEditingCampus({
                        ...editingCampus,
                        class_codes: [...defaultNewCampusClasses],
                      })
                    }
                  >
                    Chọn hạng phổ biến (A1, B, C1, D...)
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() =>
                      setEditingCampus({
                        ...editingCampus,
                        class_codes: activeClasses.map((c) => c.code),
                      })
                    }
                  >
                    Chọn tất cả
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => setEditingCampus({ ...editingCampus, class_codes: [] })}
                  >
                    Bỏ chọn hết
                  </Button>
                </div>
              </div>
              <div className="grid max-h-48 gap-2 overflow-auto pr-1 sm:grid-cols-3">
                {activeClasses.map((tc) => {
                  const checked = editingCampus.class_codes.some(
                    (c) => c.toUpperCase() === tc.code.toUpperCase(),
                  );
                  return (
                    <label
                      key={tc.code}
                      className={`flex cursor-pointer items-start gap-2 rounded-lg border p-2 text-xs transition ${
                        checked
                          ? 'border-primary bg-primary/10 text-foreground'
                          : 'border-border bg-card text-foreground'
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...editingCampus.class_codes, tc.code]
                            : editingCampus.class_codes.filter(
                                (c) => c.toUpperCase() !== tc.code.toUpperCase(),
                              );
                          setEditingCampus({ ...editingCampus, class_codes: next });
                        }}
                      />
                      <span className="min-w-0">
                        <strong className="font-mono">{tc.code}</strong> —{' '}
                        {tc.short_label || tc.name}
                      </span>
                    </label>
                  );
                })}
              </div>
              {campusErrors.class_codes && (
                <p role="alert" className="text-xs text-destructive">{campusErrors.class_codes}</p>
              )}
            </fieldset>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editingCampus.is_active}
                onChange={(e) =>
                  setEditingCampus({ ...editingCampus, is_active: e.target.checked })
                }
              />
              Đang mở tiếp nhận hồ sơ trực tuyến tại nơi ghi danh này
            </label>
            {campusErrors.is_active && (
              <p role="alert" className="text-xs text-destructive">{campusErrors.is_active}</p>
            )}
            <div className="flex justify-end gap-2 border-t pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={upsertCampus.isPending}
                onClick={() => setEditingCampus(null)}
              >
                Huỷ
              </Button>
              <Button type="submit" disabled={upsertCampus.isPending}>
                Lưu nơi ghi danh
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                Khai báo các điểm tiếp nhận hồ sơ của trường/trung tâm và các hạng xe được phép
                tuyển sinh riêng tại từng cơ sở trên trang <code>/tuyen-sinh</code>.
              </p>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => {
                    setCampusErrors({});
                    setEditingCampus(toCampusDraft(undefined, defaultNewCampusClasses));
                  }}
                >
                  <Plus size={15} />
                  Thêm nơi ghi danh
                </Button>
              )}
            </div>
            <div className="overflow-auto rounded-xl border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/80 text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2.5">Mã</th>
                    <th className="px-3 py-2.5">Mã chính thức</th>
                    <th className="px-3 py-2.5">Tên trường / Điểm ghi danh &amp; Địa chỉ</th>
                    <th className="px-3 py-2.5">Hạng đào tạo mở tại cơ sở</th>
                    <th className="px-3 py-2.5">Điện thoại</th>
                    <th className="px-3 py-2.5">Trạng thái</th>
                    {canManage && <th className="px-3 py-2.5 text-right">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {campuses.map((cp) => {
                    const codes = cp.class_codes ?? [];
                    const previewCodes = codes.slice(0, 6);
                    return (
                      <tr key={cp.code} className="hover:bg-muted/30">
                        <td className="px-3 py-2.5 font-mono font-semibold">{cp.code}</td>
                        <td className="px-3 py-2.5 font-mono text-xs">{cp.official_code || '—'}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-foreground">
                            {cp.name}{' '}
                            <span className="font-normal text-xs text-muted-foreground">
                              ({cp.short_name})
                            </span>
                          </div>
                          <div className="text-xs text-muted-foreground">{cp.address}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {previewCodes.length > 0 ? (
                              previewCodes.map((c) => (
                                <span
                                  key={c}
                                  className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary"
                                >
                                  {c}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground">Chưa mở hạng nào</span>
                            )}
                            {codes.length > previewCodes.length && (
                              <span className="text-xs text-muted-foreground">
                                +{codes.length - previewCodes.length} hạng
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs">{cp.phone}</td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            disabled={!canManage || upsertCampus.isPending}
                            onClick={() => void handleToggleCampusActive(cp)}
                            className={canManage ? 'cursor-pointer' : undefined}
                            title="Bấm để bật hoặc tạm ẩn nơi ghi danh này"
                          >
                            <StatusBadge
                              label={cp.is_active ? 'Đang mở tiếp nhận' : 'Đang ẩn'}
                              tone={cp.is_active ? 'good' : 'muted'}
                            />
                          </button>
                        </td>
                        {canManage && (
                          <td className="px-3 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedCampusScope(cp.code);
                                  setSection('classes');
                                }}
                              >
                                <SlidersHorizontal size={13} />
                                Phân hạng
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setCampusErrors({});
                                  setEditingCampus(toCampusDraft(cp, defaultNewCampusClasses));
                                }}
                              >
                                <Pencil size={14} />
                                Sửa
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:bg-destructive-soft hover:text-destructive"
                                title={`Xoá nơi ghi danh ${cp.code}`}
                                onClick={() => setDeletingCampus(cp)}
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {campuses.length === 0 && (
                    <tr>
                      <td
                        colSpan={canManage ? 7 : 6}
                        className="px-3 py-6 text-center text-muted-foreground"
                      >
                        Chưa có nơi ghi danh nào. Bấm “Thêm nơi ghi danh” để khai báo cơ sở của
                        trường.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : editingClass ? (
        <form onSubmit={(e) => void handleSaveClass(e)} className="space-y-4 rounded-xl border p-4">
          <div className="flex items-center justify-between border-b pb-2">
            <h3 className="font-semibold">
              {editingClass.isNew
                ? 'Thêm hạng đào tạo mới vào danh mục'
                : `Chỉnh sửa thông số quy chuẩn hạng ${editingClass.code}`}
            </h3>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Mã hạng đào tạo" required>
              <Input
                disabled={!editingClass.isNew}
                placeholder="VD: B, C1, D, B-D2"
                value={editingClass.code}
                onChange={(e) => setEditingClass({ ...editingClass, code: e.target.value })}
              />
            </Field>
            <Field label="Hạng GPLX cấp ra" required>
              <Input
                placeholder="VD: B, C1, D, D2"
                value={editingClass.license_class}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, license_class: e.target.value })
                }
              />
            </Field>
            <Field label="Nhãn ngắn trên thẻ">
              <Input
                placeholder="VD: B số sàn, Hạng C1"
                value={editingClass.short_label}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, short_label: e.target.value })
                }
              />
            </Field>
            <Field label="Tên hiển thị hạng đào tạo" required className="sm:col-span-2">
              <Input
                placeholder="Hạng B số sàn"
                value={editingClass.name}
                onChange={(e) => setEditingClass({ ...editingClass, name: e.target.value })}
              />
            </Field>
            <Field label="Căn cứ pháp lý">
              <Input
                placeholder="Văn bản căn cứ hiện hành"
                value={editingClass.legal_basis}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, legal_basis: e.target.value })
                }
              />
            </Field>
            <Field label="Tuổi tối thiểu" required>
              <Input
                type="number"
                min={16}
                max={70}
                value={editingClass.min_age}
                onChange={(e) => setEditingClass({ ...editingClass, min_age: e.target.value })}
              />
            </Field>
            <Field label="Thâm niên nâng hạng (năm)">
              <Input
                type="number"
                min={0}
                max={40}
                value={editingClass.seniority_years}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, seniority_years: e.target.value })
                }
              />
            </Field>
            <Field label="Km lái xe an toàn tối thiểu">
              <Input
                type="number"
                min={0}
                value={editingClass.safe_km}
                onChange={(e) => setEditingClass({ ...editingClass, safe_km: e.target.value })}
              />
            </Field>
            <Field label="Số ngày đào tạo dự kiến">
              <Input
                type="number"
                min={0}
                value={editingClass.training_days}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, training_days: e.target.value })
                }
              />
            </Field>
            <Field
              label="Các hạng GPLX gốc được phép nâng lên"
              hint="Chọn các hạng gốc hợp lệ — bỏ trống nếu là hạng học mới"
              className="sm:col-span-2"
            >
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 rounded-[8px] border border-input bg-card px-3 py-2">
                {GPLX_CLASSES_ORDERED.map((lic) => {
                  const selected = editingClass.allowed_existing_classes
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  return (
                    <Checkbox
                      key={lic}
                      label={lic}
                      checked={selected.includes(lic)}
                      onChange={(e) => {
                        const next = e.target.checked
                          ? [...selected, lic]
                          : selected.filter((s) => s !== lic);
                        setEditingClass({
                          ...editingClass,
                          allowed_existing_classes: next.join(','),
                        });
                      }}
                    />
                  );
                })}
              </div>
            </Field>
            <Field label="Mô tả loại phương tiện (trên thẻ tuyển sinh)" className="sm:col-span-2">
              <Input
                placeholder="Ô tô con đến 8 chỗ ngồi, số sàn"
                value={editingClass.vehicle_desc}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, vehicle_desc: e.target.value })
                }
              />
            </Field>
            <Field label="Nhãn thời lượng học">
              <Input
                placeholder="3 tháng · 228 giờ"
                value={editingClass.duration_label}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, duration_label: e.target.value })
                }
              />
            </Field>
            <Field label="Tóm tắt chương trình đào tạo" className="sm:col-span-2">
              <Input
                placeholder="152 giờ lý thuyết · 76 giờ thực hành · 1.050 km"
                value={editingClass.curriculum_desc}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, curriculum_desc: e.target.value })
                }
              />
            </Field>
            <Field label="Thứ tự ưu tiên hiển thị">
              <Input
                type="number"
                value={editingClass.sort_order}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, sort_order: e.target.value })
                }
              />
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 pt-1 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={editingClass.is_active}
                onChange={(e) =>
                  setEditingClass({ ...editingClass, is_active: e.target.checked })
                }
              />
              Hạng đang còn hiệu lực áp dụng theo quy định
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t pt-3">
            <Button type="button" variant="outline" onClick={() => setEditingClass(null)}>
              Huỷ
            </Button>
            <Button type="submit" disabled={upsertClass.isPending || setCampusClass.isPending}>
              Lưu cấu hình hạng
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          {/* Campus Switcher Pills for Per-Campus Training Classes */}
          <div className="rounded-xl border border-primary/25 bg-primary/5 p-3">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-primary">
              Chọn cơ sở ghi danh để bật / tắt hạng đào tạo tương ứng
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {campuses.map((cp) => {
                const active = selectedCampusScope === cp.code;
                const count = cp.class_codes?.length ?? 0;
                return (
                  <button
                    key={cp.code}
                    type="button"
                    onClick={() => setSelectedCampusScope(cp.code)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-primary bg-primary text-white shadow-sm'
                        : 'border-border bg-white text-foreground hover:border-primary'
                    }`}
                  >
                    <span>
                      {cp.code} — {cp.short_name}
                    </span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                        active ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {count} hạng
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setSelectedCampusScope('__GLOBAL__')}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  selectedCampusScope === '__GLOBAL__' || campuses.length === 0
                    ? 'border-slate-800 bg-slate-800 text-white shadow-sm'
                    : 'border-border bg-white text-muted-foreground hover:border-slate-500'
                }`}
              >
                Quy chuẩn hạng chung ({classes.length})
              </button>
            </div>
            {activeCampusObj && (
              <p className="mt-2 text-xs text-primary">
                Đang cấu hình danh mục hạng mở tuyển sinh riêng cho:{' '}
                <strong>{activeCampusObj.name}</strong> ({activeCampusObj.short_name}). Bấm vào cột{' '}
                <strong>Mở tại {activeCampusObj.short_name}</strong> để bật hoặc ẩn từng hạng ở cơ
                sở này.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Input
                className="w-60"
                placeholder="Tìm mã hạng, tên hạng..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Select
                className="w-56"
                value={filterMode}
                onChange={(e) =>
                  setFilterMode(e.target.value as 'all' | 'online' | 'active')
                }
              >
                <option value="active">Hạng đang còn hiệu lực</option>
                <option value="online">
                  {activeCampusObj
                    ? `Đang mở tại ${activeCampusObj.short_name}`
                    : 'Đang mở tuyển sinh online'}
                </option>
                <option value="all">Tất cả (gồm hạng cũ)</option>
              </Select>
            </div>
            {canManage && (
              <Button size="sm" onClick={() => setEditingClass(toClassDraft())}>
                <Plus size={15} />
                Thêm hạng đào tạo
              </Button>
            )}
          </div>

          <div
            className={`${embedded ? 'max-h-[60dvh]' : 'max-h-[52dvh]'} overflow-auto rounded-xl border`}
          >
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-muted/80 text-xs uppercase text-muted-foreground backdrop-blur">
                <tr>
                  <th className="px-3 py-2.5">Mã hạng</th>
                  <th className="px-3 py-2.5">Tên hạng đào tạo</th>
                  <th className="px-3 py-2.5">Tuổi tối thiểu</th>
                  <th className="px-3 py-2.5">Điều kiện nâng hạng</th>
                  <th className="px-3 py-2.5">
                    {activeCampusObj ? `Mở tại ${activeCampusObj.short_name}` : 'Các cơ sở đang mở'}
                  </th>
                  {canManage && <th className="px-3 py-2.5 text-right">Thông số hạng</th>}
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredClasses.map((tc) => {
                  const enabledAtActiveCampus = activeCampusObj
                    ? activeCampusEnabledSet.has(tc.code.toUpperCase())
                    : false;
                  const classCampuses = tc.campus_codes ?? [];
                  return (
                    <tr key={tc.code} className="hover:bg-muted/30">
                      <td className="px-3 py-2 font-mono font-semibold">{tc.code}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-foreground">{tc.name}</div>
                        {tc.vehicle_desc && (
                          <div className="text-xs text-muted-foreground">{tc.vehicle_desc}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 font-semibold">{tc.min_age} tuổi</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {tc.is_upgrade ? (
                          <>
                            {tc.allowed_existing_classes
                              ? `Từ: ${tc.allowed_existing_classes}`
                              : 'Nâng hạng'}
                            {tc.seniority_years > 0 ? ` · ${tc.seniority_years} năm` : ''}
                            {tc.safe_km > 0
                              ? ` · ${tc.safe_km.toLocaleString('vi-VN')} km`
                              : ''}
                          </>
                        ) : (
                          'Học mới'
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {activeCampusObj ? (
                          <button
                            type="button"
                            disabled={!canManage || !tc.is_active || setCampusClass.isPending}
                            onClick={() => void handleToggleClassForCampus(activeCampusObj, tc)}
                            className={canManage && tc.is_active ? 'cursor-pointer' : undefined}
                            title={
                              tc.is_active
                                ? `Bấm để bật hoặc ẩn hạng ${tc.code} tại ${activeCampusObj.short_name}`
                                : 'Hạng cũ đã ngừng hiệu lực'
                            }
                          >
                            <StatusBadge
                              label={
                                enabledAtActiveCampus
                                  ? `Đang mở (${activeCampusObj.code})`
                                  : 'Đang ẩn'
                              }
                              tone={enabledAtActiveCampus ? 'good' : 'muted'}
                            />
                          </button>
                        ) : classCampuses.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {classCampuses.map((cc) => (
                              <span
                                key={cc}
                                className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary"
                              >
                                {cc}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <StatusBadge label="Chưa mở ở cơ sở nào" tone="muted" />
                        )}
                      </td>
                      {canManage && (
                        <td className="px-3 py-2 text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingClass(toClassDraft(tc))}
                          >
                            <Pencil size={14} />
                            Sửa
                          </Button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filteredClasses.length === 0 && (
                  <tr>
                    <td
                      colSpan={canManage ? 6 : 5}
                      className="px-3 py-6 text-center text-muted-foreground"
                    >
                      Không có hạng đào tạo khớp bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingCampus)}
        onOpenChange={(open) => !open && setDeletingCampus(null)}
        tone="destructive"
        confirmLabel="Xoá nơi ghi danh"
        title={`Xoá nơi ghi danh ${deletingCampus?.code ?? ''}?`}
        description={`Nơi ghi danh "${deletingCampus?.name ?? ''}" sẽ bị xoá khỏi danh sách tuyển sinh. Nếu cơ sở này đã có hồ sơ đăng ký liên kết, hệ thống sẽ giữ lại và bạn có thể bấm chuyển trạng thái sang "Đang ẩn".`}
        pending={deleteCampus.isPending}
        onConfirm={async () => {
          if (!deletingCampus) return;
          try {
            await deleteCampus.mutateAsync(deletingCampus.code);
            invalidateCatalog();
            setDeletingCampus(null);
            toast.success(`Đã xoá nơi ghi danh ${deletingCampus.code}`);
          } catch (err) {
            setDeletingCampus(null);
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </div>
  );
}

export function AdmissionCatalogConfigDialog({ onClose }: { onClose: () => void }) {
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Cấu hình nơi ghi danh & danh mục hạng theo cơ sở"
      description="Quản lý các cơ sở tiếp nhận hồ sơ của trường và phân quyền danh mục hạng xe mở đăng ký trực tuyến riêng cho từng cơ sở trên trang /tuyen-sinh."
      className="max-w-5xl"
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <AdmissionCatalogManager defaultSection="campuses" />
    </FormDialog>
  );
}
