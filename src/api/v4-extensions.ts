/**
 * UI-only adapters for generated A07 clients. No handwritten HTTP paths.
 * Contract: docs/openapi.backend.yaml, generated via pnpm gen:api.
 */
import {
  confirmC08Import, confirmDatImport,
  confirmTheoryImport, confirmVehicleImport,
  getImportTemplate, previewC08Import, previewDatImport,
  previewTheoryImport, previewVehicleImport,
  importCabinConfirm, importCabinPreview,
  importInstructorsConfirm, importInstructorsPreview,
} from './endpoints/imports/imports';
import { downloadCourseDossiers } from './endpoints/courses/courses';
import type { ImportReport, VehicleImportReport } from './models';

export type ImportKind = Parameters<typeof getImportTemplate>[0];
export type GenericImportReport = ImportReport & VehicleImportReport;

const importHandlers = {
  vehicles: [previewVehicleImport, confirmVehicleImport],
  instructors: [importInstructorsPreview, importInstructorsConfirm],
  theory: [previewTheoryImport, confirmTheoryImport],
  cabin: [importCabinPreview, importCabinConfirm],
  dat: [previewDatImport, confirmDatImport],
  c08: [previewC08Import, confirmC08Import],
} as const satisfies Record<ImportKind, readonly [unknown, unknown]>;

export async function runImportFile(
  kind: ImportKind,
  file: File,
  preview: boolean,
): Promise<GenericImportReport | undefined> {
  const result = await importHandlers[kind][preview ? 0 : 1]({ file });
  return result.data;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadImportTemplate(kind: ImportKind): Promise<void> {
  saveBlob(await getImportTemplate(kind), `mau_import_${kind}.xlsx`);
}

export async function downloadCourseDossiersZip(
  courseId: string,
  courseCode?: string,
): Promise<void> {
  const blob = await downloadCourseDossiers(courseId);
  saveBlob(blob, `ho-so-khoa-${(courseCode || courseId.slice(0, 8)).replace(/[^a-zA-Z0-9_-]/g, '_')}.zip`);
}
