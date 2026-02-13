from pathlib import Path
text = Path("PurchaseOrdersPage.jsx").read_text().splitlines()
for i,line in enumerate(text):
    if "const normalizedLine = {" in line:
        for j in range(i, i+30):
            print(f"{j+1}: {text[j]}")
        break
