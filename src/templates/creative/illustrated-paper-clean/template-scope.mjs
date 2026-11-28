import fs from 'node:fs';
import path from 'node:path';

export function assertPaperTemplate(videoDirectory) {
  const selectedFile=path.join(videoDirectory,'template.txt');
  const selected=fs.existsSync(selectedFile)?fs.readFileSync(selectedFile,'utf8').trim():null;
  if(selected!=='creative/illustrated-paper-clean')throw Error('This private tool requires template.txt = creative/illustrated-paper-clean. Use the selected template\'s own tools or the common workflow.');
}
