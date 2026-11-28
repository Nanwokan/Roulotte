import multer from "multer";
import type { RequestHandler } from "express";
import { AuthHttpError } from "../fourni/auth/errors.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
});

export const uploadDishImage: RequestHandler = (req, res, next) => {
  upload.single("image")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        return next(new AuthHttpError(413, "PAYLOAD_TOO_LARGE", "Image supérieure à 2 Mo"));
      }
      return next(new AuthHttpError(400, "INVALID_FILE", "Fichier image invalide"));
    }
    if (error) return next(error);
    next();
  });
};
