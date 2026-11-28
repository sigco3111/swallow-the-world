import * as THREE from 'three';

// The gameplay object and its original s/vh/h remain unchanged. Replace only
// its visible mesh and fit it inside the original world-space silhouette.
const replacements={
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
 const specs=[...new Map(Object.values(replacements).map(a=>[a.join('/'),a])).values(),['survival','tent-canvas'],...['rocket_baseA','rocket_fuelA','rocket_topA'].map(n=>['spacekit',n])];
 const loaded=new Map(),failures=[];
 await Promise.all(specs.map(async([pack,name])=>{const path='./models/'+pack+'/'+name+'.glb';try{const gltf=await loader.loadAsync(path);loaded.set(pack+'/'+name,gltf.scene);}catch{failures.push(path);}}));
 const centered=(root)=>{const wrapper=new THREE.Group(),copy=root.clone(true),b=new THREE.Box3().setFromObject(copy),c=b.getCenter(new THREE.Vector3());copy.position.x-=c.x;copy.position.y-=b.min.y;copy.position.z-=c.z;wrapper.add(copy);return wrapper;};
 const rocket=()=>{const group=new THREE.Group();let y=0;for(const name of ['rocket_baseA','rocket_fuelA','rocket_topA']){const root=loaded.get('spacekit/'+name);if(!root)return null;const part=centered(root),b=new THREE.Box3().setFromObject(part);part.position.y=y;group.add(part);y+=b.max.y-b.min.y;}return group;};
 for(const o of objs){let spec=replacements[o.name],mesh=spec&&loaded.get(spec.join('/'));if(o.name==='rocket'){mesh=rocket();spec=['spacekit','rocket_baseA+rocket_fuelA+rocket_topA'];}if(o.name==='fieldTent'&&mesh){const cover=loaded.get('survival/tent-canvas');if(!cover)continue;const group=new THREE.Group();group.add(mesh.clone(true),cover.clone(true));mesh=group;spec=['survival','tent+tent-canvas'];}if(!mesh)continue;
  const rot=o.m.rotation.clone(),pos=o.m.position.clone();o.m.rotation.set(0,0,0);o.m.updateMatrixWorld(true);const oldBounds=new THREE.Box3().setFromObject(o.m),target=oldBounds.getSize(new THREE.Vector3());o.m.rotation.copy(rot);
  const inner=centered(mesh),b=new THREE.Box3().setFromObject(inner),size=b.getSize(new THREE.Vector3()),scale=Math.min(target.x/size.x,target.y/size.y,target.z/size.z);inner.scale.setScalar(scale/o.sc);
  const wrapper=new THREE.Group();wrapper.add(inner);wrapper.position.copy(pos);wrapper.rotation.copy(rot);wrapper.scale.setScalar(o.sc);wrapper.traverse(q=>{if(q.isMesh){q.castShadow=true;q.receiveShadow=true;const ms=Array.isArray(q.material)?q.material:[q.material];for(const m of ms){m.roughness=1;m.metalness=0;}}});
  arena.remove(o.m);arena.add(wrapper);o.m=wrapper;o.assetSource=spec[0]==='holiday'?'Kenney Holiday Kit (archive 2.0)':spec[0]==='kay-space'?'KayKit Space Base Bits 1.0':'Kenney '+(spec[0]==='spacekit'?'Space Kit 2.0':'Survival Kit 2.0');o.assetFile=spec[1];o.assetFit={target:target.toArray(),scale};
 }
 return failures;
}
