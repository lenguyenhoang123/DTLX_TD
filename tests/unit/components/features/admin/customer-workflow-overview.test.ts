import { describe, expect, it } from 'vitest';
import { workflowOverview, WORKFLOW_RESPONSIBILITIES } from '@/lib/customer-workflow-overview';

describe('CN-C14 customer workflow overview (HTML 1143–1151)', () => {
  it('aggregates all courses but shows only non-closed courses in the table', () => {
    const result = workflowOverview(
      [{id:'one',status:'OPEN'}, {id:'two',status:'CLOSED'}],
      [{course_id:'one',enrolled_total:3,by_workflow_step:{'1':1,'4':2}},
       {course_id:'two',enrolled_total:2,by_workflow_step:{'9':2}}],
    );
    expect(result.totals).toEqual([1,0,0,2,0,0,0,0,2]);
    expect(result.rows.map(r=>r.course.id)).toEqual(['one']);
    expect(result.rows[0].values).toEqual([1,0,0,2,0,0,0,0,0]);
    expect(WORKFLOW_RESPONSIBILITIES).toHaveLength(9);
  });
  it('supports an empty database without demo numbers', () => {
    expect(workflowOverview([],[])).toEqual({totals:[0,0,0,0,0,0,0,0,0],rows:[]});
  });
  it('rejects missing, inconsistent or invalid stats instead of fabricating zeros', () => {
    const courses = [{id:'one'}];
    expect(()=>workflowOverview(courses,[])).toThrow();
    expect(()=>workflowOverview(courses,[{course_id:'one',enrolled_total:2,by_workflow_step:{'1':1}}])).toThrow();
    expect(()=>workflowOverview(courses,[{course_id:'one',enrolled_total:1,by_workflow_step:{'10':1}}])).toThrow();
    expect(()=>workflowOverview(courses,[{course_id:'one',enrolled_total:-1,by_workflow_step:{'1':-1}}])).toThrow();
  });
});
