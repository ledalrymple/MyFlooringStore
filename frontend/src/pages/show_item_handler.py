from pathlib import Path
text=Path("PurchaseOrdersPage.jsx").read_text().splitlines()
for i,line in enumerate(text):
    if "handleCreateInventoryItem" in line:
        for j in range(i-5, i+15):
            print(f"{j+1}: {text[j]}")
        break
