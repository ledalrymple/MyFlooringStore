from pathlib import Path
path = Path('frontend/src/components/AdminQuotesPanel.jsx')
lines = path.read_text(encoding='utf-8').splitlines()
start = next(i for i,line in enumerate(lines) if 'className={dmin-popup admin-popup--quote' in line)
form_line_index = next(i for i in range(start, len(lines)) if '<form' in lines[i])
end = next(i for i in range(form_line_index, len(lines)) if lines[i].strip() == '</form>')
inner_lines = lines[form_line_index+1:end]
actions_idx = max(i for i,line in enumerate(inner_lines) if 'popup-actions-row' in line)
actions_end = next(i for i in range(actions_idx, len(inner_lines)) if inner_lines[i].strip() == '</div>')
inner_lines = inner_lines[:actions_idx] + inner_lines[actions_end+1:]
form_line = lines[form_line_index]
if 'id=' not in form_line:
    form_line = form_line.replace('<form ', '<form id= quote-form ', 1)
popup_block = [
    '      <PopupTemplate',
    '        title={editingId ? Edit Quote : Add Quote}',
    '        visible={showForm}',
    '        onClose={() => setShowForm(false)}',
    '        maxWidth=720px',
    '      >',
    form_line,
]
popup_block.extend(inner_lines)
popup_block.append('        </form>')
popup_block.append('      </PopupTemplate>')
new_lines = lines[:start] + popup_block + lines[end+1:]
path.write_text('\n'.join(new_lines) + '\n', encoding='utf-8')
