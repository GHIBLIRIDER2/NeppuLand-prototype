export function chooseMode(info,explicitSimulation=false){
    if(info?.protocol!==1)return explicitSimulation?'simulation-unavailable':'webcam';
    if(explicitSimulation)return info.simulated&&info.depth_available!==false?'simulator':'simulation-unavailable';
    if(info.depth_available===true&&!info.simulated&&['femto-bolt','realsense'].includes(info.camera))return 'depth';
    return 'webcam';
}
