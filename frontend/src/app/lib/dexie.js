import Dexie from "dexie";

export const db = new Dexie("PixoshotDB");

db.version(1).stores({
  images: "id, createdAt",
});

const MAX_IMAGES = 50;

// const base64ToBlob = (base64) => {
//   try {
//     const parts = base64.split(",");
//     const mime = parts[0].match(/:(.*?);/)[1];
//     const byteString = atob(parts[1]);

//     const buffer = new ArrayBuffer(byteString.length);
//     const view = new Uint8Array(buffer);

//     for (let i = 0; i < byteString.length; i++) {
//       view[i] = byteString.charCodeAt(i);
//     }

//     return new Blob([buffer], { type: mime });
//   } catch (error) {
//     console.error("Base64 → Blob failed:", error);
//     return null;
//   }
// };

const enforceLimit = async () => {
  const all = await db.images.orderBy("createdAt").reverse().toArray();

  if (all.length > MAX_IMAGES) {
    const toDelete = all.slice(MAX_IMAGES);
    await db.images.bulkDelete(toDelete.map((i) => i.id));
    return toDelete.length;
  }
  return 0;
};

export const addImages = async (images) => {
  try {
    const processed = images.map((img, index) => {
      const createdAt = img.createdAt || Date.now() + index;
      return {
        ...img,
        id: img.id || `img_${Date.now()}_${Math.random()}`,
        createdAt,
        timestamp: img.timestamp || new Date(createdAt).toISOString(),
      };
    });

    await db.images.bulkPut(processed);

    const trimmedCount = await enforceLimit();
    return { insertedCount: processed.length, trimmedCount };
  } catch (error) {
    console.error("Error adding images:", error);
    return { insertedCount: 0, trimmedCount: 0 };
  }
};

export const deleteImage = async (id) => {
  try {
    await db.images.delete(id);
  } catch (error) {
    console.error("Error deleting image:", error);
  }
};

export const updateImage = async (id, updates) => {
  try {
    const existing = await db.images.get(id);
    if (!existing) return false;
    await db.images.put({
      ...existing,
      ...updates,
    });
    return true;
  } catch (error) {
    console.error("Error updating image:", error);
    return false;
  }
};

export const clearAllImages = async () => {
  try {
    await db.images.clear();
  } catch (error) {
    console.error("Error clearing images:", error);
  }
};
