import type { PublicAdmissionCatalogCenter } from '@/api/models/publicAdmissionCatalogCenter';
import { BRAND } from '@/configs/brand';
import type { AdmissionProgram } from '@/components/features/admissions/admissions-domain';

export type PublicCenterDetails = {
  configured: boolean;
  name: string;
  parentOrg: string;
  slogan: string;
  hotline: string;
  admissionPhones: string;
  address: string;
};

function centerString(center: PublicAdmissionCatalogCenter | undefined, key: string): string {
  const value = center?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

export function publicCenterDetails(
  center?: PublicAdmissionCatalogCenter,
): PublicCenterDetails {
  const configured = !!centerString(center, 'name');
  const name = configured
    ? centerString(center, 'center_name') || centerString(center, 'name') || BRAND.name
    : BRAND.name;
  const parentOrg = configured ? centerString(center, 'parent_org') : '';

  return {
    configured,
    name,
    parentOrg: parentOrg && parentOrg !== name ? parentOrg : '',
    slogan: configured ? centerString(center, 'slogan') : '',
    hotline: configured ? centerString(center, 'hotline_primary') : '',
    admissionPhones: configured ? centerString(center, 'admission_phones') : '',
    address: configured ? centerString(center, 'address') : '',
  };
}

export function splitPublicPhones(value: string): string[] {
  return value
    .split(/[·,;/]|\s[-–]\s/)
    .map((phone) => phone.trim())
    .filter(Boolean);
}

export function publicCenterPhones(center: PublicCenterDetails): string[] {
  return [...new Set([
    ...splitPublicPhones(center.hotline),
    ...splitPublicPhones(center.admissionPhones),
  ])];
}

export function publicPhoneLink(value: string): string {
  return value.replace(/[^\d+]/g, '');
}

export function publicBannerFees(
  programs: readonly AdmissionProgram[],
  getFee: (program: AdmissionProgram) => number | null | undefined = (program) =>
    program.tuitionFee,
) {
  return programs.slice(0, 3).flatMap((program) => {
    const fee = getFee(program);
    return fee == null
      ? []
      : [{ hang: program.shortLabel.replace(/^Hạng /, ''), phi: fee }];
  });
}
