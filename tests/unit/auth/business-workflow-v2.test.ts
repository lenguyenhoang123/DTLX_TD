import { describe, expect, it } from 'vitest';
import { resolveStudentWorkspaceTab, parseWorkflowFilter, canEditManualTrainingProgress } from '@/lib/business-workflow';

describe('BQA V2 workflow navigation and UI authorization', () => {
  it('does not open enrollment data for review-only admissions staff', () => {
    expect(resolveStudentWorkspaceTab('enrollments', false, true)).toBe('students');
    expect(resolveStudentWorkspaceTab('admissions', false, true)).toBe('admissions');
  });
  it('does not fall through to enrollment data when admission is forbidden', () => {
    expect(resolveStudentWorkspaceTab('admissions', true, false)).toBe('students');
    expect(resolveStudentWorkspaceTab('enrollments', true, false)).toBe('enrollments');
  });
  it('handles missing and unknown tabs without opening other data', () => {
    for (const tab of [null, '', 'other']) expect(resolveStudentWorkspaceTab(tab, true, true)).toBe('students');
  });
  it('preserves all nine customer workflow filters', () => {
    for (let step = 1; step <= 9; step++) expect(parseWorkflowFilter(String(step))).toBe(String(step));
  });
  it.each([null, '', '0', '10', '1.5', 'NaN', 'Infinity', '01', '-1', ' 2'])('rejects invalid workflow filter %s', (raw) => {
    expect(parseWorkflowFilter(raw)).toBeUndefined();
  });
  it('manual progress is limited to unscoped staff with explicit enrollment write', () => {
    const write = new Set(['enrollment:write']);
    expect(canEditManualTrainingProgress({role:'DOCUMENT_STAFF'}, write)).toBe(true);
    expect(canEditManualTrainingProgress({role:'ADMISSIONS_STAFF'}, new Set(['admission:write']))).toBe(false);
    expect(canEditManualTrainingProgress({role:'DIRECTOR'}, new Set())).toBe(false);
    expect(canEditManualTrainingProgress({role:'DIRECTOR', linked_entity_id:'fixture'}, write)).toBe(false);
    for (const role of ['INVESTOR','TEACHER','STUDENT','OWNER','BOARD_CHAIRMAN','BOARD_MEMBER']) {
      expect(canEditManualTrainingProgress({role},write)).toBe(false);
    }
  });
});
