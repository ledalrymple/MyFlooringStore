from pathlib import Path
path = Path('PurchaseOrdersPage.jsx')
text = path.read_text()
old_norm = "      const normalizedLine = {\n        inventoryItemId: lineDraft.inventoryItemId,\n"
if old_norm not in text:
    raise SystemExit('normalizedLine block not found')
new_norm = "      const normalizedLine = {\n        inventoryItemId: lineDraft.inventoryItemId,\n        inventoryItem: lineDraft.inventoryItemId,\n"
text = text.replace(old_norm, new_norm, 1)
old_loop = "      const inventoryItemId = String(line.inventoryItemId || '').trim();\n"
if old_loop not in text:
    raise SystemExit('inventoryItemId assignment not found')
new_loop = "      const inventoryItemId = String(line.inventoryItemId || line.inventoryItem?._id || line.inventoryItem || '').trim();\n"
text = text.replace(old_loop, new_loop, 1)
path.write_text(text)
