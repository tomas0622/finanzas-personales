import { BankId } from '@/types/finance';

export interface BankTheme {
  id: BankId;
  name: string;
  network: string;
  gradientClass: string;
  gradientCss: string;
  accentHex: string;
  badgeTextClass: string;
  logoText: string;
  defaultCutDay: number;
  defaultPayDay: number;
}

export const BANK_THEMES: Record<BankId, BankTheme> = {
  nu: {
    id: 'nu',
    name: 'Nu Colombia',
    network: 'Mastercard',
    gradientClass: 'from-[#5B0E91] via-[#3A0661] to-[#1D0233]',
    gradientCss: 'linear-gradient(135deg, #5B0E91 0%, #3A0661 52%, #1D0233 100%)',
    accentHex: '#A855F7',
    badgeTextClass: 'text-[#E9D5FF]',
    logoText: 'nu',
    defaultCutDay: 15,
    defaultPayDay: 4,
  },
  bancolombia: {
    id: 'bancolombia',
    name: 'Bancolombia',
    network: 'Visa / Amex',
    gradientClass: 'from-[#1E293B] via-[#111827] to-[#090D16]',
    gradientCss: 'linear-gradient(135deg, #1E293B 0%, #111827 52%, #090D16 100%)',
    accentHex: '#FACC15',
    badgeTextClass: 'text-[#FEF08A]',
    logoText: 'BC',
    defaultCutDay: 20,
    defaultPayDay: 10,
  },
  davivienda: {
    id: 'davivienda',
    name: 'Davivienda',
    network: 'Visa / Diners',
    gradientClass: 'from-[#DC2626] via-[#991B1B] to-[#450A0A]',
    gradientCss: 'linear-gradient(135deg, #DC2626 0%, #991B1B 52%, #450A0A 100%)',
    accentHex: '#FCA5A5',
    badgeTextClass: 'text-[#FEE2E2]',
    logoText: 'DV',
    defaultCutDay: 15,
    defaultPayDay: 5,
  },
  rappicard: {
    id: 'rappicard',
    name: 'RappiCard',
    network: 'Visa',
    gradientClass: 'from-[#27272A] via-[#18181B] to-[#09090B]',
    gradientCss: 'linear-gradient(135deg, #27272A 0%, #18181B 52%, #09090B 100%)',
    accentHex: '#FB923C',
    badgeTextClass: 'text-[#FED7AA]',
    logoText: 'RC',
    defaultCutDay: 25,
    defaultPayDay: 12,
  },
  lulo: {
    id: 'lulo',
    name: 'Lulo Bank',
    network: 'Mastercard',
    gradientClass: 'from-[#18181B] via-[#14200E] to-[#090D08]',
    gradientCss: 'linear-gradient(135deg, #18181B 0%, #14200E 52%, #090D08 100%)',
    accentHex: '#A3E635',
    badgeTextClass: 'text-[#ECFCCB]',
    logoText: 'lulo',
    defaultCutDay: 15,
    defaultPayDay: 2,
  },
  bogota: {
    id: 'bogota',
    name: 'Banco de Bogotá',
    network: 'Visa / Mastercard',
    gradientClass: 'from-[#1E3A8A] via-[#172554] to-[#0B132B]',
    gradientCss: 'linear-gradient(135deg, #1E3A8A 0%, #172554 52%, #0B132B 100%)',
    accentHex: '#60A5FA',
    badgeTextClass: 'text-[#DBEAFE]',
    logoText: 'BB',
    defaultCutDay: 18,
    defaultPayDay: 6,
  },
  custom: {
    id: 'custom',
    name: 'Otro Banco',
    network: 'Crédito',
    gradientClass: 'from-[#334155] via-[#1E293B] to-[#0F172A]',
    gradientCss: 'linear-gradient(135deg, #334155 0%, #1E293B 52%, #0F172A 100%)',
    accentHex: '#94A3B8',
    badgeTextClass: 'text-[#E2E8F0]',
    logoText: 'TC',
    defaultCutDay: 15,
    defaultPayDay: 5,
  },
};

export const BANK_LIST: BankTheme[] = Object.values(BANK_THEMES);
