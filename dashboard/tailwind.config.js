import daisyui from 'daisyui';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans Thai"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', '"IBM Plex Sans Thai"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      transitionTimingFunction: {
        mewnook: 'cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [daisyui],
  daisyui: {
    themes: [
      {
        'mewnook-dark': {
          primary: '#5CC4A9',
          'primary-content': '#0E1F1A',
          secondary: '#EBA89B',
          'secondary-content': '#26120F',
          accent: '#5BB8F5',
          'accent-content': '#0C1A24',
          neutral: '#20242A',
          'neutral-content': '#EDEFF2',
          'base-100': '#16191D',
          'base-200': '#20242A',
          'base-300': '#313740',
          'base-content': '#EDEFF2',
          info: '#5BB8F5',
          success: '#5CC4A9',
          warning: '#F0B45B',
          error: '#EBA89B',
          '--rounded-box': '0.75rem',
          '--rounded-btn': '0.5rem',
          '--rounded-badge': '9999px',
        },
        'mewnook-light': {
          primary: '#2D7A67',
          'primary-content': '#FAF9F6',
          secondary: '#A84B3E',
          'secondary-content': '#FAF9F6',
          accent: '#0E6BA8',
          'accent-content': '#FAF9F6',
          neutral: '#F2F0EB',
          'neutral-content': '#1F2428',
          'base-100': '#FAF9F6',
          'base-200': '#F2F0EB',
          'base-300': '#E4E0D8',
          'base-content': '#1F2428',
          info: '#0E6BA8',
          success: '#2D7A67',
          warning: '#9A5B0A',
          error: '#A84B3E',
          '--rounded-box': '0.75rem',
          '--rounded-btn': '0.5rem',
          '--rounded-badge': '9999px',
        },
      },
    ],
    darkTheme: 'mewnook-dark',
  },
};
