// The pictures of the models: finds them, and makes them smaller before the graphics card gets them: half as wide and high is a quarter of the memory.
const SMALL = 256; // pixels: what is no larger stays as it is

const shrunk = new WeakMap(); // source: promise. Several textures can share one picture, and it is made smaller once

export function picturesOf(model) {
  const pictures = new Set();
  model.traverse(({ material }) => { for (const value of Object.values(material ?? {})) if (value?.isTexture && !value.isRenderTargetTexture) pictures.add(value); });
  return [...pictures];
}

/** share: of its width and height. A promise that the texture has its smaller picture. */
export async function shrink({ source, flipY }, share) {
  if (flipY) return; // a drawing of our own, and small: as a bitmap it would stand on its head
  if (!shrunk.has(source)) shrunk.set(source, replace(source, share));
  return shrunk.get(source);
}

async function replace(source, share) {
  const whole = source.data;
  if (Math.max(whole.width, whole.height) <= SMALL) return;
  source.data = await createImageBitmap(whole, {
    resizeWidth: Math.round(whole.width * share), resizeHeight: Math.round(whole.height * share), resizeQuality: 'high',
    premultiplyAlpha: 'none', colorSpaceConversion: 'none', // bumps and see-through edges stay as they were drawn
  });
  whole.close?.();
}
