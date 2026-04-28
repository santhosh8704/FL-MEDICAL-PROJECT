import torch
import torch.nn as nn
import torchvision.models as tv_models
from torch.utils.data import DataLoader, random_split
import time
import os

from services.image_service import (
    ChestXrayDataset,
    TRAIN_TRANSFORM
)

# ── CONFIG ─────────────────────────────────────────
DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

DATA_DIR = "./data/chest_xray_merged"

BATCH_SIZE = 32
EPOCHS = 20
LR = 1e-4

PATIENCE = 4          # early stopping patience
MIN_DELTA = 0.3      # minimum improvement %

SAVE_PATH = "./saved_models/pneumonia_model.pth"

# ── MAIN ───────────────────────────────────────────
def main():
    print("Device:", DEVICE)

    # 🔥 Load dataset
    full_dataset = ChestXrayDataset(DATA_DIR, TRAIN_TRANSFORM)

    total_size = len(full_dataset)

    # 🔥 70 / 15 / 15 split
    train_size = int(0.7 * total_size)
    val_size   = int(0.15 * total_size)
    test_size  = total_size - train_size - val_size

    train_dataset, val_dataset, test_dataset = random_split(
        full_dataset,
        [train_size, val_size, test_size]
    )

    print(f"Train: {len(train_dataset)} | Val: {len(val_dataset)} | Test: {len(test_dataset)}")

    train_loader = DataLoader(train_dataset, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
    val_loader   = DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)
    test_loader  = DataLoader(test_dataset, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

    # 🔥 Model
    model = tv_models.densenet121(weights="IMAGENET1K_V1")

    # Freeze backbone (faster training)
    for param in model.features.parameters():
        param.requires_grad = False

    model.classifier = nn.Linear(model.classifier.in_features, 2)
    model = model.to(DEVICE)

    # 🔥 Loss + optimizer
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=LR)

    # 🔥 Early stopping variables
    best_val = 0
    patience_counter = 0

    print("🚀 Training started...")

    # ───────── TRAIN LOOP ─────────
    for epoch in range(EPOCHS):
        model.train()
        correct, total, loss_sum = 0, 0, 0
        t0 = time.time()

        for imgs, labels in train_loader:
            imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)

            optimizer.zero_grad()
            outputs = model(imgs)
            loss = criterion(outputs, labels)

            loss.backward()
            optimizer.step()

            loss_sum += loss.item()
            correct += (outputs.argmax(1) == labels).sum().item()
            total += labels.size(0)

        train_acc = correct / total * 100

        # ───────── VALIDATION ─────────
        model.eval()
        val_correct, val_total = 0, 0

        with torch.no_grad():
            for imgs, labels in val_loader:
                imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)
                preds = model(imgs).argmax(1)

                val_correct += (preds == labels).sum().item()
                val_total += labels.size(0)

        val_acc = val_correct / val_total * 100

        print(f"Epoch {epoch+1}/{EPOCHS} | Loss: {loss_sum/len(train_loader):.4f} | "
              f"Train: {train_acc:.1f}% | Val: {val_acc:.1f}% | {time.time()-t0:.0f}s")

        # ───────── EARLY STOPPING LOGIC ─────────
        if val_acc > best_val + MIN_DELTA:
            best_val = val_acc
            patience_counter = 0

            os.makedirs("saved_models", exist_ok=True)
            torch.save(model.state_dict(), SAVE_PATH)
            print(f"✅ Saved best model ({best_val:.2f}%)")

        else:
            patience_counter += 1
            print(f"⏳ No improvement ({patience_counter}/{PATIENCE})")

        if patience_counter >= PATIENCE:
            print("\n⛔ Early stopping triggered")
            break

    # ───────── TEST EVALUATION ─────────
    print("\n🧪 Evaluating on TEST set...")

    model.eval()
    test_correct, test_total = 0, 0

    with torch.no_grad():
        for imgs, labels in test_loader:
            imgs, labels = imgs.to(DEVICE), labels.to(DEVICE)
            preds = model(imgs).argmax(1)

            test_correct += (preds == labels).sum().item()
            test_total += labels.size(0)

    test_acc = test_correct / test_total * 100

    print(f"\n🏁 Best Validation Accuracy: {best_val:.2f}%")
    print(f"🧪 Test Accuracy: {test_acc:.2f}%")
    print(f"💾 Model saved at: {SAVE_PATH}")


if __name__ == "__main__":
    main()