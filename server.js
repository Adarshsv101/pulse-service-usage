import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { loadUsage } from './data.js'

const usage = JSON.stringify(loadUsage())
const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/metrics.js': ['metrics.js', 'text/javascript'],
  '/pulse.svg': ['pulse.svg', 'image/svg+xml']
}

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  }
  if (path === '/api/usage.json') {
    return res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }).end(usage)
  }
  if (!Object.hasOwn(files, path)) return res.writeHead(404).end('Not found')
  const [file, type] = files[path]
  try {
    const body = await readFile(new URL('./public/' + file, import.meta.url))
    res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(body)
  } catch {
    res.writeHead(500).end('Unable to read page')
  }
})

const port = Number(process.env.PORT || 3000)
server.listen(port, () => console.log(`Pulse is running at http://localhost:${port}`))
