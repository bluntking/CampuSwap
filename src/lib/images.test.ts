import { afterEach, describe, expect, it, vi } from "vitest";

const storageMocks = vi.hoisted(() => ({
  upload: vi.fn(),
  remove: vi.fn(),
  createSignedUrls: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    storage: {
      from: () => storageMocks,
    },
  },
}));

import { compressImage, removeListingPhotos, uploadListingPhoto } from "./images";

describe("images", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("rejects non-image files without calling createImageBitmap", async () => {
    const file = new File(["hello"], "doc.txt", { type: "text/plain" });
    await expect(compressImage(file)).rejects.toThrow("Please choose an image file");
  });

  it("throws when createImageBitmap fails instead of returning raw File", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new Error("decode error")));
    const file = new File(["bad"], "photo.heic", { type: "image/heic" });
    await expect(compressImage(file)).rejects.toThrow("Could not read this image");
  });

  it("closes ImageBitmap in finally even if encoding fails", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 2000, height: 1000, close }),
    );
    const drawImage = vi.fn();
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage }),
      toBlob: (cb: (b: Blob | null) => void) => cb(null),
    } as unknown as HTMLCanvasElement;
    vi.spyOn(document, "createElement").mockReturnValue(fakeCanvas);

    const file = new File(["img"], "photo.png", { type: "image/png" });
    await expect(compressImage(file)).rejects.toThrow("Could not encode image as JPEG");
    expect(close).toHaveBeenCalledTimes(1);
    expect(fakeCanvas.width).toBe(1280);
    expect(fakeCanvas.height).toBe(640);
  });

  it("uploads compressed JPEG and surfaces storage upload errors", async () => {
    const close = vi.fn();
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn().mockResolvedValue({ width: 800, height: 600, close }),
    );
    const fakeBlob = new Blob(["jpeg-bytes"], { type: "image/jpeg" });
    const fakeCanvas = {
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (cb: (b: Blob | null) => void) => cb(fakeBlob),
    } as unknown as HTMLCanvasElement;
    vi.spyOn(document, "createElement").mockReturnValue(fakeCanvas);

    storageMocks.upload.mockResolvedValueOnce({ error: { message: "bucket full" } });
    const file = new File(["img"], "photo.jpg", { type: "image/jpeg" });
    await expect(uploadListingPhoto("uid-1", file)).rejects.toThrow("bucket full");
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("throws when removeListingPhotos returns a storage error and skips empty input", async () => {
    await removeListingPhotos([]);
    expect(storageMocks.remove).not.toHaveBeenCalled();

    storageMocks.remove.mockResolvedValueOnce({ error: { message: "permission denied" } });
    await expect(removeListingPhotos(["uid-1/a.jpg"])).rejects.toThrow("permission denied");
  });
});
