from pathlib import Path
text = Path('frontend/src/components/AdminOrdersPanel.jsx').read_text(encoding='utf-8')
start = text.index('<div className= panel-body panel-body--scroll>')
end = text.index('          {filtered.length > pageSize', start)
print(text[start:end])
