
from pathlib import Path
import zipfile

PROJECT_DIR = Path(__file__).resolve().parent.parent
SOURCE_DIR = PROJECT_DIR / "data" / "processed" / "yolo_seg"
ZIP_PATH = PROJECT_DIR / "pothole_crack_dataset.zip"

if not SOURCE_DIR.exists():
    raise FileNotFoundError(f"Dataset folder not found: {SOURCE_DIR}")

with zipfile.ZipFile(
    ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED
) as zip_file:

    for file_path in SOURCE_DIR.rglob("*"):
        if file_path.is_file():
            # Convert Windows paths into Linux-compatible ZIP paths
            archive_name = (
                Path("yolo_seg") /
                file_path.relative_to(SOURCE_DIR)
            ).as_posix()

            zip_file.write(file_path, archive_name)

print("ZIP created successfully:", ZIP_PATH)
print("ZIP size:", round(ZIP_PATH.stat().st_size / (1024 * 1024), 2), "MB")

with zipfile.ZipFile(ZIP_PATH, "r") as zip_file:
    names = zip_file.namelist()

    print("\nSample ZIP paths:")
    for name in names[:10]:
        print(name)

    assert any(name.startswith("yolo_seg/images/train/") for name in names)
    assert any(name.startswith("yolo_seg/labels/train/") for name in names)

    print("\nZIP folder structure verified!")
