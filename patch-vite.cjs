const fs = require('fs');
const path = require('path');

const filesToPatch = [
  path.join(__dirname, 'node_modules/vite/dist/client/client.mjs'),
  path.join(__dirname, 'node_modules/vite/dist/client/bundledDevClient.mjs'),
];

filesToPatch.forEach((filePath) => {
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');
    let modified = false;

    // Patch 1: ws.send(JSON.stringify(data)) -> safe guard
    if (content.includes('ws.send(JSON.stringify(data));')) {
      content = content.replace(
        /ws\.send\(JSON\.stringify\(data\)\);/g,
        'if (ws && typeof ws.send === "function" && ws.readyState === 1) { try { ws.send(JSON.stringify(data)); } catch(e){} }'
      );
      modified = true;
    }

    // Patch 2: wsTransport.send(data) -> safe guard
    if (content.includes('wsTransport.send(data);')) {
      content = content.replace(
        /wsTransport\.send\(data\);/g,
        'try { wsTransport?.send?.(data); } catch(e){}'
      );
      modified = true;
    }

    // Patch 3: return transport.send(data) -> safe guard
    if (content.includes('return transport.send(data);')) {
      content = content.replace(
        /return transport\.send\(data\);/g,
        'try { return transport?.send?.(data); } catch(e){}'
      );
      modified = true;
    }

    // Patch 4: await invokeableTransport.send(data) -> safe guard
    if (content.includes('await invokeableTransport.send(data);')) {
      content = content.replace(
        /await invokeableTransport\.send\(data\);/g,
        'try { await invokeableTransport?.send?.(data); } catch(e){}'
      );
      modified = true;
    }

    if (modified) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`[patch-vite] Successfully patched ${filePath}`);
    } else {
      console.log(`[patch-vite] Already patched or no matching patterns in ${filePath}`);
    }
  }
});
