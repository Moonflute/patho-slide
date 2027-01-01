import {useLayoutEffect,useRef} from 'react'

// Native lazy loading can request the next several screens at once. These
// lists have fixed thumbnail slots, so a single observer can limit lookahead.
export function useThumbnails(){
  const root=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const images=root.current?.querySelectorAll<HTMLImageElement>('img[data-src]:not([src])')
    if(!images?.length)return
    function display(image:HTMLImageElement){
      image.src=image.dataset.src!
    }
    if(!('IntersectionObserver' in window)){
      images.forEach(display)
      return
    }
    const observer=new IntersectionObserver(entries=>{
      for(const {target,isIntersecting} of entries)if(isIntersecting){
        display(target as HTMLImageElement)
        observer.unobserve(target)
      }
    },{rootMargin:'140px 0px'})
    images.forEach(img=>observer.observe(img))
    return ()=>observer.disconnect()
  })
  return root
}
