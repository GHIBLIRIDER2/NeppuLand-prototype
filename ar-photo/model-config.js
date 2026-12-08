// Change these filenames after copying your own self-contained models into assets/.
window.ARPhotoModel = {
  glb: 'assets/robot-dance.glb',       // Android / WebXR: .glb with embedded textures
  usdz: 'assets/robot-dance.usdz',     // iPhone: matching .usdz
  animation: 'Dance',                // Animation clip name; '' uses the first clip
  heightCm: 55, minCm: 20, maxCm: 150,
  glbBytes: 383600                   // New model: set null if its byte size is unknown
};
