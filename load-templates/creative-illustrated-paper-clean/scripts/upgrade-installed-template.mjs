#!/usr/bin/env node
// Explicit updater for an installed template, preserving a backup before changes.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  const args = process.argv.slice(2); let project; let dryRun = false;
  for (let i=0;i<args.length;i++) {
    if (args[i]==='--project' && !project) project=args[++i];
    else if (args[i]==='--dry-run') dryRun=true;
    else throw new Error(`Unknown/repeated argument: ${args[i]}`);
  }
  if (!project || !path.isAbsolute(project)) throw new Error('Usage: node scripts/upgrade-installed-template.mjs --project <absolute-project-directory> [--dry-run]');
  const root = fs.realpathSync(project);
  const corePath=path.join(root,'scripts/transcription-core.mjs');
  if(!fs.existsSync(corePath))throw new Error('Update the common workflow first: transcription-core.mjs API v1 is required. The template updater does not overwrite shared tools.');
  const core=await import(pathToFileURL(corePath).href);
  if(core.TRANSCRIPTION_API_VERSION!==1)throw new Error('Incompatible shared transcription core; update the host workflow to API v1 first.');

  const {inside,filesUnder,hashFile,registryEntries} = await import(pathToFileURL(path.join(root,'scripts/template-lifecycle.mjs')).href);
  const pkg = JSON.parse(fs.readFileSync(path.join(packageRoot,'template-package.json'),'utf8'));
  const id = 'creative/illustrated-paper-clean';
  if (pkg.templateId !== id || pkg.packageId !== 'creative-illustrated-paper-clean') throw new Error('Unexpected update package.');
  const reg = inside(root,'src/templates/registry.ts');
  const original = fs.readFileSync(reg,'utf8');
  const matches = registryEntries(original).filter((entry)=>entry.id === id);
  if (matches.length !== 1) throw new Error('Expected exactly one installed template. Use /sync-templates for a new install, or resolve duplicate registry IDs.');
  const entry = matches[0];
  const sourcePrefix = `src/templates/${id}/`;
  const doc = pkg.registryEntry.specDocPath;
  const files = pkg.files.flatMap(({from,to})=>filesUnder(inside(packageRoot,from)).map((source)=>({source,relative:path.posix.join(to.replaceAll('\\','/'),path.relative(inside(packageRoot,from),source).replaceAll('\\','/'))}))).map((file)=>({...file,relative:file.relative.replace(/\/$/,'')}));
  for (const file of files) {
    // A single-file mapping has path.relative(from, source) == ''.
    if (!(file.relative.startsWith(sourcePrefix) || file.relative === doc || file.relative.startsWith('public/assets/illustrated-paper-clean/'))) throw new Error(`Update attempts to change a shared path: ${file.relative}`);
    file.target = inside(root,file.relative);
    if (file.relative.startsWith('public/') && fs.existsSync(file.target) && hashFile(file.source)!==hashFile(file.target)) throw new Error(`Private asset was modified; review before updating: ${file.relative}`);
  }
  if (dryRun) {console.log(JSON.stringify({templateId:id,version:pkg.version,files:files.map((file)=>file.relative)},null,2));process.exit(0);}
  const statePath=inside(root,'.template-sync-state.json');
  const state=fs.existsSync(statePath)?JSON.parse(fs.readFileSync(statePath,'utf8')):{synced:{}};
  state.synced ??= {};
  const previous=Object.values(state.synced).filter((record)=>record.templateId===id).flatMap((record)=>record.installedFiles ?? []);
  const backupRel=`.template-update-backups/${Date.now()}-illustrated-paper-clean`;
  const backup=inside(root,backupRel);fs.mkdirSync(backup,{recursive:true});
  const touched=[reg,statePath,...files.map((file)=>file.target)];
  const existed=new Set(touched.filter((file)=>fs.existsSync(file)));
  for (const file of existed) {const dest=inside(backup,path.relative(root,file));fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(file,dest);}
  fs.writeFileSync(path.join(backup,'plan.json'),JSON.stringify({templateId:id,version:pkg.version,files:files.map((file)=>file.relative)},null,2));
  try {
    for(const file of files){fs.mkdirSync(path.dirname(file.target),{recursive:true});fs.copyFileSync(file.source,file.target);}
    fs.writeFileSync(reg,original.slice(0,entry.start)+pkg.registryEntryText+','+original.slice(entry.end));
    for(const [key,record] of Object.entries(state.synced)) if(record.templateId===id) delete state.synced[key];
    if(state.removedTemplates) delete state.removedTemplates[id];
    state.synced[`${pkg.packageId}@${pkg.version}`]={packageId:pkg.packageId,version:pkg.version,templateId:id,syncedAt:new Date().toISOString(),installedFiles:files.map((file)=>({path:file.relative,created:previous.find((item)=>item.path===file.relative)?.created ?? (!existed.has(file.target) || file.relative.startsWith(sourcePrefix) || file.relative===doc),sha256:hashFile(file.target)}))};
    fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n');
  } catch(error) {
    for(const file of touched) {if(existed.has(file)) fs.copyFileSync(inside(backup,path.relative(root,file)),file);else if(fs.existsSync(file)) fs.unlinkSync(file);}
    throw error;
  }
  console.log(`Updated ${id} to ${pkg.version}. Backup: ${backupRel}`);
} catch(error) {console.error(error.message);process.exitCode=1;}
