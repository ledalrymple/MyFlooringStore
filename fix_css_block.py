from pathlib import Path
path = Path('frontend/src/styles/dashboard.css')
text = path.read_text()
old = '\\n.list-row-template .quote-actions .action-btn,\\n.list-row-template .order-actions .action-btn {\\n  padding: 0.15rem 0.45rem !important;\\n  font-size: 0.7rem !important;\\n  font-weight: 600 !important;\\n  line-height: 1 !important;\\n  min-height: 20px !important;\\n  height: 20px !important;\\n  border-radius: 6px;\\n  text-transform: none !important;\\n  letter-spacing: 0 !important;\\n}\\n\\n.list-row-template .quote-actions .action-btn span,\\n.list-row-template .order-actions .action-btn span {\\n  line-height: 1 !important;\\n  display: inline-flex;\\n  align-items: center;\\n  justify-content: center;\\n  padding: 0;\\n  letter-spacing: inherit;\\n}\\n'
if old not in text:
    raise SystemExit('pattern not found')
new = """\n.list-row-template .quote-actions .action-btn,\n.list-row-template .order-actions .action-btn {\n  padding: 0.15rem 0.45rem !important;\n  font-size: 0.7rem !important;\n  font-weight: 600 !important;\n  line-height: 1 !important;\n  min-height: 20px !important;\n  height: 20px !important;\n  border-radius: 6px;\n  text-transform: none !important;\n  letter-spacing: 0 !important;\n}\n\n.list-row-template .quote-actions .action-btn span,\n.list-row-template .order-actions .action-btn span {\n  line-height: 1 !important;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  padding: 0;\n  letter-spacing: inherit;\n}\n"""
text = text.replace(old, new, 1)
path.write_text(text)
