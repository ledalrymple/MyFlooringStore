from pathlib import Path
text=Path("PurchaseOrdersPage.jsx").read_text().splitlines()
for i,line in enumerate(text):
    if "showItemModal" in line:
        for j in range(i-5, i+5):
            print(f"{j+1}: {text[j]}")
        break
