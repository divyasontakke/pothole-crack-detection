
from pathlib import Path
from collections import Counter
import cv2

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data" / "processed" / "yolo_seg"

print("========== DATASET VALIDATION ==========")

for split in ["train", "val", "test"]:
    image_dir = DATA / "images" / split
    label_dir = DATA / "labels" / split

    images = list(image_dir.glob("*"))
    labels = list(label_dir.glob("*.txt"))

    print(f"\n{split.upper()}")
    print("Images:", len(images))
    print("Labels:", len(labels))

    if len(images) != len(labels):
        print("WARNING: Image-label count mismatch!")

    classes = Counter()
    empty_labels = []
    invalid_labels = []

    for label_path in labels:
        content = label_path.read_text().strip()

        if not content:
            empty_labels.append(label_path.name)
            continue

        for line in content.splitlines():
            values = line.split()

            try:
                class_id = int(values[0])
                coordinates = [float(x) for x in values[1:]]

                if class_id not in [0, 1]:
                    raise ValueError("Invalid class ID")

                if len(coordinates) < 6 or len(coordinates) % 2:
                    raise ValueError("Invalid polygon")

                if any(x < 0 or x > 1 for x in coordinates):
                    raise ValueError("Coordinates outside 0-1")

                classes[class_id] += 1

            except Exception:
                invalid_labels.append(label_path.name)
                break

    print("Pothole polygons:", classes[0])
    print("Crack polygons:", classes[1])
    print("Empty labels:", len(empty_labels))
    print("Invalid labels:", len(invalid_labels))

    for name in invalid_labels[:5]:
        print("Invalid:", name)

print("\nValidation check finished.")
