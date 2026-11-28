// Package maintenance only, after authorized template edits. Never run during
// video generation to bless modified installed runtime files.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
const pkg=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dir=path.join(pkg,'src/templates/creative/illustrated-paper-clean');
const files={};for(const name of fs.readdirSync(dir).sort()){const file=path.join(dir,name);if(name==='runtime-integrity.json'||!fs.statSync(file).isFile())continue;files[name]=createHash('sha256').update(fs.readFileSync(file)).digest('hex');}
const canonicalDocSha256=createHash('sha256').update(fs.readFileSync(path.join(pkg,'docs/templates/creative/illustrated-paper-clean.md'))).digest('hex');
fs.writeFileSync(path.join(dir,'runtime-integrity.json'),JSON.stringify({version:JSON.parse(fs.readFileSync(path.join(pkg,'template-package.json'),'utf8')).version,canonicalDocSha256,files},null,2)+'\n');
console.log('Refreshed package integrity from package source only.');
