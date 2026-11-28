import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { AuthHttpError } from "../fourni/auth/errors.js";

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

type DetectedImage = { extension: "png" | "jpg" | "webp"; mimeType: string };

function detectImage(buffer: Buffer): DetectedImage | null {
  // PNG signature
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return { extension: "png", mimeType: "image/png" };

  // JPEG signature
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  ) return { extension: "jpg", mimeType: "image/jpeg" };

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) return { extension: "webp", mimeType: "image/webp" };

  return null;
}

export async function updateDishImage(id: number, buffer: Buffer) {
  if (!buffer || buffer.length === 0) {
    throw new AuthHttpError(400, "VALIDATION_ERROR", "Aucun fichier fourni");
  }
  if (buffer.length > MAX_IMAGE_SIZE) {
    throw new AuthHttpError(413, "PAYLOAD_TOO_LARGE", "Image supérieure à 2 Mo");
  }

  const detected = detectImage(buffer);
  if (!detected) {
    throw new AuthHttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Format d'image non pris en charge");
  }

  const dish = await prisma.dish.findUnique({
    where: { id },
    select: { id: true, imageUrl: true },
  });
  if (!dish) {
    throw new AuthHttpError(404, "NOT_FOUND", "Plat inconnu");
  }

  const uploadDirectory = path.resolve(process.cwd(), "uploads", "dishes");
  await mkdir(uploadDirectory, { recursive: true });

  const filename = `dish-${id}-${randomUUID()}.${detected.extension}`;
  const absolutePath = path.join(uploadDirectory, filename);
  const imageUrl = `/uploads/dishes/${filename}`;

  // Écrire la nouvelle image avant de modifier la référence en base.
  await writeFile(absolutePath, buffer);

  try {
    const updated = await prisma.dish.update({
      where: { id },
      data: { imageUrl },
      select: { id: true, imageUrl: true },
    });

    // Supprimer l'ancien fichier uniquement après la mise à jour réussie.
    if (dish.imageUrl?.startsWith("/uploads/dishes/")) {
      const oldFilename = path.basename(dish.imageUrl);
      if (oldFilename === dish.imageUrl.slice("/uploads/dishes/".length)) {
        await unlink(path.join(uploadDirectory, oldFilename)).catch(() => undefined);
      }
    }

    return updated;
  } catch (error) {
    await unlink(absolutePath).catch(() => undefined);
    throw error;
  }
}
