import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';
import { RecordHistoryTab } from '@/components/features/admin/operations/audit/RecordHistoryTab';
import { SettingCard } from '@/components/features/admin/settings/SettingCard';

type HookHarness = {
  state: unknown[];
  dependencies: Array<readonly unknown[] | undefined>;
  effects: Array<() => void>;
  cursor: number;
};

const hookRuntime = vi.hoisted(() => ({ current: null as HookHarness | null }));

const mocks = vi.hoisted(() => ({
  historyVersion: 1,
  historyEmpty: false,
  historyCalls: [] as Array<{ entityType: string; entityId: string; enabled: boolean | undefined }>,
  setting: null as null | { id: string; version: number; value: Record<string, unknown> },
  historyFetching: false,
  mutateAsync: vi.fn(),
  formProps: null as null | { onSave: (value: Record<string, unknown>) => void },
  cancelQueries: vi.fn(),
  invalidateQueries: vi.fn(),
  setQueryData: vi.fn(),
}));

vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return {
    ...actual,
    useState: (initial: unknown) => {
      const harness = hookRuntime.current;
      if (!harness) throw new Error('A hook harness is required for this test.');
      const index = harness.cursor++;
      if (!(index in harness.state)) {
        harness.state[index] = typeof initial === 'function' ? (initial as () => unknown)() : initial;
      }
      const setState = (next: unknown | ((previous: unknown) => unknown)) => {
        harness.state[index] = typeof next === 'function'
          ? (next as (previous: unknown) => unknown)(harness.state[index])
          : next;
      };
      return [harness.state[index], setState];
    },
    useEffect: (effect: () => void, dependencies?: readonly unknown[]) => {
      const harness = hookRuntime.current;
      if (!harness) throw new Error('A hook harness is required for this test.');
      const index = harness.cursor++;
      const previous = harness.dependencies[index];
      const changed = !dependencies || !previous || dependencies.some((value, i) => !Object.is(value, previous[i]));
      harness.dependencies[index] = dependencies;
      if (changed) harness.effects.push(effect);
    },
  };
});

vi.mock('@/api/endpoints/settings/settings', () => ({
  useListRecordAuditLogs: (
    entityType: string,
    entityId: string,
    _params: unknown,
    options: { query?: { enabled?: boolean } },
  ) => {
    mocks.historyCalls.push({ entityType, entityId, enabled: options.query?.enabled });
    return {
      data: {
        data: mocks.historyEmpty ? [] : [{
          id: `history-${mocks.historyVersion}`,
          at: '2026-12-25T07:00:00Z',
          user_name: 'Người dùng',
          role: 'PRINCIPAL',
          action: 'UPDATE',
          entity_type: entityType,
          changes: [],
        }],
        meta: { total_pages: 1 },
      },
      isPending: false,
      isError: false,
      isFetching: mocks.historyFetching,
      error: null,
      refetch: vi.fn(),
    };
  },
  useGetSetting: () => ({ data: { data: mocks.setting }, isFetchedAfterMount: true, isError: false }),
  useUpsertSetting: () => ({ mutateAsync: mocks.mutateAsync }),
  getGetSettingQueryKey: (key: string) => ['/api/v1/settings', key],
  getListSettingsQueryKey: () => ['/api/v1/settings'],
}));

vi.mock('@/lib/query-client', () => ({
  queryClient: {
    cancelQueries: mocks.cancelQueries,
    invalidateQueries: mocks.invalidateQueries,
    setQueryData: mocks.setQueryData,
  },
}));

vi.mock('@/lib/if-match', () => ({
  useIfMatchHeader: () => ({ header: 'If-Match: 1', adopt: vi.fn() }),
}));

vi.mock('@/lib/version-conflict', () => ({ useVersionConflictReloadEpoch: () => 0 }));
vi.mock('@/stores/auth', () => ({
  useAuthStore: (select: (state: { permissions: Set<string> }) => unknown) =>
    select({ permissions: new Set(['setting:manage']) }),
}));
vi.mock('@/components/features/admin/settings/forms/LegalFaqForm', () => ({
  LegalFaqForm: (props: { onSave: (value: Record<string, unknown>) => void }) => {
    mocks.formProps = props;
    return null;
  },
}));
vi.mock('@/components/features/admin/settings/setting-write', () => ({ canCreateSetting: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function createHarness(): HookHarness {
  return { state: [], dependencies: [], effects: [], cursor: 0 };
}

function renderWithHooks<T>(harness: HookHarness, render: () => T): T {
  const previous = hookRuntime.current;
  harness.cursor = 0;
  harness.effects = [];
  hookRuntime.current = harness;
  try {
    const result = render();
    for (const effect of harness.effects) effect();
    return result;
  } finally {
    hookRuntime.current = previous;
  }
}

function findElement(node: ReactNode, predicate: (element: ReactElement) => boolean): ReactElement | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child, predicate);
      if (found) return found;
    }
    return undefined;
  }
  if (!isValidElement(node)) return undefined;
  if (predicate(node)) return node;
  return findElement((node.props as { children?: ReactNode }).children, predicate);
}

function renderDisclosure(element: ReactElement, harness: HookHarness): ReactElement {
  const disclosure = element.type as typeof HistoryDisclosure;
  return renderWithHooks(harness, () => disclosure(element.props as Parameters<typeof HistoryDisclosure>[0]))!;
}

function toggleDisclosure(element: ReactElement) {
  const button = (element.props as { children: ReactElement[] }).children[0];
  (button.props as { onClick: () => void }).onClick();
}

function disclosureContent(element: ReactElement): ReactElement | undefined {
  return findElement(element, (child) => child.type === RecordHistoryTab);
}

function renderHistory(element: ReactElement, harness: HookHarness): ReactElement {
  const tab = element.type as typeof RecordHistoryTab;
  return renderWithHooks(harness, () => tab(element.props as Parameters<typeof RecordHistoryTab>[0]))!;
}

function timelineEntries(element: ReactElement): Array<{ id: string }> {
  const timeline = findElement(element, (child) =>
    typeof child.type === 'function' && child.type.name === 'AuditTimeline',
  );
  return (timeline?.props as { entries?: Array<{ id: string }> } | undefined)?.entries ?? [];
}

function settingHistory(card: ReactElement): ReactElement {
  const disclosure = findElement(card, (child) => child.type === HistoryDisclosure);
  if (!disclosure) throw new Error('SettingCard did not render its history disclosure.');
  return disclosure;
}

function settingEditor(card: ReactElement): ReactElement {
  const editor = findElement(card, (child) =>
    typeof child.type === 'function' && child.type.name === 'SettingEditor',
  );
  if (!editor) throw new Error('SettingCard did not render its setting editor.');
  return editor;
}

beforeEach(() => {
  mocks.historyVersion = 1;
  mocks.historyEmpty = false;
  mocks.historyCalls = [];
  mocks.setting = { id: 'setting-1', version: 1, value: {} };
  mocks.historyFetching = false;
  mocks.formProps = null;
  mocks.mutateAsync.mockReset();
  mocks.cancelQueries.mockReset().mockResolvedValue(undefined);
  mocks.invalidateQueries.mockReset().mockResolvedValue(undefined);
  mocks.setQueryData.mockReset().mockImplementation((_key, response: { data: typeof mocks.setting }) => {
    mocks.setting = response.data;
    mocks.historyVersion = response.data?.version ?? mocks.historyVersion;
  });
});

describe('HistoryDisclosure', () => {
  it('giữ khung mở, tải lại từ trang đầu và hiện dòng lịch sử mới khi version đổi', () => {
    const disclosureHarness = createHarness();
    const disclosureProps = { entityType: 'settings' as const, entityId: 'setting-1', version: 1 };
    let disclosure = renderWithHooks(disclosureHarness, () => HistoryDisclosure(disclosureProps))!;
    expect(disclosureContent(disclosure)).toBeUndefined();

    toggleDisclosure(disclosure);
    disclosure = renderWithHooks(disclosureHarness, () => HistoryDisclosure(disclosureProps))!;
    const firstTab = disclosureContent(disclosure);
    expect(firstTab).toBeDefined();
    expect(mocks.historyCalls).toHaveLength(0);

    let history = renderHistory(firstTab!, createHarness());
    expect(mocks.historyCalls).toHaveLength(1);
    expect(mocks.historyCalls[0].enabled).toBe(true);
    expect(timelineEntries(history).map((row) => row.id)).toEqual(['history-1']);

    mocks.historyVersion = 2;
    const updatedProps = { ...disclosureProps, version: 2 };
    disclosure = renderWithHooks(disclosureHarness, () => HistoryDisclosure(updatedProps))!;
    const updatedTab = disclosureContent(disclosure);
    expect(updatedTab).toBeDefined();
    expect(updatedTab?.key).not.toBe(firstTab?.key);

    history = renderHistory(updatedTab!, createHarness());
    expect(mocks.historyCalls).toHaveLength(2);
    expect(mocks.historyCalls[1].enabled).toBe(true);
    expect(timelineEntries(history).map((row) => row.id)).toEqual(['history-2']);
  });

  it('khung đang đóng không gọi lại API khi version đổi', () => {
    const harness = createHarness();
    const first = renderWithHooks(harness, () =>
      HistoryDisclosure({ entityType: 'settings', entityId: 'setting-1', version: 1 }),
    )!;
    const updated = renderWithHooks(harness, () =>
      HistoryDisclosure({ entityType: 'settings', entityId: 'setting-1', version: 2 }),
    )!;

    expect(disclosureContent(first)).toBeUndefined();
    expect(disclosureContent(updated)).toBeUndefined();
    expect(mocks.historyCalls).toHaveLength(0);
  });

  it('hiện trạng thái tải thay vì thông báo chưa có thay đổi khi trang đầu đang được tải lại', () => {
    mocks.historyFetching = true;
    mocks.historyEmpty = true;
    const history = renderHistory(
      <RecordHistoryTab entityType="settings" entityId="setting-1" />,
      createHarness(),
    );
    const timeline = findElement(history, (child) =>
      typeof child.type === 'function' && child.type.name === 'AuditTimeline',
    );

    expect(timeline?.props).toMatchObject({ isPending: true });
  });
});

describe('SettingCard', () => {
  it('giữ lịch sử đang mở sau khi lưu cấu hình và cập nhật version', async () => {
    const cardHarness = createHarness();
    const disclosureHarness = createHarness();
    const editorHarness = createHarness();

    mocks.mutateAsync.mockResolvedValue({
      data: { ...mocks.setting, version: 2 },
    });

    let card = renderWithHooks(cardHarness, () =>
      SettingCard({ settingKey: 'legal.faq', configured: true }),
    );
    // Thẻ cấu hình thu gọn sẵn, bấm tiêu đề để mở.
    const header = findElement(card, (child) => child.type === 'button');
    (header!.props as { onClick: () => void }).onClick();
    card = renderWithHooks(cardHarness, () =>
      SettingCard({ settingKey: 'legal.faq', configured: true }),
    );
    let disclosureElement = settingHistory(card);
    let disclosure = renderDisclosure(disclosureElement, disclosureHarness);
    toggleDisclosure(disclosure);
    disclosure = renderDisclosure(disclosureElement, disclosureHarness);
    expect(disclosureContent(disclosure)).toBeDefined();

    const editor = settingEditor(card);
    const form = renderWithHooks(editorHarness, () =>
      (editor.type as (props: unknown) => ReactNode)(editor.props),
    );
    if (isValidElement(form)) {
      (form.type as (props: unknown) => ReactNode)(form.props);
    }
    expect(mocks.formProps).not.toBeNull();
    mocks.formProps?.onSave({ topics: [] });
    for (let i = 0; i < 5; i += 1) await Promise.resolve();

    expect(mocks.mutateAsync).toHaveBeenCalledTimes(1);
    expect(mocks.setting?.version).toBe(2);
    card = renderWithHooks(cardHarness, () =>
      SettingCard({ settingKey: 'legal.faq', configured: true }),
    );
    disclosureElement = settingHistory(card);
    disclosure = renderDisclosure(disclosureElement, disclosureHarness);

    expect((disclosure.props as { children: ReactElement[] }).children[0].props.children).toContain('Ẩn');
    const tab = disclosureContent(disclosure);
    expect(tab).toBeDefined();
    const history = renderHistory(tab!, createHarness());
    expect(timelineEntries(history).map((row) => row.id)).toEqual(['history-2']);
  });
});
