import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const catalogs=Object.fromEntries(['en','ru','tr'].map(language=>[language,JSON.parse(readFileSync(`src/i18n/locales/${language}.json`,'utf8'))]));
test('all languages cover the same keys and preserve interpolation parameters',()=>{
 const keys=Object.keys(catalogs.en).sort();
 for(const language of ['ru','tr']){
  assert.deepEqual(Object.keys(catalogs[language]).sort(),keys);
  for(const key of keys){
   assert.ok(catalogs[language][key].trim(),`${language}: ${key}`);
   assert.deepEqual(catalogs[language][key].match(/\{\w+\}/g)?.sort(),catalogs.en[key].match(/\{\w+\}/g)?.sort(),key);
  }
 }
});
test('literal translation keys in UI exist in the English catalog',()=>{
 const walk=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(`${dir}/${e.name}`):/\.tsx$/.test(e.name)?[`${dir}/${e.name}`]:[]);
 const symbols=new Set(['—','+','dB','https://…','NOVA PLAYER']);
 for(const path of walk('src')){
  const source=readFileSync(path,'utf8');
  for(const match of source.matchAll(/\bt\(("(?:[^"\\]|\\.)*")/g)){
   const key=JSON.parse(match[1]);assert.ok(key in catalogs.en||symbols.has(key),`${path}: ${key}`);
  }
 }
});
