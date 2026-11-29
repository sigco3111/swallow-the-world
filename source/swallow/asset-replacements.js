import * as THREE from 'three';

// The gameplay object and its original s/vh/h remain unchanged. Replace only
// its visible mesh and fit it inside the original world-space silhouette.
const replacements={
 snowPlow:['polyfork','municipal-snowplough-truck'],
 surveyRig:['kay-space','drill_structure'],
 parkingCone:['racing','pylon'],
 waterCistern:['industrial','detail-tank'],tanker:['industrial','detail-tank'],
 snowman:['holiday','snowman'],snowFir:['holiday','treePineSnow'],sled:['holiday','sled'],
 solarPanel:['kay-space','solarpanel'],
 radioDish:['spacekit','satelliteDish_detailed'],
 repairRover:['spacekit','rover'],cargoLander:['spacekit','craft_cargoA'],radarConsole:['spacekit','desk_computer'],moonRock:['spacekit','meteor'],
 launchGantry:['spacekit','structure_detailed'],spaceCargo:['survival','box'],
 sawBench:['survival','workbench'],lumberStack:['survival','resource-wood'],rangerSign:['survival','signpost'],
 fieldTent:['survival','tent'],supplyBox:['survival','box'],
 harborDrum:['survival','barrel'],firewood:['survival','resource-wood']
};
export async function replaceAssetModels(objs,loader,arena) {
 const specs=[...new Map(Object.values(replacements).map(a=>[a.join('/'),a])).values(),['survival','tent-canvas'],...['cabinWall','cabinWindow','cabinDoor','cabinRoof','cabinSide','cabinFloor'].map(n=>['holiday',n]),...['rocket_baseA','rocket_fuelA','rocket_topA'].map(n=>['spacekit',n])];
 const loaded=new Map(),failures=[];
 await Promise.all(specs.map(async([pack,name])=>{const path='./models/'+pack+'/'+name+'.glb';try{const gltf=await loader.loadAsync(path);loaded.set(pack+'/'+name,gltf.scene);}catch{failures.push(path);}}));
 const centered=(root)=>{const wrapper=new THREE.Group(),copy=root.clone(true),b=new THREE.Box3().setFromObject(copy),c=b.getCenter(new THREE.Vector3());copy.position.x-=c.x;copy.position.y-=b.min.y;copy.position.z-=c.z;wrapper.add(copy);return wrapper;};
 const rocket=()=>{const group=new THREE.Group();let y=0;for(const name of ['rocket_baseA','rocket_fuelA','rocket_topA']){const root=loaded.get('spacekit/'+name);if(!root)return null;const part=centered(root),b=new THREE.Box3().setFromObject(part);part.position.y=y;group.add(part);y+=b.max.y-b.min.y;}return group;};
 const cabin=()=>{const group=new THREE.Group();const part=(name,x,y,z,ry=0,mirror=false)=>{const root=loaded.get('holiday/'+name);if(!root)return;const q=root.clone(true);q.position.set(x,y,z);q.rotation.y=ry;if(mirror)q.scale.x=-1;group.add(q);};
  // Raw module coordinates share a 1m grid. Preserve their authored origins.
  for(let i=0;i<2;i++){part(i===0?'cabinDoor':'cabinWindow',-1+i,0,1);part('cabinWall',1-i,0,-1,Math.PI);part(i===0?'cabinWindow':'cabinWall',-1,0,-1+i,-Math.PI/2);part('cabinWall',1,0,1-i,Math.PI/2);}
  for(let x=-1;x<1;x++)for(let z=0;z<2;z++)part('cabinFloor',x,0,z);
  for(let z=0;z<2;z++){part('cabinRoof',0,.972719669,z);part('cabinRoof',0,.972719669,z,0,true);}
  for(const z of [-1,1]){part('cabinSide',0,.972719669,z);part('cabinSide',0,.972719669,z,0,true);}
  return group;};
 for(const o of objs){if(o.name!=='solarPump')continue;const old=o.m.getObjectByName('solarPumpPanel'),root=loaded.get('kay-space/solarpanel');if(!old||!root)continue;old.geometry.computeBoundingBox();const box=old.geometry.boundingBox,target=box.getSize(new THREE.Vector3()),inner=centered(root),size=new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3());inner.scale.setScalar(Math.min(target.x/size.x,.85/size.y,target.z/size.z));inner.position.set(box.getCenter(new THREE.Vector3()).x,box.min.y,box.getCenter(new THREE.Vector3()).z);inner.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;}});o.m.remove(old);o.m.add(inner);o.assetPartial='solar panel only, pump core retained';o.assetSource='KayKit Space Base Bits 1.0';o.assetFile='solarpanel';}
 for(const o of objs){let spec=replacements[o.name],mesh=spec&&loaded.get(spec.join('/'));if(o.name==='chalet'||o.name==='forestCabin'||o.name==='rescueCabin'){mesh=cabin();spec=['holiday','cabinWall+Window+Door+Roof+Side+Floor'];}if(o.name==='rocket'){mesh=rocket();spec=['spacekit','rocket_baseA+rocket_fuelA+rocket_topA'];}if(o.name==='fieldTent'&&mesh){const cover=loaded.get('survival/tent-canvas');if(!cover)continue;const group=new THREE.Group();group.add(mesh.clone(true),cover.clone(true));mesh=group;spec=['survival','tent+tent-canvas'];}if(!mesh)continue;
  const rot=o.m.rotation.clone(),pos=o.m.position.clone();o.m.rotation.set(0,0,0);o.m.updateMatrixWorld(true);const oldBounds=new THREE.Box3().setFromObject(o.m),target=oldBounds.getSize(new THREE.Vector3());o.m.rotation.copy(rot);
  const inner=centered(mesh),b=new THREE.Box3().setFromObject(inner),size=b.getSize(new THREE.Vector3()),scale=Math.min(target.x/size.x,target.y/size.y,target.z/size.z);inner.scale.setScalar(scale/o.sc);
  const wrapper=new THREE.Group();wrapper.add(inner);wrapper.position.copy(pos);wrapper.rotation.copy(rot);wrapper.scale.setScalar(o.sc);wrapper.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;const ms=Array.isArray(q.material)?q.material:[q.material];for(const m of ms){m.roughness=1;m.metalness=0;}}});
  arena.remove(o.m);arena.add(wrapper);o.m=wrapper;o.assetSource=spec[0]==='polyfork'?'Polyfork, CC BY 4.0':spec[0]==='racing'?'Kenney Racing Kit (archive 2.0)':spec[0]==='industrial'?'Kenney City Kit Industrial 2.0':spec[0]==='holiday'?'Kenney Holiday Kit (archive 2.0)':spec[0]==='kay-space'?'KayKit Space Base Bits 1.0':'Kenney '+(spec[0]==='spacekit'?'Space Kit 2.0':'Survival Kit 2.0');o.assetFile=spec[1];o.assetFit={target:target.toArray(),scale};
 }
 return failures;
}
