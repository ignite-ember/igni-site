import type { ReactNode } from 'react'
import { CodeLoop, DocLoop, FactoryLoop, FleetLoop } from './ModuleLoops'

/** The four modules, each with its line and its drawing: the platform scene and the foot of a module's page. */
export const MODULES: { name: string; href: string; line: string; drawing: ReactNode }[] = [
  { name: 'DocChain', href: '/docchain', line: 'Every version, every approval, and all that depends on them.', drawing: <DocLoop /> },
  { name: 'Fleet', href: '/fleet', line: 'A VM for every person and app, awake only when needed.', drawing: <FleetLoop /> },
  { name: 'CodeIndex', href: '/codeindex', line: 'Knows your code: ask it, or let it review a PR.', drawing: <CodeLoop /> },
  { name: 'Factory', href: '/factory', line: 'Your own model, better with every use.', drawing: <FactoryLoop /> },
]
