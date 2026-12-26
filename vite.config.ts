import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relativna putanja: gotova aplikacija radi i iz podfoldera (npr. GitHub Pages).
export default defineConfig({ base: './', plugins: [react()] });
