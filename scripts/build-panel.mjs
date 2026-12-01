import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStudioBodyHtml, buildStudioStyles } from '../mcp/studio-template.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const res = await build({
  entryPoints: [join(root, 'mcp', 'panel-entry.mjs')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2022'],
  minify: true,
  write: false,
});

const jsCode = res.outputFiles[0].text;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Ghost Prompt</title>
<style>${buildStudioStyles()}</style>
</head>
<body>
${buildStudioBodyHtml()}
<script>${jsCode.replace(/<\/script>/gi, '<\\/script>')}</script>
</body>
</html>
`;

const outPath = join(root, 'mcp', 'panel.html');
writeFileSync(outPath, html, 'utf-8');
console.log(`Built ${outPath} (${Buffer.byteLength(html)} bytes)`);
