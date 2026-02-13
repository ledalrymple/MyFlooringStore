from pathlib import Path
lines=Path('frontend/src/components/AdminQuotesPanel.jsx').read_text(encoding='utf-8').splitlines()
start=next(i for i,line in enumerate(lines) if 'PopupTemplate' in line and 'Quote' in line and 'visible' in line)
for j in range(start-5, min(start+80, len(lines))):
    if 0<=j<len(lines):
        print(f'{j+1:04d}: {lines[j]}')
