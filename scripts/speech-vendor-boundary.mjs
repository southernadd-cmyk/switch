import {createHash} from 'node:crypto';
// Dawn Chorus originally kept its release in index.html. The loading
// improvement in 97c89bd8398b2a00d8191ec26944d85530ee64a6 moved that same
// script to engine.js, byte-for-byte through this reviewed vendor prefix.
// It bundles meshoptimizer 1.3.0 and Three.js (including GLTFLoader), then
// starts the authored game at the next statement, partway through a line.
// A vendor rebuild is audited in full until its new boundary is reviewed.
const DAWN_VENDOR=Object.freeze({
 boundary:677462, // TypeScript uses UTF-16 source offsets.
 marker:'var Vt=s=>document.querySelector(s),',
 digest:'cadaf4c2d5145b6869690c3245f29265fc85cacea25454255e7437d0001c93d0'
});
export function bundledVendorEnd(input,text,review=DAWN_VENDOR){
 if(input.game!=='clockwork-nightingale-playtest'||!['index.html','engine.js'].includes(input.path))return 0;
 const {boundary,marker,digest}=review;
 if(!text.startsWith(marker,boundary))return 0;
 return createHash('sha256').update(text.slice(0,boundary),'utf8').digest('hex')===digest?boundary:0;
}
