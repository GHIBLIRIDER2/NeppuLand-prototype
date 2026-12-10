export function mediaFormat(name='',mime=''){
 const ext=name.toLowerCase().split(/[?#]/)[0].split('.').pop(),base=mime.toLowerCase().split(';')[0].trim();
 const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',avif:'image/avif',gif:'image/gif',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm'};
 const type=types[ext]||base;return {type,video:type.startsWith('video/'),image:type.startsWith('image/'),gif:ext==='gif'||type==='image/gif'};
}
