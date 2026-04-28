import os
from PIL import Image
from torch.utils.data import Dataset
import torchvision.transforms as T

CLASS_MAP = {
    "NORMAL": 0,
    "PNEUMONIA": 1
}

class ChestXrayDataset(Dataset):
    def __init__(self, root_dir, transform=None):
        self.samples = []
        self.transform = transform

        for label_name in ["NORMAL", "PNEUMONIA"]:
            folder = os.path.join(root_dir, label_name)

            if not os.path.exists(folder):
                continue

            for img in os.listdir(folder):
                img_path = os.path.join(folder, img)

                if img.lower().endswith((".png", ".jpg", ".jpeg")):
                    self.samples.append((img_path, CLASS_MAP[label_name]))

        print(f"Loaded {len(self.samples)} images from {root_dir}")

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        img_path, label = self.samples[idx]

        img = Image.open(img_path).convert("RGB")

        if self.transform:
            img = self.transform(img)

        return img, label


TRAIN_TRANSFORM = T.Compose([
    T.Resize((256,256)),
    T.RandomCrop(224),
    T.RandomHorizontalFlip(),
    T.RandomRotation(15),
    T.ToTensor(),
    T.Normalize([0.485,0.456,0.406], [0.229,0.224,0.225])
])

VAL_TRANSFORM = T.Compose([
    T.Resize((224,224)),
    T.ToTensor(),
    T.Normalize([0.485,0.456,0.406], [0.229,0.224,0.225])
])