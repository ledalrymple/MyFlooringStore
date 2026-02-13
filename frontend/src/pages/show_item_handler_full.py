from pathlib import Path
text=Path("PurchaseOrdersPage.jsx").read_text().splitlines()
for i,line in enumerate(text):
    if "const handleCreateInventoryItem" in line:
        for j in range(i, i+50):
            print(f"{j+1}: {text[j]}")
        break
