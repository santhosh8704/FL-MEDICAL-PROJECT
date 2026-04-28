import torch
import torch.nn as nn
import torchvision.models as models
import torchvision.transforms as T
from PIL import Image

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# 🔥 load model
def load_model():
    model = models.densenet121(weights=None)
    model.classifier = nn.Linear(model.classifier.in_features, 2)

    model.load_state_dict(
        torch.load("./saved_models/pneumonia_model.pth", map_location=DEVICE)
    )

    model = model.to(DEVICE)
    model.eval()
    return model


# 🔥 image transform (same as training)
transform = T.Compose([
    T.Resize((224, 224)),
    T.ToTensor(),
    T.Normalize([0.485,0.456,0.406], [0.229,0.224,0.225])
])


# 🔥 prediction function
def predict_image(image_path):
    model = load_model()

    img = Image.open(image_path).convert("RGB")
    img = transform(img).unsqueeze(0).to(DEVICE)

    with torch.no_grad():
        output = model(img)
        probs = torch.softmax(output, dim=1)
        pred = torch.argmax(probs, dim=1).item()

    classes = ["NORMAL", "PNEUMONIA"]

    print("\n🔍 Prediction:", classes[pred])
    print("Confidence:", probs[0][pred].item())


# 🔥 test
if __name__ == "__main__":
    test_image = "./data/chest_xray_merged/PNEUMONIA/person1_bacteria_1.jpeg"
    predict_image(test_image)