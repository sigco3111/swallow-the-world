import base from './vite.config.mjs';
import {fileURLToPath} from 'node:url';
export default {...base,root:fileURLToPath(new URL('./swallow-en/',import.meta.url)),base:'./',build:{...base.build,outDir:fileURLToPath(new URL('./dist-swallow/en',import.meta.url)),emptyOutDir:true}};
