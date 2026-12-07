const imageKitDish = /^https:\/\/ik\.imagekit\.io\/[\w-]+\/ordernflow-menu\/[\w-]+\/[\w-]+\/[\w-]+\.(?:webp|jpg)$/;

export function dishThumbnail(url: string, size: number) {
  if (!imageKitDish.test(url)) return { src: url };
  const thumbnail = (pixels: number) => `${url}?tr=w-${pixels},h-${pixels},c-maintain_ratio,q-75,f-auto`;
  return { src: thumbnail(size), srcSet: `${thumbnail(size)} 1x, ${thumbnail(size * 2)} 2x` };
}
