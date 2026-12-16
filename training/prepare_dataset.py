
from pathlib import Path
import random
import shutil
import hashlib

import cv2
import numpy as np
import yaml
from tqdm import tqdm


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

ROOT = Path(__file__).resolve().parent.parent

POTHOLE_DIR = ROOT / "data" / "raw" / "potholes"
CRACK_DIR = ROOT / "data" / "raw" / "DeepCrack" / "dataset"

OUTPUT_DIR = ROOT / "data" / "processed" / "yolo_seg"

SEED = 42
TRAIN_FRACTION = 0.80


# --------------------------------------------------
# HELPER FUNCTIONS
# --------------------------------------------------

def file_hash(path):
    """Calculate SHA256 to detect identical image files."""
    digest = hashlib.sha256()

    with open(path, "rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(chunk)

    return digest.hexdigest()


def split_development_records(records):
    """
    Split development data into 80% train and 20% validation.
    Test records are never passed to this function.
    """
    records = records.copy()
    random.Random(SEED).shuffle(records)

    train_count = int(len(records) * TRAIN_FRACTION)

    return {
        "train": records[:train_count],
        "val": records[train_count:]
    }


def make_directories():
    for split in ["train", "val", "test"]:
        (OUTPUT_DIR / "images" / split).mkdir(
            parents=True, exist_ok=True
        )
        (OUTPUT_DIR / "labels" / split).mkdir(
            parents=True, exist_ok=True
        )


# --------------------------------------------------
# LOAD POTHOLE DATASET
# --------------------------------------------------

def load_potholes():
    development_records = []
    test_records = []

    for original_split in ["train", "valid", "test"]:

        image_dir = POTHOLE_DIR / original_split / "images"
        label_dir = POTHOLE_DIR / original_split / "labels"

        if not image_dir.exists() or not label_dir.exists():
            raise FileNotFoundError(
                f"Missing pothole folder for {original_split}"
            )

        for image_path in sorted(image_dir.iterdir()):

            if image_path.suffix.lower() not in [
                ".jpg", ".jpeg", ".png"
            ]:
                continue

            label_path = label_dir / (image_path.stem + ".txt")

            if not label_path.exists():
                raise FileNotFoundError(
                    f"Missing pothole label: {label_path}"
                )

            record = {
                "image": image_path,
                "label": label_path,
                "source": "pothole",
                "original_split": original_split
            }

            if original_split == "test":
                test_records.append(record)
            else:
                development_records.append(record)

    return development_records, test_records


# --------------------------------------------------
# CONVERT DEEPCRACK MASKS TO YOLO POLYGONS
# --------------------------------------------------

def mask_to_yolo(mask_path):

    mask = cv2.imread(
        str(mask_path),
        cv2.IMREAD_GRAYSCALE
    )

    if mask is None:
        raise ValueError(f"Could not read mask: {mask_path}")

    height, width = mask.shape

    # White pixels represent crack regions.
    binary = np.where(mask > 127, 255, 0).astype(np.uint8)

    contours, _ = cv2.findContours(
        binary,
        cv2.RETR_EXTERNAL,
        cv2.CHAIN_APPROX_SIMPLE
    )

    polygons = []

    for contour in contours:

        perimeter = cv2.arcLength(contour, True)

        if perimeter == 0:
            continue

        epsilon = max(0.5, 0.002 * perimeter)

        simplified = cv2.approxPolyDP(
            contour,
            epsilon,
            True
        )

        points = simplified.reshape(-1, 2)

        if len(points) < 3:
            continue

        normalized = []

        for x, y in points:
            normalized.extend([
                min(max(float(x) / width, 0.0), 1.0),
                min(max(float(y) / height, 0.0), 1.0)
            ])

        if len(normalized) >= 6:
            polygons.append(normalized)

    return polygons


# --------------------------------------------------
# LOAD DEEPCRACK DATASET
# --------------------------------------------------

def load_cracks():

    development_records = []
    test_records = []

    for original_split in ["train", "test"]:

        image_dir = CRACK_DIR / f"{original_split}_img"
        mask_dir = CRACK_DIR / f"{original_split}_lab"

        if not image_dir.exists() or not mask_dir.exists():
            raise FileNotFoundError(
                f"Missing DeepCrack folders for {original_split}"
            )

        for image_path in sorted(image_dir.iterdir()):

            if image_path.suffix.lower() not in [
                ".jpg", ".jpeg", ".png"
            ]:
                continue

            mask_path = mask_dir / (image_path.stem + ".png")

            if not mask_path.exists():
                raise FileNotFoundError(
                    f"Missing DeepCrack mask: {mask_path}"
                )

            record = {
                "image": image_path,
                "label": mask_path,
                "source": "crack",
                "original_split": original_split
            }

            if original_split == "test":
                test_records.append(record)
            else:
                development_records.append(record)

    return development_records, test_records


# --------------------------------------------------
# CHECK IMAGES AND DUPLICATES
# --------------------------------------------------

def validate_and_check_duplicates(records):

    seen_hashes = {}

    for record in records:

        image = cv2.imread(str(record["image"]))

        if image is None:
            raise ValueError(
                f"Invalid image: {record['image']}"
            )

        digest = file_hash(record["image"])

        if digest in seen_hashes:
            raise ValueError(
                "Duplicate image content detected:\n"
                f"{seen_hashes[digest]}\n"
                f"{record['image']}"
            )

        seen_hashes[digest] = record["image"]

    print(
        f"Duplicate check passed: "
        f"{len(seen_hashes)} unique images."
    )


# --------------------------------------------------
# SAVE LABELS
# --------------------------------------------------

def save_pothole_label(source, destination):

    lines = []

    for line in source.read_text().splitlines():

        if not line.strip():
            continue

        values = line.split()

        if len(values) < 7 or (len(values) - 1) % 2 != 0:
            raise ValueError(
                f"Invalid YOLO segmentation annotation: {source}"
            )

        try:
            coordinates = [float(v) for v in values[1:]]
        except ValueError:
            raise ValueError(
                f"Non-numeric coordinates in: {source}"
            )

        if not all(0.0 <= v <= 1.0 for v in coordinates):
            raise ValueError(
                f"Coordinates outside 0-1 range: {source}"
            )

        values[0] = "0"
        lines.append(" ".join(values))

    if not lines:
        raise ValueError(f"Empty pothole annotation: {source}")

    destination.write_text("\n".join(lines) + "\n")


def save_crack_label(image_path, mask_path, destination):

    image = cv2.imread(str(image_path))
    mask = cv2.imread(str(mask_path), cv2.IMREAD_GRAYSCALE)

    if image is None or mask is None:
        raise ValueError(
            f"Could not read image or mask: {image_path}"
        )

    if image.shape[:2] != mask.shape[:2]:
        raise ValueError(
            f"Image/mask dimensions do not match: {image_path}"
        )

    polygons = mask_to_yolo(mask_path)

    if not polygons:
        raise ValueError(
            f"No valid crack polygons found in {mask_path}"
        )

    with destination.open("w") as file:

        for polygon in polygons:

            values = ["1"] + [
                f"{coordinate:.6f}"
                for coordinate in polygon
            ]

            file.write(" ".join(values) + "\n")


# --------------------------------------------------
# CREATE UNIQUE OUTPUT FILENAMES
# --------------------------------------------------

def output_filename(record):

    image_path = record["image"]

    # Original folder is included to avoid collisions.
    return (
        f"{record['source']}_"
        f"{record['original_split']}_"
        f"{image_path.name}"
    )


# --------------------------------------------------
# PROCESS AND COPY DATA
# --------------------------------------------------

def process_records(split_records):

    for split, records in split_records.items():

        used_names = set()

        for record in tqdm(records, desc=f"Processing {split}"):

            filename = output_filename(record)

            if filename in used_names:
                raise ValueError(
                    f"Output filename collision: {filename}"
                )

            used_names.add(filename)

            image_destination = (
                OUTPUT_DIR / "images" / split / filename
            )

            label_destination = (
                OUTPUT_DIR / "labels" / split /
                (Path(filename).stem + ".txt")
            )

            if image_destination.exists() or label_destination.exists():
                raise FileExistsError(
                    f"Output file already exists: {filename}"
                )

            shutil.copy2(
                record["image"],
                image_destination
            )

            if record["source"] == "pothole":

                save_pothole_label(
                    record["label"],
                    label_destination
                )

            else:

                save_crack_label(
                    record["image"],
                    record["label"],
                    label_destination
                )


# --------------------------------------------------
# CREATE YOLO DATA YAML
# --------------------------------------------------

def create_yaml():

    config = {
        "path": str(OUTPUT_DIR.resolve()),
        "train": "images/train",
        "val": "images/val",
        "test": "images/test",
        "nc": 2,
        "names": {
            0: "pothole",
            1: "crack"
        }
    }

    yaml_path = ROOT / "training" / "data.yaml"

    with yaml_path.open("w") as file:
        yaml.safe_dump(config, file, sort_keys=False)

    print(f"\nCreated YAML: {yaml_path}")


# --------------------------------------------------
# FINAL DATASET REPORT
# --------------------------------------------------

def print_report(split_records):

    print("\n========== FINAL DATASET ==========")

    total = 0

    for split, records in split_records.items():

        potholes = sum(
            r["source"] == "pothole" for r in records
        )

        cracks = sum(
            r["source"] == "crack" for r in records
        )

        print(
            f"{split}: {len(records)} total | "
            f"{potholes} potholes | {cracks} cracks"
        )

        total += len(records)

    print(f"\nTotal images: {total}")


# --------------------------------------------------
# MAIN
# --------------------------------------------------

def main():

    if OUTPUT_DIR.exists() and any(OUTPUT_DIR.iterdir()):
        raise RuntimeError(
            f"Output folder already contains files: {OUTPUT_DIR}\n"
            "Back up or rename the old output folder first."
        )

    print("\nLoading pothole dataset...")

    pothole_development, pothole_test = load_potholes()

    print("Loading DeepCrack dataset...")

    crack_development, crack_test = load_cracks()

    print(f"Pothole development: {len(pothole_development)}")
    print(f"Pothole test: {len(pothole_test)}")
    print(f"Crack development: {len(crack_development)}")
    print(f"Crack test: {len(crack_test)}")

    all_records = (
        pothole_development
        + pothole_test
        + crack_development
        + crack_test
    )

    print("\nChecking images and duplicate content...")

    validate_and_check_duplicates(all_records)

    # Split only development data.
    print("\nSplitting development data into train and validation...")

    pothole_splits = split_development_records(
        pothole_development
    )

    crack_splits = split_development_records(
        crack_development
    )

    split_records = {
        "train": pothole_splits["train"] + crack_splits["train"],
        "val": pothole_splits["val"] + crack_splits["val"],
        "test": pothole_test + crack_test
    }

    for split in split_records:
        random.Random(SEED).shuffle(split_records[split])

    make_directories()

    print("\nConverting and copying dataset...")

    process_records(split_records)

    create_yaml()

    print_report(split_records)

    print("\nDataset preprocessing completed successfully!")


if __name__ == "__main__":
    main()
