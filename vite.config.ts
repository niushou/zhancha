import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', port: 3000, strictPort: true },
  build: {
    rollupOptions: {
      output: {
        // 阶段 4：three（仅按需加载）与 189 条数据/译文各自独立成块，首屏主包不携带。
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'three-vendor';
          // signsLoader.ts 留在主包作为加载器；只把 JSON 与译文合并为按需块。
          if (
            id.includes('src/data/189WheelSigns.json') ||
            id.includes('src/data/wheelSignTranslations.ts')
          ) {
            return 'signs-data';
          }
        },
      },
    },
  },
});
