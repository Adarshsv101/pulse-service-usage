// Static hosts can serve the same response as the local API for this fixed dataset.
import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { loadUsage } from './data.js'

cpSync('public', 'dist', { recursive: true })
mkdirSync('dist/api', { recursive: true })
writeFileSync('dist/api/usage.json', JSON.stringify(loadUsage()))
