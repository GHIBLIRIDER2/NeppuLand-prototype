// Change these filenames after copying your own self-contained models into assets/.
window.ARPhotoModel = {
  standee: 'assets/robot-poster.png', // Image, GIF or supported video URL
  standeeUsdz: 'assets/standee-demo.usdz', // iPhone static demo only; rebuild for another image
  glb: 'assets/Gminus1.glb',       // Android / WebXR: .glb with embedded textures // robot-dance.glb
  usdz: 'assets/Gminus1.usdz',     // iPhone: matching .usdz  // robot-dance.usdz
  animation: 'Idle',                // Animation clip name; '' uses the first clip  // Dance
  heightCm: 55, minCm: 20, maxCm: 150,
  glbBytes: 70207336                 // New model: set null if its byte size is unknown   //383600
};
