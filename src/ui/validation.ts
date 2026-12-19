import { z } from 'zod'

// Naršyklės CSP draudžia dinaminį kodą. Šią nuostatą reikia įkelti prieš kuriant schemas.
z.config({jitless:true})
