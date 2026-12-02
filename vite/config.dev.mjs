import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { saveLevelFile } from './level-store.mjs'

const overridesFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public/level-overrides.json')

function levelSavePlugin() {
    return {
        name: 'level-save',
        configureServer(server) {
            server.middlewares.use('/api/level', (req, res) => {
                if (req.method !== 'POST') {
                    res.statusCode = 405
                    res.end()
                    return
                }
                const chunks = []
                let size = 0
                let dropped = false
                req.on('data', (chunk) => {
                    size += chunk.length
                    if (size > 100000) {
                        dropped = true
                        res.statusCode = 413
                        res.end()
                        req.destroy()
                        return
                    }
                    chunks.push(chunk)
                })
                req.on('end', () => {
                    if (dropped) return
                    try {
                        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
                        if (!saveLevelFile(overridesFile, body)) {
                            res.statusCode = 400
                            res.end()
                            return
                        }
                        res.setHeader('Content-Type', 'application/json')
                        res.end('{"ok":true}')
                    } catch {
                        if (!res.writableEnded) {
                            res.statusCode = 400
                            res.end()
                        }
                    }
                })
            })
        },
    }
}

// https://vitejs.dev/config/
export default defineConfig({
    base: './',
    plugins: [
        react(),
        levelSavePlugin(),
    ],
    server: {
        port: 8080
    }
})
