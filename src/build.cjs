const fs = require('fs'),
  esbuild = require('esbuild')
fs.mkdirSync('../outputs', { recursive: true })
let script = esbuild.buildSync({
  entryPoints: ['main.js'],
  bundle: true,
  minify: true,
  write: false,
  legalComments: 'none',
  target: 'es2018',
}).outputFiles[0].text
const html = fs.readFileSync('ui.html', 'utf8').replace('/*JS*/', () => script.replace(/<\/script/gi, '<\\/script')) +
    '<!--' +
    fs.readFileSync('node_modules/three/LICENSE', 'utf8') +
    '-->'
fs.writeFileSync('../outputs/霜渡.html',html)
fs.writeFileSync('../outputs/霜渡-兼容版.html',html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-renderer="canvas">').replace('<title>霜渡','<title>霜渡 · 兼容版'))
