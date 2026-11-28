import base from './vite.config.mjs';
import {cpSync,copyFileSync} from 'node:fs';
const copySwallowAssets={name:'copy-swallow-assets',closeBundle(){const root=fileURLToPath(new URL('./',import.meta.url));cpSync(root+'swallow/models',root+'dist-swallow/models',{recursive:true});copyFileSync(root+'swallow/portrait-popo.png',root+'dist-swallow/portrait-popo.png');}};
import { fileURLToPath } from 'node:url';
export default { ...base, plugins:[...(base.plugins||[]),copySwallowAssets], root: fileURLToPath(new URL('./swallow/', import.meta.url)), build: { ...base.build, outDir: fileURLToPath(new URL('./dist-swallow', import.meta.url)), emptyOutDir: true } };
