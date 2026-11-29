import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
const names=['Character_Male_1','Character_Female_1','Character_Male_2','Character_Female_2'];
export async function replacePeople(objs,loader,arena){
 const data=await Promise.all(names.map(n=>loader.loadAsync('./models/people/'+n+'.glb').catch(()=>null)));
 let i=0;
 for(const o of objs){if(o.name!=='person'&&o.name!=='districtWorker')continue;const src=data[i++%4];if(!src)continue;
  const rig=clone(src.scene),mixer=new THREE.AnimationMixer(rig),actions={};for(const a of src.animations)actions[a.name]=mixer.clipAction(a);actions.Idle?.play();mixer.update(0);rig.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(rig),size=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3()),scale=1.1/size.y,offset=new THREE.Group(),skin=new THREE.Group(),holder=new THREE.Group();offset.position.set(-c.x,-b.min.y,-c.z);offset.add(rig);skin.scale.setScalar(scale);skin.add(offset);holder.add(skin);holder.position.copy(o.m.position);holder.rotation.copy(o.m.rotation);holder.scale.copy(o.m.scale);
  holder.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});arena.remove(o.m);arena.add(holder);o.m=holder;o.legs=[];o.assetSource='Quaternius Cube World Kit';o.assetFile=names[(i-1)%4];
  let current='Idle';
  const aim=(bone,target)=>{if(!bone)return;holder.updateMatrixWorld(true);const p=bone.getWorldPosition(new THREE.Vector3()),q=bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert(),v=target.clone().sub(p).normalize().applyQuaternion(q);bone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v);};
  // Two-bone reach keeps both fists on the reused box while it is lifted.
  // A single straight aim overshoots: the wrist sits beyond the target.
  const reach=(suffix,target)=>{const upper=rig.getObjectByName('UpperArm'+suffix),lower=rig.getObjectByName('LowerArm'+suffix),hand=rig.getObjectByName('Fist'+suffix);if(!upper||!lower||!hand)return;
    holder.updateMatrixWorld(true);const shoulder=upper.getWorldPosition(new THREE.Vector3()),elbow=lower.getWorldPosition(new THREE.Vector3()),fist=hand.getWorldPosition(new THREE.Vector3()),a=shoulder.distanceTo(elbow),b=elbow.distanceTo(fist),delta=target.clone().sub(shoulder),d=Math.max(.0001,Math.min(a+b-.00001,Math.max(Math.abs(a-b)+.00001,delta.length()))),u=delta.normalize(),along=(a*a-b*b+d*d)/(2*d),height=Math.sqrt(Math.max(0,a*a-along*along));
    const side=holder.localToWorld(new THREE.Vector3(suffix==='L'?1:-1,.4,-.1)).sub(holder.localToWorld(new THREE.Vector3(0,.4,0)));side.addScaledVector(u,-side.dot(u)).normalize();const joint=shoulder.clone().addScaledVector(u,along).addScaledVector(side,height);aim(upper,joint);aim(lower,target);
  };
  const poseArms=pose=>{if(pose==='work'&&o.parcel?.visible){holder.updateMatrixWorld(true);const left=holder.worldToLocal(rig.getObjectByName('UpperArmL').getWorldPosition(new THREE.Vector3())),right=holder.worldToLocal(rig.getObjectByName('UpperArmR').getWorldPosition(new THREE.Vector3()));o.parcel.position.set(0,(left.y+right.y)/2-.07,(left.z+right.z)/2+.22);for(const suffix of ['L','R']){const p=o.parcel.position;reach(suffix,holder.localToWorld(new THREE.Vector3((suffix==='L'?1:-1)*.17,p.y-.035,p.z)));}return;}if(!['look','check','work','stretch'].includes(pose))return;for(const [suffix,sg]of [['L',1],['R',-1]]){const target=holder.localToWorld(new THREE.Vector3(sg*(pose==='stretch'?.48:pose==='check'?.17:.09),pose==='look'?.94:pose==='stretch'?.9:.58,pose==='stretch'?0:pose==='check'?.36:.29));aim(rig.getObjectByName('UpperArm'+suffix),target);aim(rig.getObjectByName('LowerArm'+suffix),target);}};
  // Keep the small guide flag upright, but put its grip in the waving fist each frame.
  const waveHand=rig.getObjectByName('FistL'),grip=new THREE.Vector3(),flagGrip=new THREE.Vector3(.195,-.585,-.105);
  o.peopleAnimation={mixer,rig,update(dt,moving,pose){const key=moving?'Walk':pose==='wave'?'Wave':pose==='work'?'Duck':pose==='check'?'Idle_Hold':'Idle';if(current!==key){for(const a of Object.values(actions))a.stop();actions[key]?.reset().play();current=key;}mixer.update(dt);if(!moving)poseArms(pose);if(!moving&&pose==='wave'&&o.handTools?.wave){if(waveHand){holder.updateMatrixWorld(true);holder.worldToLocal(waveHand.getWorldPosition(grip));o.handTools.wave.scale.setScalar(.75);o.handTools.wave.position.copy(grip).add(flagGrip);}}},reset(){if(o.parcel)o.parcel.position.set(0,.54,.30);for(const a of Object.values(actions))a.stop();actions.Idle?.reset().play();current='Idle';mixer.setTime(0);}};
 }
 return data.every(Boolean);
}
