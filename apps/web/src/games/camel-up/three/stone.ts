import * as THREE from "three";
/** Small original grain/strata texture, generated locally without downloads. */
export function sandstone(color: THREE.ColorRepresentation, roughness = .94) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const grain = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    const noise = grain - Math.floor(grain);
    const strata = Math.sin(y * .38 + Math.sin(x * .065) * 2);
    const value = Math.round(207 + noise * 34 + strata * 9);
    const index = (y * size + x) * 4;
    pixels[index] = value; pixels[index + 1] = value; pixels[index + 2] = value; pixels[index + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true; texture.repeat.set(2, 2); texture.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ color, map: texture, bumpMap: texture, bumpScale: .045, roughness, metalness: 0 });
}
