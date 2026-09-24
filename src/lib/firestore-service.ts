import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "./firebase";
import { CollectionName } from "@/types";

export async function getCollectionItems<T>(collectionName: string): Promise<T[]> {
  try {
    const colRef = collection(db, collectionName);
    // Try ordering by 'order' or 'updatedAt' if available, otherwise default
    let snapshot;
    try {
      const q = query(colRef, orderBy("order", "asc"));
      snapshot = await getDocs(q);
    } catch {
      snapshot = await getDocs(colRef);
    }

    const items: T[] = [];
    snapshot.forEach((d) => {
      items.push({ id: d.id, ...d.data() } as T);
    });
    return items;
  } catch (err: unknown) {
    console.error(`Error fetching collection ${collectionName}:`, err);
    throw err;
  }
}

export async function getItemById<T>(collectionName: string, id: string): Promise<T | null> {
  const docRef = doc(db, collectionName, id);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() } as T;
}

export async function upsertItem<T extends { id: string }>(
  collectionName: string,
  data: T
): Promise<void> {
  const docRef = doc(db, collectionName, data.id);
  const payload = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await setDoc(docRef, payload, { merge: true });
}

export async function removeItem(collectionName: string, id: string): Promise<void> {
  const docRef = doc(db, collectionName, id);
  await deleteDoc(docRef);
}

export async function getCollectionCounts(): Promise<Record<CollectionName, number>> {
  const collections: CollectionName[] = [
    "research",
    "publications",
    "facilities",
    "news",
    "team",
  ];
  const counts: Record<string, number> = {};

  await Promise.all(
    collections.map(async (name) => {
      try {
        const snap = await getDocs(collection(db, name));
        counts[name] = snap.size;
      } catch {
        counts[name] = 0;
      }
    })
  );

  return counts as Record<CollectionName, number>;
}
