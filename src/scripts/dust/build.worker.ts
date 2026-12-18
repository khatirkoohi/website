// Builds dust objects off the main thread. Picture objects fetch and decode their picture here, once.
// Each reply transfers the object's arrays back to the page.
import { analysePicture, buildObject, PICTURE_SIZE, PICTURES, type ObjName, type Picture } from "./core";

type Job = { id: number; name: ObjName; w: number; h: number; N: number };

const pictures = new Map<string, Promise<Picture | null>>();
function loadPicture(name: keyof typeof PICTURES): Promise<Picture | null> {
  let p = pictures.get(name);
  if (!p) {
    p = (async () => {
      try {
        const res = await fetch(PICTURES[name]);
        if (!res.ok) return null;
        const bmp = await createImageBitmap(await res.blob());
        const c = new OffscreenCanvas(PICTURE_SIZE, PICTURE_SIZE);
        const x = c.getContext("2d", { willReadFrequently: true });
        if (!x) return null;
        x.drawImage(bmp, 0, 0, PICTURE_SIZE, PICTURE_SIZE);
        return analysePicture(x.getImageData(0, 0, PICTURE_SIZE, PICTURE_SIZE).data);
      } catch {
        return null;
      }
    })();
    pictures.set(name, p);
  }
  return p;
}

self.onmessage = async (e: MessageEvent<Job>) => {
  const { id, name, w, h, N } = e.data;
  const pic = name in PICTURES ? await loadPicture(name as keyof typeof PICTURES) : null;
  const o = buildObject(name, w, h, N, pic);
  (self as unknown as Worker).postMessage({ id, P: o.P, Nm: o.Nm, M: o.M, spin: o.spin }, [o.P.buffer, o.Nm.buffer, o.M.buffer]);
};
