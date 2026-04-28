from services.image_service import get_train_val_split

train_df, val_df = get_train_val_split()

print(train_df.iloc[0]["labels_vec"])
print("Length:", len(train_df.iloc[0]["labels_vec"]))