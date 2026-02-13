const fs = require(\" "fs\);
const parser = require(\" "@babel/parser\);
const content = fs.readFileSync(\" "frontend/src/components/AdminOrdersPanel.jsx\, \utf8\);
try {
  parser.parse(content, { sourceType: \" "module\, plugins: [\jsx\] });
  console.log(\" "parsed\);
} catch (err) {
  console.error(err.message);
}
