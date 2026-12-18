import { describe, expect, it } from 'vitest';
import { readSchoolSupervision, latestResultSession } from '@/lib/school-supervision';
describe('School supervision aggregate contract',()=>{
  it('distinguishes unavailable data from zero',()=>{
    expect(readSchoolSupervision({})).toBeUndefined();
    expect(readSchoolSupervision({school_supervision:{students_in_training:0,online_new_7d:0,vehicles_permit_expiring:0}})).toMatchObject({students_in_training:0,online_new_7d:0,vehicles_permit_expiring:0});
  });
  it('rejects invalid counts and invalid rates',()=>{
    const v=readSchoolSupervision({school_supervision:{students_in_training:-1,online_new_7d:'2',vehicles_permit_expiring:1.5,latest_confirmed_session:{session_code:'QA',exam_date:'2026-12-17',pass_rate:120}}});
    expect(v?.students_in_training).toBeUndefined();
    expect(v?.online_new_7d).toBeUndefined();
    expect(v?.vehicles_permit_expiring).toBeUndefined();
    expect(v?.latest_confirmed_session).toBeUndefined();
  });
  it('sums decisions for all classes, without averaging class percentages',()=>{
    const rows=[
      {session_id:'old',session_code:'OLD',exam_date:'2026-12-01',pass:10,fail:0,candidates:10,pass_rate:100},
      {session_id:'latest',session_code:'QA',exam_date:'2026-12-16',license_class:'B',pass:9,fail:1,candidates:11,pass_rate:90},
      {session_id:'latest',session_code:'QA',exam_date:'2026-12-16',license_class:'C1',pass:0,fail:2,candidates:2,pass_rate:0},
      {session_id:'future',session_code:'NEW',exam_date:'2026-12-20',pass:0,fail:0,candidates:2,pass_rate:null},
    ];
    expect(latestResultSession(rows)).toMatchObject({session_id:'latest',pass:9,fail:3,pass_rate:75});
  });
  it('keeps a completed session even when no results are available',()=>{
    const latest={session_code:'QA',exam_date:'2026-12-17',pass_rate:null};
    expect(readSchoolSupervision({school_supervision:{latest_confirmed_session:latest}})?.latest_confirmed_session).toEqual(latest);
  });
});
