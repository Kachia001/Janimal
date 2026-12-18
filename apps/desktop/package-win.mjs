import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, basename } from 'node:path'
import { build } from 'vite'
import electron from 'electron'
import manifest from './package.json' with { type: 'json' }

if (process.platform !== 'win32') throw new Error('Windows에서 실행해 주세요.')
const output = join(import.meta.dirname, 'dist', 'windows')
const app = join(output, 'resources', 'app')
await mkdir(app, { recursive: true })
if (process.argv.includes('--app-only')) {
  // Windows locks the running Electron binary. Only reuse a matching runtime.
  const version = (folder) => readFile(join(folder, 'version'), 'utf8')
  if ((await version(output)) !== (await version(dirname(electron))))
    throw new Error('앱을 종료하고 전체 패키지를 다시 빌드하세요.')
} else {
  await cp(dirname(electron), output, {
    recursive: true,
    filter: (file) => !['electron.exe', 'default_app.asar'].includes(basename(file)),
  })
  await cp(electron, join(output, 'Pogeun Admin.exe'))
}
await build({
  configFile: false,
  ssr: { noExternal: true, external: ['electron'] },
  build: {
    ssr: 'main.cjs',
    target: 'node24',
    outDir: app,
    emptyOutDir: false,
    license: true,
    rolldownOptions: { output: { format: 'cjs', entryFileNames: 'main.cjs' } },
  },
})
await cp('dist/ui', join(app, 'dist/ui'), { recursive: true })
await cp('node_modules/pretendard/dist/LICENSE.txt', join(app, 'Pretendard-LICENSE.txt'))
await cp('preload.cjs', join(app, 'preload.cjs'))
const { name, productName, version, main } = manifest
await writeFile(join(app, 'package.json'), JSON.stringify({ name, productName, version, main }))
console.log(join(output, 'Pogeun Admin.exe'))
