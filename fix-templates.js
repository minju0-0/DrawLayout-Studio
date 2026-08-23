const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'lib/templates/starterTemplates.ts');
let content = fs.readFileSync(filePath, 'utf-8');

// Fix token keys
content = content.replace(/key: '--(color-[^']+)'/g, "key: '$1'");

// Fix textContent in text and button nodes
content = content.replace(/styleProps:\s*\{\s*text:\s*'([^']+)'(.*)\}/g, "textContent: '$1', styleProps: {$2}");
// Clean up empty styleProps if any exist
content = content.replace(/styleProps:\s*\{\s*,\s*/g, "styleProps: { ");

// Fix type: 'flex' which is actually valid but wait, type: 'flex' IS valid, let's just make sure display: 'flex' has direction where needed.
// Wait! `display: 'flex'` requires `direction: 'row'` or `'column'`.
// In starterTemplates.ts, I see `layoutProps: { display: 'flex', width: 260, height: 36 }`
content = content.replace(/layoutProps:\s*\{\s*display:\s*'flex',\s*width/g, "layoutProps: { display: 'flex', direction: 'row', width");

fs.writeFileSync(filePath, content);
console.log('Fixed templates!');
