// Názvy, pod kterými data zná kód stránky → soubory v data/.
export const MESHES = {
  koral: 'coral',
  mriz: 'distance-grid',
  stena: 'wall',
  dalka: 'far-wall',
  trsy: 'algae',
  zelva: 'turtle',
  utes0: 'reef0',
  utes1: 'reef1',
  utes2: 'reef2',
  utes3: 'reef3',
  utes4: 'reef4',
  utes5: 'reef5',
  vetev: 'branch',
  mozek: 'brain',
  talir: 'plate',
  houba: 'sponge',
  klobouk: 'mushroom',
  vejir: 'fan',
  sasanka: 'anemone',
};

// id prvku <img> ve stránce → soubor v data/
export const IMAGES = {
  kb: 'coral-color.jpg',
  kn: 'coral-normals.jpg',
  z0: 'turtle-body-color.jpg',
  z1: 'turtle-body-normals.jpg',
  z2: 'turtle-head-color.jpg',
  z3: 'turtle-head-normals.jpg',
  z4: 'turtle-eye-color.jpg',
};

export const SITES_FILE = 'coral-sites.json';

export const meshPath = (name) => `data/${MESHES[name]}.bin`;
