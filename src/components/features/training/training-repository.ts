import type { EntityKey, RecordRow, Records, AllocationLock } from './domain';
import { initialSettings, usePreviewStore, type Audit, type Settings } from './preview-store';
import { EMPTY_RECORDS } from './domain';
import { sampleRecords } from './demo-fixtures';

export interface TrainingSnapshot {
  records: Records;
  settings: Settings;
  audit: Audit[];
  allocations: Record<string, AllocationLock>;
}
export type TrainingCommand =
  | { type: 'save'; entity: EntityKey; row: RecordRow; reason?: string }
  | { type: 'remove'; entity: EntityKey; id: string; reason?: string }
  | { type: 'restore'; auditId: string }
  | { type: 'reviewAudit'; ids: string[] }
  | { type: 'settings'; value: Settings }
  | { type: 'saveBatch'; entity: EntityKey; rows: RecordRow[] }
  | { type: 'lockAllocation'; courseId: string }
  | { type: 'reset' }
  | { type: 'sample' };
/** Frontend port, not an agreed HTTP API. Replace the adapter after confirming OpenAPI. */
export interface TrainingRepository {
  getSnapshot(): Promise<TrainingSnapshot>;
  execute(command: TrainingCommand): Promise<TrainingSnapshot>;
}
export const emptyTrainingSnapshot: TrainingSnapshot = {
  records: EMPTY_RECORDS,
  settings: initialSettings,
  audit: [],
  allocations: {},
};
function snapshot(): TrainingSnapshot {
  const { records, settings, audit, allocations } = usePreviewStore.getState();
  return { records, settings, audit, allocations };
}
export const demoTrainingRepository: TrainingRepository = {
  async getSnapshot() {
    return snapshot();
  },
  async execute(command) {
    const store = usePreviewStore.getState();
    let error: string | null = null;
    switch (command.type) {
      case 'save':
        error = store.save(command.entity, command.row, { reason: command.reason });
        break;
      case 'saveBatch': {
        const before = snapshot();
        if (!command.rows.length) throw new Error('Chưa chọn bản ghi.');
        try {
          for (const row of command.rows) {
            const message = store.save(command.entity, row);
            if (message) throw new Error(message);
          }
        } catch (err) {
          usePreviewStore.setState(before);
          throw err;
        }
        break;
      }
      case 'lockAllocation':
        error = store.lockAllocation(command.courseId);
        break;
      case 'remove':
        error = store.remove(command.entity, command.id, { reason: command.reason });
        break;
      case 'restore':
        error = store.restoreAudit(command.auditId);
        break;
      case 'reviewAudit':
        store.reviewAudit(command.ids);
        break;
      case 'settings':
        store.setSettings(command.value);
        break;
      case 'reset':
        store.reset();
        break;
      case 'sample':
        store.reset();
        usePreviewStore.setState({ records: sampleRecords() });
        break;
    }
    if (error) throw new Error(error);
    return snapshot();
  },
};
// Deliberately mock-only until a real API contract is provided.
export const trainingRepository: TrainingRepository = demoTrainingRepository;
