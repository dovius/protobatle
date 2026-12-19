import { build } from 'esbuild'
import { mkdirSync, copyFileSync, cpSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
const packages=['react','react-dom','scheduler','lucide-react','zod','@fontsource-variable/dm-sans','@fontsource/ibm-plex-mono']
writeFileSync('dist/licenses.txt',packages.map(name=>name+'\n'+readFileSync('node_modules/'+name+'/LICENSE','utf8')).join('\n\n'))
copyFileSync('src/ui/index.html', 'dist/index.html')
cpSync('src/ui/art', 'dist/art', {recursive:true})
await build({
  entryPoints: ['src/ui/main.tsx'], tsconfig: 'tsconfig.json', bundle: true, external: ['/art/*'], minify: true,
  target: ['es2022','safari16'], outdir: 'dist', loader: { '.woff2': 'file', '.woff': 'file' },
  define: { 'process.env.NODE_ENV': '"production"' }
})
