# Pothole and Crack Detection – Training Report

## 1. Project Overview

This project uses YOLOv8s-seg for instance segmentation of road damage.

The model identifies two classes:
- Pothole
- Crack

The objective is to detect road damage and generate segmentation masks for the real-time road monitoring application.

## 2. Dataset Details

The combined dataset contains 1,317 images from two sources.

| Dataset | Source | Images | Licence / Usage |
|---|---|---:|---|
| Potholes Detection Segmentation | Roboflow | 780 | CC BY 4.0 (as stated in the assignment) |
| DeepCrack | DeepCrack dataset repository | 537 | Non-commercial research and educational use |
| Total | | 1,317 | |

### Dataset Split

| Split | Total Images | Pothole Images | Crack Images |
|---|---:|---:|---:|
| Train | 800 | 560 | 240 |
| Validation | 200 | 140 | 60 |
| Test | 317 | 80 | 237 |
| Total | 1,317 | 780 | 537 |

The original source test sets were preserved and excluded from training and validation. Therefore, the final split differs from the suggested 70:20:10 ratio. This was done to keep the original test images unseen during training.

## 3. Model and Training Configuration

- Model: YOLOv8s-seg
- Task: Instance segmentation
- Pretrained weights: yolov8s-seg.pt
- Number of classes: 2
- Image size: 640 x 640
- Epochs: 50
- Batch size: 8
- Optimizer: AdamW (learning rate: 0.001667, momentum: 0.9; automatically selected by Ultralytics)
- Hardware: NVIDIA Tesla T4 GPU
- Training framework: Ultralytics YOLO
- Training platform: Google Colab

## 4. Data Augmentation

The training configuration used the following augmentation settings:

- Horizontal flip: 50%
- Mosaic augmentation: enabled; closed for the final 10 epochs
- Scaling: 0.5
- Translation: 0.1
- HSV adjustments: hue 0.015, saturation 0.7, value 0.4
- RandAugment: enabled
- Additional Albumentations transforms: Blur, MedianBlur, ToGray and CLAHE (each configured with probability 0.01)
## 5. Validation Results

| Class | Mask mAP@50 | Mask mAP@50-95 |
|---|---:|---:|
| Pothole | 90.30% | 58.00% |
| Crack | 48.10% | 17.40% |
| Overall | 69.20% | 37.70% |

## 6. Final Test Results

The final model was evaluated on the separate test split containing 317 images.

| Class | Mask mAP@50 | Mask mAP@50-95 |
|---|---:|---:|
| Pothole | 89.63% | 63.01% |
| Crack | 28.00% | 9.26% |
| Overall | 58.81% | 36.14% |

## 7. Result Analysis

The model performs considerably better on pothole segmentation than on crack segmentation.

Pothole segmentation achieved a test Mask mAP@50 of 89.63%. Crack segmentation achieved a test Mask mAP@50 of 28.00%.

The lower crack performance may be related to the visual complexity of cracks, their thin and irregular shapes, differences in image characteristics, and the limited representation of crack patterns in the training data.

Further improvements could include additional diverse crack images, improved annotation quality, targeted augmentation, and hyperparameter tuning.

## 8. Training Evidence

Training outputs and evaluation plots are stored in:

`training/evidence/`

The folder includes:
- results.png – training and validation graphs
- results.csv – epoch-wise training metrics
- confusion_matrix.png – confusion matrix
- confusion_matrix_normalized.png – normalized confusion matrix
- MaskPR_curve.png – segmentation precision-recall curve
- MaskF1_curve.png – segmentation F1 curve
- MaskP_curve.png – segmentation precision curve
- MaskR_curve.png – segmentation recall curve
- val_batch0_pred.jpg, val_batch1_pred.jpg, val_batch2_pred.jpg – validation prediction samples
- args.yaml – training configuration

The trained model weights are stored at:

`model/best.pt`

## 9. Conclusion

The YOLOv8s-seg model was successfully trained for 50 epochs to identify potholes and cracks using segmentation masks.

The test results demonstrate strong pothole segmentation performance, while crack segmentation requires further improvement.

The trained model is integrated into the FastAPI backend for the real-time road damage detection application.

