import { cellGland, cellRow, cellSector, sectorCount, goblet, type Specimen } from './anatomy.ts'

export type CellSite = { id: number; x: number; y: number; area: number }
export function visibleCells(ids: Uint16Array, w: number, h: number) {
  const sites = new Map<number, CellSite>()
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i]
    if (!id) continue
    let site = sites.get(id)
    if (!site) {
      site = { id, x: 0, y: 0, area: 0 }
      sites.set(id, site)
    }
    site.x += i % w
    site.y += Math.floor(i / w)
    site.area++
  }
  for (const site of sites.values()) {
    site.x /= w*site.area
    site.y /= h*site.area
    site.area /= w*h
  }
  return Array.from(sites.values())
}

// Only use cells that actually intersect the current field. Choose a short
// strip along the cut, keeping the original addresses for both hit tests.
export function cellStrip(sites: CellSite[], selected: number, specimen: Specimen, preferGoblet?: boolean) {
  const distance = (s: CellSite) => Math.hypot(s.x-.5,s.y-.5) + Math.max(0,.00065 - s.area)*200
  const choice = sites.filter(s => preferGoblet === undefined || goblet(s.id,specimen) === preferGoblet)
  const active = selected || (choice.length ? choice : sites).reduce<CellSite | null>(
    (best,s) => !best || distance(s)<distance(best) ? s : best, null)?.id || 0
  if (!active) return []
  const count = sectorCount(specimen)
  function offset(id:number) {
    const da = (cellSector(id)-cellSector(active)+count*1.5)%count-count/2
    const dr = cellRow(id)-cellRow(active)
    return { da, dr, d: Math.hypot(da,dr) }
  }
  const sameGland = sites.filter(s=>cellGland(s.id)===cellGland(active) && s.id !== active && s.area > .00008)
  const near = sameGland.map(s=>({id:s.id,...offset(s.id)})).filter(s=>s.d < 5)
    .sort((a,b)=>a.d-b.d).slice(0,4)
  return [active, ...near.map(n=>n.id)]
}

export function highlightCell(canvas: HTMLCanvasElement, cells: Uint16Array, w:number, h:number, id:number) {
  canvas.width = w; canvas.height = h
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(w,h)
  const radius = Math.max(1, Math.round(w/510))
  for(let i=0; i<cells.length;i++) {
    if (cells[i] !== id) continue
    const edge = cells[i-w] !== id || cells[i+w] !== id || cells[i-1] !== id || cells[i+1] !== id
    if (!edge) continue
    for (let y=-radius; y<=radius; y++) for(let x=-radius; x<=radius; x++) {
      const p = (i + x + y*w)*4
      pixels.data[p+1] = 241; pixels.data[p+2] = 236; pixels.data[p+3] = 255
    }
  }
  ctx.putImageData(pixels,0,0)
}
