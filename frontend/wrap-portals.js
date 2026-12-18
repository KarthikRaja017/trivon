const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else if (file.endsWith('.tsx')) {
      results.push(file);
    }
  });
  return results;
}

const files = walk('d:/orynez/frontend/src/components');
let processedCount = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  if (!content.includes('fixed inset-0')) return;
  if (!content.includes('z-50')) return; // ensure it's a modal
  if (content.includes('import Portal from')) return;

  try {
    const parts = file.split(/src[\\\/]components[\\\/]/);
    if (parts.length < 2) return;
    
    const subPath = parts[1];
    const depth = subPath.split(/[\\\/]/).length - 1;
    const relativePath = depth === 0 ? './ui/Portal' : '../'.repeat(depth) + 'ui/Portal';

    // 1. insert import
    if (content.includes('import React')) {
      content = content.replace(/(import React.*?;\r?\n)/, `$1import Portal from "${relativePath.replace(/\\/g, '/')}";\n`);
    } else {
      content = `import Portal from "${relativePath.replace(/\\/g, '/')}";\n` + content;
    }

    // 2. wrap return
    const lastReturnIdx = content.lastIndexOf('return (');
    if (lastReturnIdx === -1) return;

    const before = content.slice(0, lastReturnIdx);
    let after = content.slice(lastReturnIdx);

    after = after.replace('return (', 'return (\n    <Portal>');

    const lastParenIdx = after.lastIndexOf(');');
    if (lastParenIdx !== -1) {
      after = after.slice(0, lastParenIdx) + '  </Portal>\n  ' + after.slice(lastParenIdx);
    }

    fs.writeFileSync(file, before + after);
    processedCount++;
    console.log('Wrapped with Portal:', file);
  } catch(e) {
    console.error('Error on', file, e);
  }
});

console.log('Total Modals wrapped in Portal:', processedCount);
