from pathlib import Path
text=Path("PurchaseOrdersPage.jsx").read_text().splitlines()
for i,line in enumerate(text):
    if "open={showItemModal}" in line or "title=\"New inventory item\"" in line:
        for j in range(i-10, i+40):
            print(f"{j+1}: {text[j]}")
        break
