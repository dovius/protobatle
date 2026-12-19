import { existsSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
if (!existsSync('.env')) {
  const gen=()=>randomBytes(18).toString('base64url')
  writeFileSync('.env','ADMIN_SECRET='+gen()+'\nBACKUP_KEY='+gen()+'\nPUBLIC_URL=\nPORT=3100\n',{mode:0o600,flag:'wx'})
  console.log('Sukurta .env. Administratoriaus slaptažodis yra ADMIN_SECRET eilutėje.')
} else console.log('Esamas .env paliktas nepakeistas.')
