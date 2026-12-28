"""Run python baseline.py features.json after installing scikit-learn."""
import json
import sys
from collections import Counter, defaultdict
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import classification_report, confusion_matrix

with open(sys.argv[1], encoding="utf-8") as source:
    data = json.load(source)

train = [r for r in data["rows"] if r["split"] == "train"]
validation = [r for r in data["rows"] if r["split"] == "validation"]
groups = lambda rows: {data["manifest"][r["take"]][data["by"]] for r in rows}
if not train or not validation or groups(train) & groups(validation):
    raise ValueError("Expected disjoint training and validation groups")

# Independent sklearn baseline. The browser forest uses different split rules.
model = RandomForestClassifier(n_estimators=31, max_depth=9, random_state=42)
model.fit([r["x"] for r in train], [r["y"] for r in train])
votes = defaultdict(Counter)
for row, prediction in zip(validation, model.predict([r["x"] for r in validation])):
    votes[row["take"]][int(prediction)] += 1
names = data["classes"]
actual = [names.index(data["manifest"][i]["label"]) for i in votes]
predicted = [min(v, key=lambda k: (-v[k], k)) for v in votes.values()]
print(classification_report(actual, predicted, target_names=names, zero_division=0))
print(confusion_matrix(actual, predicted))
