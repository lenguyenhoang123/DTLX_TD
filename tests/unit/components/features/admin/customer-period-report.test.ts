import { describe,expect,it } from 'vitest';
import { customerPeriodTotals } from '@/lib/customer-period-report';
import type { PeriodFinanceReport200Data } from '@/api/models';
const rep={granularity:'month',periods:Array.from({length:12},(_,i)=>({revenue:(i+1)*100,expense:10,pass_through_in:20,pass_through_out:5}))} as NonNullable<PeriodFinanceReport200Data>;
describe('CN-G06 customer report period selection',()=>{
 it('annual report separates pass-through from operating revenue',()=>expect(customerPeriodTotals(rep,'year')).toEqual({revenue:7800,expense:120,passIn:240,passOut:60,net:7680}));
 it('quarter and month use exact customer period boundaries',()=>{
   expect(customerPeriodTotals(rep,'q2')).toEqual({revenue:1500,expense:30,passIn:60,passOut:15,net:1470});
   expect(customerPeriodTotals(rep,'m12')).toEqual({revenue:1200,expense:10,passIn:20,passOut:5,net:1190});
 });
 it('rejects invalid period and incomplete API data',()=>{
   expect(()=>customerPeriodTotals(rep,'m13')).toThrow();
   expect(()=>customerPeriodTotals({...rep,periods:rep.periods.slice(1)},'year')).toThrow();
 });
});
