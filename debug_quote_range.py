from pathlib import Path
lines=Path('frontend/src/components/AdminQuotesPanel.jsx').read_text(encoding='utf-8').splitlines()
start=None
for i in range(len(lines)-1):
    if lines[i].strip().startswith('<div') and '<PopupTemplate' in lines[i+1]:
        start=i
        break
end=next(i for i,line in enumerate(lines) if line.strip() == '{showView && (')
print('start', start, 'end', end)
print('\n'.join(f'{j+1:04d}: {lines[j]}' for j in range(start, start+5)))
print('...')
print('\n'.join(f'{j+1:04d}: {lines[j]}' for j in range(end-5, end)))
