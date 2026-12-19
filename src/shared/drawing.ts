import { z } from 'zod'

const coords=z.array(z.int().min(0).max(1000)).min(2).max(12000).refine(a=>a.length%2===0)
export const drawingSchema=z.strictObject({
  rev:z.int().min(1).max(1000000),done:z.boolean(),
  strokes:z.array(z.strictObject({color:z.int().min(0).max(8),size:z.union([z.literal(16),z.literal(36),z.literal(72)]),points:coords})).max(180)
}).refine(d=>d.strokes.reduce((n,s)=>n+s.points.length,0)<=12000)
