import http from 'http';
import fs from 'fs';
import path from 'path';
import { WebSocketServer } from 'ws';
import chokidar from 'chokidar';

const PORT = 4300;
const SRC_DIR = path.resolve('./src');

/**
 * The Shell: Reset CSS, Boilerplate, and Live Reload Script
 */
const getWrapper = (content, cssPath = null, isCatalog = false) => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${isCatalog ? 'Component Catalog' : 'DINOMLX Component'}</title>
    <style>
        /* Modern Reset */
        *, *::before, *::after { box-sizing: border-box; }
        body { margin: 0; font-family: system-ui, sans-serif; line-height: 1.5; padding: 2rem; background: #f4f4f9; color: #333; }
        #root { background: white; padding: 2rem; border-radius: 8px; border: 1px solid #ddd; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1); }
        h1 { margin-top: 0; font-size: 1.25rem; color: #666; border-bottom: 2px solid #eee; padding-bottom: 0.5rem; margin-bottom: 1.5rem; }
        .catalog-list { list-style: none; padding: 0; display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
        .catalog-item a { display: block; padding: 1rem; background: white; border: 1px solid #ddd; border-radius: 6px; text-decoration: none; color: #0070f3; font-weight: 600; text-align: center; transition: transform 0.1s; }
        .catalog-item a:hover { border-color: #0070f3; transform: translateY(-2px); }
        .back-link { display: inline-block; margin-bottom: 1rem; text-decoration: none; font-size: 0.875rem; color: #666; }
    </style>
    ${cssPath ? `<link rel="stylesheet" href="${cssPath}">` : ''}
</head>
<body>
    ${!isCatalog ? '<a href="/" class="back-link">← Back to Catalog</a>' : ''}
    <h1>${isCatalog ? '📦 DINOMLX Component Catalog' : '🛠️ Component Preview'}</h1>
    <div id="root">${content}</div>
    <script>
        const ws = new WebSocket('ws://localhost:${PORT}');
        ws.onmessage = (msg) => { if(msg.data === 'reload') window.location.reload(); };
    </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const pathname = url.pathname;

    // --- CASE 1: The Catalog (Home Page) ---
    if (pathname === '/') {
        const folders = fs.readdirSync(SRC_DIR).filter(file => {
            const fullPath = path.join(SRC_DIR, file);
            return fs.statSync(fullPath).isDirectory() && fs.existsSync(path.join(fullPath, `${file}.html`));
        });

        const catalogHtml = `
            <ul class="catalog-list">
                ${folders.map(f => `<li class="catalog-item"><a href="/${f}">${f}</a></li>`).join('')}
            </ul>
        `;

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(getWrapper(catalogHtml, null, true));
    }

    // --- CASE 2: CSS Files (Automatic Mapping) ---
    if (pathname.endsWith('.css')) {
        const cssFilePath = path.join(SRC_DIR, pathname);
        if (fs.existsSync(cssFilePath)) {
            res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
            return res.end(fs.readFileSync(cssFilePath));
        }
    }

    // --- CASE 3: Component View ---
    const componentName = pathname.slice(1); // e.g., "button"
    const componentDir = path.join(SRC_DIR, componentName);
    const htmlPath = path.join(componentDir, `${componentName}.html`);
    const cssRelPath = `/${componentName}/index.css`;
    const cssFullPath = path.join(componentDir, 'index.css');

    if (fs.existsSync(htmlPath)) {
        const htmlContent = fs.readFileSync(htmlPath, 'utf-8');
        const hasCss = fs.existsSync(cssFullPath);
        
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(getWrapper(htmlContent, hasCss ? cssRelPath : null));
    }

    // 404
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Component Not Found');
});

// --- LIVE RELOAD ---
const wss = new WebSocketServer({ server });
chokidar.watch(SRC_DIR).on('change', (p) => {
    console.log(`File changed: ${path.relative(SRC_DIR, p)}`);
    wss.clients.forEach(client => {
        if (client.readyState === 1) client.send('reload');
    });
});

server.listen(PORT, () => console.log(`\n🚀 DINOMLX Workbench: http://localhost:${PORT}\n`));