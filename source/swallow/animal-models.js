import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export async function loadAnimalModels(loader) {
  const models={};
  await Promise.all(['dog','sheep','chicken'].map(async kind=>{
    try {models[kind]=await loader.loadAsync('./models/animals/'+kind+'.glb');}
    catch(error){console.warn('Animal asset failed:',kind);}
  }));
  return models;
}
export function makeAnimal(models,kind) {
  const data=models[kind];if(!data)return null;
  const rig=clone(data.scene),holder=new THREE.Group(),skin=new THREE.Group();
  const mixer=new THREE.AnimationMixer(rig),find=name=>data.animations.find(a=>a.name.split('|').at(-1)===name);
  const idle=find('Idle'),walk=find('Walk')||find('Run');
  const idleAction=idle?mixer.clipAction(idle):null,walkAction=walk?mixer.clipAction(walk):null;
  idleAction?.play();walkAction?.play();if(walkAction)walkAction.enabled=false;
  mixer.update(0);rig.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(rig),size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const scale=Math.min(.95/Math.max(size.x,size.z),.82/size.y);
  const head=rig.getObjectByName("Head"),body=rig.getObjectByName("Body");
  if(head&&body){const v=head.getWorldPosition(new THREE.Vector3()).sub(body.getWorldPosition(new THREE.Vector3()));skin.rotation.y=-Math.atan2(v.x,v.z);}
  const offset=new THREE.Group();offset.position.set(-center.x,-bounds.min.y,-center.z);offset.add(rig);skin.scale.setScalar(scale);skin.add(offset);holder.add(skin);
  if(kind==='chicken'&&walkAction)walkAction.timeScale=.6;
  holder.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;const ms=Array.isArray(q.material)?q.material:[q.material];for(const m of ms){m.roughness=1;m.metalness=0;}}});
  const animation={mixer,idleAction,walkAction,update(dt,moving){if(idleAction)idleAction.enabled=!moving;if(walkAction)walkAction.enabled=moving;mixer.update(dt);},reset(){mixer.setTime(0);if(idleAction)idleAction.enabled=true;if(walkAction)walkAction.enabled=false;}};
  return {holder,animation,source:'Quaternius Cube World Kit',clip:walk?.name};
}
