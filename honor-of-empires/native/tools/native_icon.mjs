// Only Android packaging needs Pillow; the offline web build stays Node-only.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const python=process.env.PYTHON||(process.platform==='win32'?'python':'python3');
execFileSync(python,[fileURLToPath(new URL('./install_approved_icon.py',import.meta.url)),...process.argv.slice(2)],{stdio:'inherit'});
