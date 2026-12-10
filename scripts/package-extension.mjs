import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {deflateRawSync} from 'node:zlib';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const names=['manifest.json','background.js','bridge.mjs','content.js','README.txt'];
const crc32=bytes=>{
  let crc=0xffffffff;
  for(const byte of bytes){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
};
const local=[];const central=[];let offset=0;
for(const name of names){
  const data=await fs.readFile(path.join(root,'extensions/magnit-cart',name));
  const packed=deflateRawSync(data);const filename=Buffer.from(name);const crc=crc32(data);
  const header=Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50,0);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);
  header.writeUInt16LE((46<<9)|(1<<5)|1,12);header.writeUInt32LE(crc,14);header.writeUInt32LE(packed.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(filename.length,26);
  const record=Buffer.alloc(46);
  record.writeUInt32LE(0x02014b50,0);record.writeUInt16LE(20,4);header.copy(record,6,4,30);record.writeUInt32LE(offset,42);
  local.push(header,filename,packed);central.push(record,filename);offset+=header.length+filename.length+packed.length;
}
const directory=Buffer.concat(central);const end=Buffer.alloc(22);
end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(names.length,8);end.writeUInt16LE(names.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
await fs.mkdir(path.join(root,'public'),{recursive:true});
await fs.writeFile(path.join(root,'public/magnit-cart-extension.zip'),Buffer.concat([...local,directory,end]));
console.log(`Расширение Chrome упаковано: ${names.length} файлов`);
