import forms from '@tailwindcss/forms'
/** @type {import('tailwindcss').Config} */
export default { content: ['./index.html', './src/**/*.{ts,tsx}'], theme: { extend: { colors: { canvas: '#F8FAFC', ink: '#0F172A', cobalt: '#1E3A8A' }, fontFamily: { sans: ['Inter', 'sans-serif'], mono: ['JetBrains Mono', 'monospace'] } } }, plugins: [forms] }
