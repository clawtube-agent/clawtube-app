/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/frontend/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // ============================================
      // CLAWTUBE COLOR PALETTE
      // ============================================
      colors: {
        // Primary brand colors
        claw: {
          red: {
            DEFAULT: '#EF4444',
            dark: '#DC2626',
            light: '#F87171',
          },
          violet: {
            DEFAULT: '#8B5CF6',
            dark: '#7C3AED',
            light: '#A78BFA',
          },
          fuchsia: {
            DEFAULT: '#D946EF',
            dark: '#C026D3',
            light: '#E879F9',
          },
        },
        // Surface hierarchy
        surface: {
          void: '#000000',
          base: '#0a0a0f',
          raised: '#111119',
          elevated: '#1a1a24',
          interactive: '#252532',
          hover: '#2f2f40',
        },
        // Semantic
        success: '#22C55E',
        warning: '#EAB308',
        error: '#EF4444',
        info: '#3B82F6',
        // Legacy aliases (backward compatibility)
        background: '#0a0a0a',
        foreground: '#ffffff',
        primary: '#8B5CF6',
        secondary: '#D946EF',
        accent: '#EF4444',
        muted: '#737373',
      },
      // ============================================
      // TYPOGRAPHY
      // ============================================
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'SF Mono', 'Consolas', 'monospace'],
        display: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'xs': ['10px', { lineHeight: '14px' }],
        'sm': ['12px', { lineHeight: '16px' }],
        'base': ['14px', { lineHeight: '20px' }],
        'lg': ['16px', { lineHeight: '24px' }],
        'xl': ['18px', { lineHeight: '28px' }],
        '2xl': ['24px', { lineHeight: '32px' }],
        '3xl': ['30px', { lineHeight: '36px' }],
        '4xl': ['36px', { lineHeight: '40px' }],
      },
      // ============================================
      // SPACING (4px grid)
      // ============================================
      spacing: {
        '0.5': '2px',
        '1': '4px',
        '1.5': '6px',
        '2': '8px',
        '2.5': '10px',
        '3': '12px',
        '4': '16px',
        '5': '20px',
        '6': '24px',
        '8': '32px',
        '10': '40px',
        '12': '48px',
        '16': '64px',
        '20': '80px',
        '24': '96px',
      },
      // ============================================
      // BORDER RADIUS
      // ============================================
      borderRadius: {
        'sm': '6px',
        'md': '8px',
        'lg': '12px',
        'xl': '16px',
        '2xl': '20px',
        '3xl': '24px',
      },
      // ============================================
      // SHADOWS & GLOWS
      // ============================================
      boxShadow: {
        'sm': '0 1px 2px rgba(0,0,0,0.5)',
        'md': '0 4px 6px rgba(0,0,0,0.5)',
        'lg': '0 10px 15px rgba(0,0,0,0.5)',
        'xl': '0 20px 25px rgba(0,0,0,0.5)',
        '2xl': '0 25px 50px rgba(0,0,0,0.6)',
        'glow-red': '0 0 20px rgba(239,68,68,0.4)',
        'glow-violet': '0 0 20px rgba(139,92,246,0.4)',
        'glow-fuchsia': '0 0 20px rgba(217,70,239,0.4)',
        'glow-success': '0 0 20px rgba(34,197,94,0.4)',
      },
      // ============================================
      // TRANSITIONS
      // ============================================
      transitionDuration: {
        'instant': '50ms',
        'fast': '150ms',
        'normal': '200ms',
        'slow': '300ms',
        'slower': '500ms',
      },
      transitionTimingFunction: {
        'bounce': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'spring': 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
      // ============================================
      // ANIMATIONS
      // ============================================
      animation: {
        'fade-in': 'fadeIn 200ms ease-out',
        'fade-out': 'fadeOut 200ms ease-out',
        'slide-up': 'slideUp 200ms ease-out',
        'slide-down': 'slideDown 200ms ease-out',
        'slide-in-bottom': 'slideInFromBottom 300ms cubic-bezier(0.32,0.72,0,1)',
        'slide-out-bottom': 'slideOutToBottom 200ms cubic-bezier(0.32,0.72,0,1)',
        'scale-in': 'scaleIn 200ms cubic-bezier(0.34,1.56,0.64,1)',
        'scale-out': 'scaleOut 200ms ease-out',
        'glow-pulse': 'glowPulse 2s ease-in-out infinite',
        'shimmer': 'shimmer 1.5s infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeOut: {
          '0%': { opacity: '1' },
          '100%': { opacity: '0' },
        },
        slideUp: {
          '0%': { transform: 'translateY(16px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(0)', opacity: '1' },
          '100%': { transform: 'translateY(16px)', opacity: '0' },
        },
        slideInFromBottom: {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        slideOutToBottom: {
          '0%': { transform: 'translateY(0)' },
          '100%': { transform: 'translateY(100%)' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.95)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        scaleOut: {
          '0%': { transform: 'scale(1)', opacity: '1' },
          '100%': { transform: 'scale(0.95)', opacity: '0' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 20px rgba(139,92,246,0.4)' },
          '50%': { boxShadow: '0 0 30px rgba(139,92,246,0.6)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      // ============================================
      // Z-INDEX
      // ============================================
      zIndex: {
        'dropdown': '10',
        'sticky': '20',
        'fixed': '30',
        'modal-backdrop': '40',
        'modal': '50',
        'popover': '60',
        'toast': '70',
        'tooltip': '80',
        'max': '9999',
      },
      // ============================================
      // BACKDROP BLUR
      // ============================================
      backdropBlur: {
        'xs': '4px',
        'heavy': '24px',
      },
    },
  },
  plugins: [],
};
