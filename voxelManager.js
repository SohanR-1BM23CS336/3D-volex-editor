const undoStack = [];
const redoStack = [];
const highlightMaterial = new THREE.MeshStandardMaterial({
  color: 0xff4444,
  emissive: 0xff0000,
  emissiveIntensity: 0.6,
  transparent: true,
  opacity: 0.85
});
let highlighted = new Set();
const voxelSize = 0.5;
const voxels = new Map();

const DELETE_RADIUS = voxelSize * 1.2; // 👈 makes deletion easy

function snap(v) {
  return Math.round(v / voxelSize) * voxelSize;
}

function key(x, y, z) {
  return `${x},${y},${z}`;
}

function addVoxel(position, record = true) {
  const x = snap(position.x);
  const y = snap(position.y);
  const z = snap(position.z);

  const k = key(x, y, z);
  if (voxels.has(k)) return;

  const geometry = new THREE.BoxGeometry(voxelSize, voxelSize, voxelSize);

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transmission: 0.85,
    opacity: 1,
    roughness: 0.05,
    metalness: 0,
    ior: 1.45,
    thickness: 0.2,
    transparent: true,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });

  const voxel = new THREE.Mesh(geometry, material);
  voxel.position.set(x, y, z);
  voxel.castShadow = true;
  voxel.receiveShadow = true;

  scene.add(voxel);
  voxels.set(k, voxel);

  if (record) {
    undoStack.push({
      type: "add",
      voxels: [{ x, y, z }]
    });
    redoStack.length = 0; // clear redo
  }
}

function removeVoxel(position, record = true) {
  const center = new THREE.Vector3(
    snap(position.x),
    snap(position.y),
    snap(position.z)
  );

  const removed = [];

  for (const [k, voxel] of voxels.entries()) {
    if (voxel.position.distanceTo(center) <= DELETE_RADIUS) {
      removed.push({
        x: voxel.position.x,
        y: voxel.position.y,
        z: voxel.position.z
      });

      scene.remove(voxel);
      voxels.delete(k);
    }
  }

  if (record && removed.length > 0) {
    undoStack.push({
      type: "remove",
      voxels: removed
    });
    redoStack.length = 0;
  }
}

function previewDelete(position) {
  const center = new THREE.Vector3(
    snap(position.x),
    snap(position.y),
    snap(position.z)
  );

  const newlyHighlighted = new Set();

  for (const [k, voxel] of voxels.entries()) {
    if (voxel.position.distanceTo(center) <= DELETE_RADIUS) {
      newlyHighlighted.add(k);

      if (!highlighted.has(k)) {
        voxel.userData.originalMaterial = voxel.material;
        voxel.material = highlightMaterial;
      }
    }
  }

  // Restore voxels no longer in range
  for (const k of highlighted) {
    if (!newlyHighlighted.has(k)) {
      const voxel = voxels.get(k);
      if (voxel?.userData.originalMaterial) {
        voxel.material = voxel.userData.originalMaterial;
        delete voxel.userData.originalMaterial;
      }
    }
  }

  highlighted = newlyHighlighted;
}
function clearPreview() {
  for (const k of highlighted) {
    const voxel = voxels.get(k);
    if (voxel?.userData.originalMaterial) {
      voxel.material = voxel.userData.originalMaterial;
      delete voxel.userData.originalMaterial;
    }
  }
  highlighted.clear();
}
function undo() {
  if (undoStack.length === 0) return;

  const action = undoStack.pop();

  if (action.type === "add") {
    action.voxels.forEach(v =>
      removeVoxel(v, false)
    );
  }

  if (action.type === "remove") {
    action.voxels.forEach(v =>
      addVoxel(v, false)
    );
  }

  redoStack.push(action);
}

function redo() {
  if (redoStack.length === 0) return;

  const action = redoStack.pop();

  if (action.type === "add") {
    action.voxels.forEach(v =>
      addVoxel(v, false)
    );
  }

  if (action.type === "remove") {
    action.voxels.forEach(v =>
      removeVoxel(v, false)
    );
  }

  undoStack.push(action);
}

// Gesture hooks
window.onPinch = addVoxel;
window.onFist = removeVoxel;
window.onFistPreview = previewDelete;
window.clearDeletePreview = clearPreview;
window.undo = undo;
window.redo = redo;
