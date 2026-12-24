import { describe, expect, it, vi } from 'vitest';
vi.mock('@/api/endpoints/enrollments/enrollments', () => ({ downloadEnrollmentDossier: vi.fn() }));
import { certScores, graduatedIds } from '@/components/features/admin/graduation/certificates/certificate-rows';

describe('danh sách chứng chỉ', () => {
  it('hiện điểm từng phần, phần chưa có điểm là gạch ngang, điểm 0 vẫn hiện', () => {
    expect(certScores({ score_theory: 0, score_simulation: null, score_yard: 85.5, score_chu_chi: 9, score_road: 90 }))
      .toEqual(['0', '—', '85,5 · chữ chi 9', '90']);
    expect(certScores({})).toEqual(['—', '—', '—', '—']);
  });

  it('chỉ chọn sẵn người đã đạt', () => {
    expect([...graduatedIds([
      { enrollment_id: 'a', graduated: true },
      { enrollment_id: 'b', graduated: false },
      { graduated: true },
    ])]).toEqual(['a']);
  });
});
