import base from './vite.config.mjs';
import { fileURLToPath } from 'node:url';
export default { ...base, root: fileURLToPath(new URL('./swallow/', import.meta.url)), build: { ...base.build, outDir: fileURLToPath(new URL('./dist-swallow', import.meta.url)), emptyOutDir: true } };
