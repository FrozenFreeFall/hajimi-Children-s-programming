// 可选的离线打包工具，仅使用 Node 内置模块。运行 node build.mjs。
import {readFileSync,writeFileSync} from 'node:fs';
const path = name => new URL(name,import.meta.url);
const read = name => readFileSync(path(name),'utf8').trim();

const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)">/g, (_,file) => {
    const css = read(file).replace(/url\(['"](assets\/[\w.-]+)['"]\)/g, (_,src) => {
      const mime = src.endsWith('.svg') ? 'image/svg+xml' : 'image/webp';
      return 'url("data:' + mime + ';base64,' + readFileSync(path(src)).toString('base64') + '")';
    });
    return '<style>\n/* '+file+' */\n'+css+'\n</style>';
  })
  .replace(/<script src="([\w.-]+\.js)"><\/script>/g, (_,file) =>
    '<script>\n// '+file+'\n'+read(file).replace(/<\/script/gi,'<\\/script')+'\n</script>');

if (/url\(['"]?assets\/|script src=|rel="stylesheet"/.test(html)) throw Error('存在未打包的本地文件');
writeFileSync(path('哈基米儿童编程.html'),html);
console.log('生成哈基米儿童编程.html，共 '+Buffer.byteLength(html)+' 字节。');
