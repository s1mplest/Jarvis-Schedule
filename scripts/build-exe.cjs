const fs = require('fs')
const path = require('path')

const root = path.resolve(__dirname, '..')
const electronDist = path.join(root, 'node_modules', 'electron', 'dist')
const outDir = path.join(root, 'release', '贾维斯-win32-x64')
const appDir = path.join(outDir, 'resources', 'app')

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

// 1. 确保输出目录存在
fs.mkdirSync(appDir, { recursive: true })

// 2. 复制 Electron 运行时
console.log('复制 Electron 运行时...')
for (const entry of fs.readdirSync(electronDist, { withFileTypes: true })) {
  const src = path.join(electronDist, entry.name)
  const dest = path.join(outDir, entry.name)
  if (entry.isDirectory()) {
    copyDir(src, dest)
  } else {
    fs.copyFileSync(src, dest)
  }
}

// 3. 复制应用文件
console.log('复制应用文件...')
copyDir(path.join(root, 'dist'), path.join(appDir, 'dist'))
copyDir(path.join(root, 'electron'), path.join(appDir, 'electron'))
fs.copyFileSync(path.join(root, 'package.json'), path.join(appDir, 'package.json'))

// 4. 重命名可执行文件
const oldExe = path.join(outDir, 'electron.exe')
const newExe = path.join(outDir, '贾维斯.exe')
if (fs.existsSync(newExe)) fs.unlinkSync(newExe)
fs.renameSync(oldExe, newExe)

console.log('打包完成！')
console.log('输出目录:', outDir)
console.log('可执行文件:', newExe)
