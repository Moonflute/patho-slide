// Plain data keeps a chapter usable from both the reader and an open lab.
// Each citation points to a standard, an original article or documentation.
import type {references} from './references.ts'
export type Diagram='sampling'|'separation'|'field'|'prevalence'
export type Row=[string,string,string]
export type Block=
  | ['text',string,string,...string[]]
  | ['math',string,string,string,...string[]]
  | ['table',string,Row,...Row[]]
  | ['figure',Diagram]
export type Chapter={
  name:string
  title:string
  keywords:string
  question:string
  blocks:Block[]
  answer:string
  review:[string,string]
  sources:(keyof typeof references)[]
}
