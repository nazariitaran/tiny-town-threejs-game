import * as THREE from 'three';

/**
 * Images of one size as the layers of an array texture. They go to the GPU straight from the image:
 * reading pixels back through a canvas would lose the colour of transparent texels, and some browsers
 * scramble what is read.
 */
export class TextureLayers {
  readonly texture: THREE.DataArrayTexture;

  constructor(
    name: string,
    private readonly images: readonly HTMLImageElement[],
    colour: boolean,
    anisotropy: number,
  ) {
    const { width, height } = images[0];
    const odd = images.find((image) => image.width !== width || image.height !== height);
    if (odd) throw new Error(`${name}: ${odd.src} is ${odd.width} × ${odd.height}, not ${width} × ${height}`);
    const texture = new THREE.DataArrayTexture(null, width, height, images.length);
    texture.name = name;
    texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = anisotropy;
    // three only allocates it; `upload` fills it.
    texture.source.dataReady = false;
    texture.needsUpdate = true;
    this.texture = texture;
  }

  /** Once per renderer, and again after its context is restored. */
  upload(renderer: THREE.WebGLRenderer): void {
    const { texture, images } = this;
    renderer.initTexture(texture);
    const at = new THREE.Vector3();
    images.forEach((image, layer) => {
      // Mipmaps are made for the whole array, so only after the last layer.
      texture.generateMipmaps = layer === images.length - 1;
      renderer.copyTextureToTexture(new THREE.Texture(image), texture, null, at.setZ(layer));
    });
  }

  dispose(): void {
    this.texture.dispose();
  }
}
