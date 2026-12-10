// Change these filenames after copying your own self-contained models into assets/.
window.ARPhotoModel = {
  standee: 'assets/robot-poster.png', // Image, GIF or supported video URL
  standeeUsdz: 'assets/standee-demo.usdz', // iPhone static demo only; rebuild for another image
  glb: 'assets/Gminus1-compact.glb',       // Both mobile web versions: .glb with embedded textures // robot-dance.glb
  usdz: 'assets/Gminus1-compact.usdz',     // Legacy iPhone Quick Look: matching .usdz  // robot-dance.usdz
  animation: 'Idle',                // Animation clip name; '' uses the first clip  // Dance
  heightCm: 55, minCm: 20, maxCm: 150,
  variants: {
    original: {glb:'assets/Gminus1.glb',glbBytes:70207336,usdz:'assets/Gminus1.usdz'},
    compact: {glb:'assets/Gminus1-compact.glb',glbBytes:32464496,usdz:'assets/Gminus1-compact.usdz'}
  },
  glbBytes: 32464496                 // New model: set null if its byte size is unknown   //383600
};
