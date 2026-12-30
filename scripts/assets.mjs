// Names under which the page code knows the data → files in data/.
export const MESHES = {
  coral: 'coral',
  grid: 'distance-grid',
  wall: 'wall',
  farWall: 'far-wall',
  tufts: 'algae',
  turtle: 'turtle',
  reef0: 'reef0',
  reef1: 'reef1',
  reef2: 'reef2',
  reef3: 'reef3',
  reef4: 'reef4',
  reef5: 'reef5',
  branch: 'branch',
  brain: 'brain',
  plate: 'plate',
  sponge: 'sponge',
  mushroom: 'mushroom',
  fan: 'fan',
  anemone: 'anemone',
};

// id of the <img> element in the page → file in data/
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
