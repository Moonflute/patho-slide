import {Microscope,Columns2,Box,FlaskConical,Droplet,Dna} from 'lucide-react'
import topics from '../PLAN.md?topics'
import {residentData} from './residentData'
export {normalize} from './normalize'

const icons={read:Microscope,cases:Columns2,models:Box,stain:FlaskConical,hem:Droplet,mol:Dna}
const data=residentData(topics)
export const sections=data.sections.map(section=>({...section,icon:icons[section.id]}))
export const {byID,terms}=data
export const flagKey='patho-slide:reading-stars:v1'
