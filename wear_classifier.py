# infer/wear_classifier.py

import os
from typing import Tuple

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader
from torchvision import datasets, transforms, models
from sklearn.metrics import precision_recall_fscore_support

from .training_types import TrainMetrics, ProgressCallback


DEFAULT_DATA_DIR = os.path.join(
    os.path.dirname(os.path.dirname(__file__)),
    "datasets",
    "f1_wear_analysis",
)

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


# --------------------- Model ----------------------

def build_wear_model(num_classes: int) -> nn.Module:
    """
    ResNet backbone for wear analysis.
    """
    model = models.resnet34(weights=models.ResNet34_Weights.DEFAULT)
    in_features = model.fc.in_features
    model.fc = nn.Linear(in_features, num_classes)
    return model


# --------------------- Data -----------------------

def build_dataloaders(
    data_dir: str,
    batch_size: int = 32,
) -> Tuple[DataLoader, DataLoader, int]:
    train_dir = os.path.join(data_dir, "train")
    val_dir = os.path.join(data_dir, "val")

    transform_train = transforms.Compose(
        [
            transforms.Resize((224, 224)),
            transforms.RandomHorizontalFlip(),
            transforms.ColorJitter(brightness=0.1, contrast=0.1),
            transforms.ToTensor(),
        ]
    )

    transform_val = transforms.Compose(
        [
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
        ]
    )

    train_dataset = datasets.ImageFolder(train_dir, transform=transform_train)
    val_dataset = datasets.ImageFolder(val_dir, transform=transform_val)

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, num_workers=2)
    val_loader = DataLoader(val_dataset, batch_size=batch_size, shuffle=False, num_workers=2)

    num_classes = len(train_dataset.classes)
    return train_loader, val_loader, num_classes


# --------------------- Training -------------------

def _run_epoch(
    model: nn.Module,
    loader: DataLoader,
    criterion: nn.Module,
    optimizer: optim.Optimizer,
    train: bool = True,
) -> Tuple[float, float, float, float]:
    if train:
        model.train()
    else:
        model.eval()

    running_loss = 0.0
    all_preds = []
    all_targets = []

    for images, labels in loader:
        images = images.to(DEVICE)
        labels = labels.to(DEVICE)

        if train:
            optimizer.zero_grad()

        with torch.set_grad_enabled(train):
            outputs = model(images)
            loss = criterion(outputs, labels)

            if train:
                loss.backward()
                optimizer.step()

        running_loss += loss.item() * images.size(0)
        preds = outputs.argmax(dim=1)

        all_preds.extend(preds.detach().cpu().tolist())
        all_targets.extend(labels.detach().cpu().tolist())

    epoch_loss = running_loss / len(loader.dataset)
    correct = sum(int(p == t) for p, t in zip(all_preds, all_targets))
    accuracy = correct / len(all_targets)

    precision, recall, f1, _ = precision_recall_fscore_support(
        all_targets, all_preds, average="macro", zero_division=0
    )

    return epoch_loss, accuracy, precision, recall, f1


def train_wear_model(
    data_dir: str = DEFAULT_DATA_DIR,
    num_epochs: int = 5,
    batch_size: int = 32,
    lr: float = 1e-4,
    callback: ProgressCallback = None,
    save_path: str | None = None,
) -> TrainMetrics:
    """
    Training wrapper for wear analysis model.
    """

    print(f"[Wear] Using dataset at: {data_dir}")

    train_loader, val_loader, num_classes = build_dataloaders(data_dir, batch_size)

    model = build_wear_model(num_classes).to(DEVICE)

    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=lr)

    best_acc = 0.0
    best_metrics = None

    for epoch in range(1, num_epochs + 1):
        train_loss, train_acc, train_prec, train_rec, train_f1 = _run_epoch(
            model, train_loader, criterion, optimizer, train=True
        )
        val_loss, val_acc, val_prec, val_rec, val_f1 = _run_epoch(
            model, val_loader, criterion, optimizer, train=False
        )

        metrics = TrainMetrics(
            epoch=epoch,
            total_epochs=num_epochs,
            train_loss=train_loss,
            val_loss=val_loss,
            accuracy=val_acc,
            precision=val_prec,
            recall=val_rec,
            f1=val_f1,
        )

        print(
            f"[Wear] Epoch {epoch}/{num_epochs} "
            f"TrainLoss={train_loss:.4f} Acc={train_acc*100:.2f}% | "
            f"ValLoss={val_loss:.4f} Acc={val_acc*100:.2f}%"
        )

        if val_acc > best_acc:
            best_acc = val_acc
            best_metrics = metrics
            if save_path:
                os.makedirs(os.path.dirname(save_path), exist_ok=True)
                torch.save(model.state_dict(), save_path)
                print(
                    f" ↳ Saved best wear model to {save_path} "
                    f"({best_acc*100:.2f}%)"
                )

        if callback:
            callback(metrics)

    return best_metrics or metrics


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--data", type=str, default=DEFAULT_DATA_DIR)
    parser.add_argument("--epochs", type=int, default=5)
    parser.add_argument("--batch", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument(
        "--save",
        type=str,
        default=os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            "models",
            "wear_analysis",
            "wear_resnet.pt",
        ),
    )

    args = parser.parse_args()

    train_wear_model(
        data_dir=args.data,
        num_epochs=args.epochs,
        batch_size=args.batch,
        lr=args.lr,
        callback=None,
        save_path=args.save,
    )
