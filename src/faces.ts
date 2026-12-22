import type { Specimen } from './anatomy'

export type Faces = (HTMLImageElement | HTMLCanvasElement)[]

export async function loadFaces(specimen: Specimen): Promise<Faces> {
  try {
    return await Promise.all(['top',0,1,2,3].map(async name => {
      const image = new Image()
      image.src = './specimens/'+specimen+'-'+name+'.webp'
      await image.decode()
      return image
    }))
  } catch {
    const {topTexture,wallTexture} = await import('./tissue')
    return [topTexture(specimen), ...[5,4,5,4].map((width,i)=>wallTexture(width,i,specimen))]
  }
}
