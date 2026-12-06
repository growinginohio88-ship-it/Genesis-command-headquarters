// Staging only: runtime whitelist is imported from the actual music player.
import { SOUNDTRACK_FILES } from '../../web/src/ui/music.js';
import { readFile, readdir, rm, writeFile, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=await realpath(path.join(nativeRoot,'../web/src/audio'));
const staged=await realpath(path.join(nativeRoot,'www/src/audio'));
if(source===staged || source.startsWith(staged+path.sep) || staged.startsWith(source+path.sep)) throw Error('Overlapping music roots');
const expected=new Set(SOUNDTRACK_FILES);
if(expected.size!==25 || SOUNDTRACK_FILES.length!==25 || !expected.has('menu_valkyries.webm')) throw Error('Expected 25 unique approved music files');
for(const name of expected) if(!/^(menu_valkyries|music\/[a-z0-9_]+)\.webm$/.test(name))throw Error('Invalid soundtrack path: '+name);
async function inventory(root,rel=''){
 const result={};
 for(const entry of await readdir(path.join(root,rel),{withFileTypes:true})){
  const name=path.posix.join(rel,entry.name);
  if(entry.isSymbolicLink())throw Error('Unexpected audio symlink: '+name);
  if(entry.isDirectory())Object.assign(result,await inventory(root,name));
  else if(entry.isFile()){
   const bytes=await readFile(path.join(root,name));
   result[name]={bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};
  }
 }
 return result;
}
const original=await inventory(source), before=await inventory(staged);
const equal=(a,b)=>a&&b&&a.bytes===b.bytes&&a.sha256===b.sha256;
for(const name of Object.keys(original)) if(!equal(original[name],before[name]))throw Error('Staging copy differs from source: '+name);
for(const name of expected)if(!equal(original[name],before[name]))throw Error('Missing approved soundtrack: '+name);
const omit=Object.keys(before).filter(n=>/^music\/[a-z0-9_]+\.webm$/.test(n)&&!expected.has(n));
for(const name of omit)await rm(path.join(staged,name));
const after=await inventory(staged);
for(const name of Object.keys(before)){
 if(omit.includes(name)){if(after[name])throw Error('Unselected track still present: '+name);}
 else if(!equal(before[name],after[name]))throw Error('Unexpected staged audio change: '+name);
}
const masterAfter=await inventory(source);
for(const name of Object.keys(original))if(!equal(original[name],masterAfter[name]))throw Error('Source audio changed: '+name);
if(Object.keys(masterAfter).length!==Object.keys(original).length)throw Error('Source inventory changed');
const selected=SOUNDTRACK_FILES.map(name=>({name,...after[name]}));
const bytesBefore=Object.entries(before).filter(([n])=>n.endsWith('.webm')).reduce((n,[,v])=>n+v.bytes,0);
const bytesAfter=Object.entries(after).filter(([n])=>n.endsWith('.webm')).reduce((n,[,v])=>n+v.bytes,0);
const report={profile:'four-period-25-original-recordings',selected,omitted:omit.map(name=>({name,...before[name]})),bytesBefore,bytesAfter,savedBytes:bytesBefore-bytesAfter,originalLibraryPreserved:true,otherAudioFilesPreserved:true};
await writeFile(path.resolve(process.argv[2]||path.join(nativeRoot,'soundtrack-report.json')),JSON.stringify(report,null,2)+'\n');
console.log('SOUNDTRACK STAGED',JSON.stringify({selected:selected.length,omitted:omit.length,bytesBefore,bytesAfter,savedBytes:report.savedBytes}));
