import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const color = (name: string) =>
  `color-mix(in srgb, var(--${name}) calc(<alpha-value> * 100%), transparent)`;

export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)'],
        display: ['var(--font-sans)'],
        mono: ['var(--font-sans)'],
        serif: ['var(--font-sans)'],
      },
      colors: {
        border: color('border'),
        input: color('input'),
        ring: color('ring'),
        background: color('background'),
        foreground: color('foreground'),
        primary: {
          DEFAULT: color('primary'),
          foreground: color('primary-foreground'),
          dark: color('brand-d'),
          soft: color('brand-l'),
        },
        secondary: { DEFAULT: color('secondary'), foreground: color('secondary-foreground') },
        muted: { DEFAULT: color('muted-surface'), foreground: color('muted-foreground') },
        accent: { DEFAULT: color('accent'), foreground: color('accent-foreground') },
        destructive: {
          DEFAULT: color('destructive'),
          foreground: color('destructive-foreground'),
          soft: color('bad-l'),
        },
        success: { DEFAULT: color('ok'), soft: color('ok-l') },
        warning: { DEFAULT: color('warn'), soft: color('warn-l') },
        card: { DEFAULT: color('card'), foreground: color('card-foreground') },
      },
      borderRadius: {
        xl: 'calc(var(--radius) + 4px)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [animate],
} satisfies Config;
