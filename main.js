import * as THREE from 'three';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Geolocation } from '@capacitor/geolocation';
import './style.css';

const $ = (id) => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc8df);
scene.fog = new THREE.Fog(0x9cc8df, 75, 250);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 600);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
$('game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd8edff, 0x66513d, 2.0));
const sun = new THREE.DirectionalLight(0xffefcf, 3.1);
sun.position.set(-35, 65, 25); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); scene.add(sun);

const mats = {
  road: new THREE.MeshStandardMaterial({color:0x303942, roughness:.94}),
  line: new THREE.MeshStandardMaterial({color:0xf4e7bd, roughness:.8}),
  grass: new THREE.MeshStandardMaterial({color:0x65845b, roughness:1}),
  sidewalk: new THREE.MeshStandardMaterial({color:0xb9b2a2, roughness:1}),
  white: new THREE.MeshStandardMaterial({color:0xe9edf0, roughness:.55}),
  glass: new THREE.MeshStandardMaterial({color:0x24485b, metalness:.35, roughness:.22}),
  dark: new THREE.MeshStandardMaterial({color:0x101820, roughness:.7}),
  gold: new THREE.MeshStandardMaterial({color:0xd9a64d, metalness:.35, roughness:.35})
};
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600,600), mats.grass);
ground.rotation.x = -Math.PI/2; ground.position.y=-.08; ground.receiveShadow=true; scene.add(ground);

const world = new THREE.Group(); scene.add(world);
const roadGroup = new THREE.Group(); world.add(roadGroup);
const decorGroup = new THREE.Group(); world.add(decorGroup);
const vehicleGroup = new THREE.Group(); world.add(vehicleGroup);
const pedestrianGroup = new THREE.Group(); world.add(pedestrianGroup);

let roadType='city', city='Jaipur', vehicleType='car', started=false, walking=false;
let speed=0, distance=0, steer=0, throttle=false, braking=false, walkDir=new THREE.Vector3();
let heading=0, map=null, gpsMarker=null, gpsCoords=null, cameraYaw=0, cameraPitch=.16;
const clock = new THREE.Clock();

function box(parent, w,h,d, material,x,y,z, cast=true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), material);
  m.position.set(x,y,z); m.castShadow=cast; m.receiveShadow=true; parent.add(m); return m;
}
function cylinder(parent, r1,r2,h,material,x,y,z,segments=16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material);
  m.position.set(x,y,z); m.castShadow=true; parent.add(m); return m;
}
function makeRoad() {
  roadGroup.clear(); decorGroup.clear();
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,18), new THREE.Vector3(0,0,-15),
    new THREE.Vector3(4,0,-48), new THREE.Vector3(17,0,-82),
    new THREE.Vector3(13,0,-120), new THREE.Vector3(-3,0,-160),
    new THREE.Vector3(-15,0,-205)
  ]);
  const points=curve.getPoints(180);
  const roadGeo=new THREE.BufferGeometry().setFromPoints(points);
  const roadMesh=new THREE.Mesh(new THREE.TubeGeometry(curve,180, roadType==='city'?7:10, 8, false), mats.road);
  roadMesh.position.y=.02; roadMesh.receiveShadow=true; roadGroup.add(roadMesh);
  // Road surface is a broad ribbon aligned to each curve segment.
  for(let i=0;i<points.length-1;i++){
    const a=points[i], b=points[i+1], mid=a.clone().add(b).multiplyScalar(.5);
    const len=a.distanceTo(b), angle=Math.atan2(b.x-a.x,b.z-a.z);
    const slab=box(roadGroup,roadType==='city'?14:20,.18,len,mats.road,mid.x,.08,mid.z,false);
    slab.rotation.y=angle;
    const stripe=box(roadGroup,.16,.025,len*.55,mats.line,mid.x,.19,mid.z,false);
    stripe.rotation.y=angle;
  }
  // roadside edges and Indian roadside details
  for(let z=12;z>-215;z-=18){
    for(const side of [-1,1]){
      const x=side*(roadType==='city'?9:12);
      box(decorGroup,3,.22,16,mats.sidewalk,x,.05,z,false);
      if(Math.abs(z)%36<1){
        const trunk=cylinder(decorGroup,.22,.3,2.7,new THREE.MeshStandardMaterial({color:0x735033}),x+side*2,1.35,z);
        const crown=new THREE.Mesh(new THREE.SphereGeometry(1.65,12,10),new THREE.MeshStandardMaterial({color:0x47764a,roughness:1}));
        crown.position.set(x+side*2,3.25,z); crown.castShadow=true; decorGroup.add(crown);
        // distant low-rise shops/houses
        const h=4+Math.random()*5;
        const facade=new THREE.MeshStandardMaterial({color:[0xd7b58b,0xc9a28a,0xb9c6bd,0xe0d3b6][Math.floor(Math.random()*4)]});
        box(decorGroup,5,h,6,facade,x+side*9,h/2,z-5);
        for(let wy=1.4;wy<h-.7;wy+=1.8) box(decorGroup,.65,.8,.08,mats.glass,x+side*9,wy,z-1.94,false);
      }
    }
  }
  // Landmark-inspired exterior silhouette (decorative game model, not exact architectural replica)
  const lm=new THREE.Group(); decorGroup.add(lm);
  const landmarkMat=new THREE.MeshStandardMaterial({color:city==='Jaipur'?0xd88b70:0xd9c6a4,roughness:.8});
  const lx=city==='Jaipur'?22:city==='Agra'?24:city==='Delhi'?22:-22;
  box(lm,13,8,3,landmarkMat,lx,4,-65);
  for(let i=-2;i<=2;i++) {
    const arch= new THREE.Mesh(new THREE.TorusGeometry(1.15,.22,8,20,Math.PI),new THREE.MeshStandardMaterial({color:0x704b3b}));
    arch.position.set(lx+i*2.25,3,-63.35); arch.rotation.z=Math.PI; lm.add(arch);
    box(lm,1.7,3.1,.22,mats.dark,lx+i*2.25,1.55,-63.35,false);
  }
  box(lm,15,.6,4,mats.gold,lx,8.3,-65);
  for(let i=-1;i<=1;i++) cylinder(lm,.25,.25,2,landmarkMat,lx+i*4,9.5,-65,12);
  const label=city==='Jaipur'?'HAWA MAHAL AREA':city==='Agra'?'TAJ MAHAL AREA':city==='Delhi'?'INDIA GATE AREA':`${city.toUpperCase()} LANDMARK AREA`;
  $('placeTag').textContent=`${city.toUpperCase()} · ${label}`;
}
function makeCar() {
  vehicleGroup.clear();
  if(vehicleType==='car'){
    const body=new THREE.MeshStandardMaterial({color:0xd52f32,metalness:.35,roughness:.28});
    box(vehicleGroup,2.3,.65,4.5,body,0,.9,0);
    box(vehicleGroup,1.8,.75,2.2,mats.glass,0,1.55,-.15);
    box(vehicleGroup,2.15,.18,1.2,body,0,1.25,-1.45);
    for(const x of [-1.18,1.18]) for(const z of [-1.45,1.45]){
      const tire=new THREE.Mesh(new THREE.CylinderGeometry(.48,.48,.28,18),mats.dark);
      tire.rotation.z=Math.PI/2;tire.position.set(x,.48,z);tire.castShadow=true;vehicleGroup.add(tire);
      const hub=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.3,16),mats.gold);
      hub.rotation.z=Math.PI/2;hub.position.set(x,.48,z);vehicleGroup.add(hub);
    }
    for(const x of [-.75,.75]) box(vehicleGroup,.35,.2,.08,mats.white,x,1.05,-2.28,false);
  } else {
    const red=new THREE.MeshStandardMaterial({color:0xe52d38,metalness:.45,roughness:.28});
    for(const z of [-1.25,1.25]){
      const wheel=new THREE.Mesh(new THREE.TorusGeometry(.47,.12,10,20),mats.dark);
      wheel.position.set(0,.55,z);wheel.rotation.y=Math.PI/2;vehicleGroup.add(wheel);
      cylinder(vehicleGroup,.12,.12,.12,mats.gold,0,.55,z,16);
    }
    box(vehicleGroup,.35,.45,2.1,red,0,1.05,0);
    box(vehicleGroup,.55,.18,.65,mats.dark,0,1.38,-.18);
    box(vehicleGroup,.9,.12,.12,mats.dark,0,1.55,-.5);
    box(vehicleGroup,.65,.12,.12,mats.dark,0,1.25,1.15);
    cylinder(vehicleGroup,.07,.07,.65,mats.gold,0,1.55,-.8,12).rotation.z=Math.PI/2;
  }
  vehicleGroup.position.set(0,0,4);
}
function makePerson(){
  pedestrianGroup.clear();
  const skin=new THREE.MeshStandardMaterial({color:0xb97850});
  const shirt=new THREE.MeshStandardMaterial({color:0x225e9a});
  const pants=new THREE.MeshStandardMaterial({color:0x242a33});
  cylinder(pedestrianGroup,.24,.28,.85,shirt,0,1.35,0);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.22,16,12),skin);head.position.y=1.95;pedestrianGroup.add(head);
  box(pedestrianGroup,.18,.65,.2,pants,-.15,.55,0);box(pedestrianGroup,.18,.65,.2,pants,.15,.55,0);
  box(pedestrianGroup,.15,.65,.15,shirt,-.34,1.35,0);box(pedestrianGroup,.15,.65,.15,shirt,.34,1.35,0);
  pedestrianGroup.position.set(2,0,4);
}
makeRoad(); makeCar(); makePerson();
camera.position.set(0,7,15); camera.lookAt(0,1,0);

function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2600);}
function setChoice(selector, attr, value){document.querySelectorAll(selector).forEach(b=>b.classList.toggle('selected',b.dataset[attr]===value));}
document.querySelectorAll('[data-vehicle]').forEach(b=>b.onclick=()=>{vehicleType=b.dataset.vehicle;setChoice('[data-vehicle]','vehicle',vehicleType);makeCar();});
document.querySelectorAll('[data-road]').forEach(b=>b.onclick=()=>{roadType=b.dataset.road;setChoice('[data-road]','road',roadType);makeRoad();});
$('city').onchange=e=>{city=e.target.value;makeRoad();};
$('start').onclick=()=>{
  started=true;walking=false;speed=0;distance=0;
  $('setup').classList.add('hidden');$('controls').classList.remove('hidden');$('actions').classList.remove('hidden');
  $('help').textContent='Hold ACCEL to drive • arrows to steer • GET OUT to explore';
  toast(`${city} ${roadType==='city'?'city road':'expressway'} ready`);
};
function hold(id, setter){const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();setter(true);el.setPointerCapture?.(e.pointerId);});['pointerup','pointercancel','pointerleave'].forEach(ev=>el.addEventListener(ev,()=>setter(false)));}
hold('accelerate',v=>throttle=v);hold('brake',v=>braking=v);
hold('left',v=>{if(v)steer=-1;else if(steer===-1)steer=0;});
hold('right',v=>{if(v)steer=1;else if(steer===1)steer=0;});
$('exitVehicle').onclick=()=>{if(!started)return;walking=true;speed=0;vehicleGroup.visible=false;pedestrianGroup.visible=true;$('controls').classList.add('hidden');$('walkControls').classList.remove('hidden');$('exitVehicle').classList.add('hidden');$('enterVehicle').classList.remove('hidden');$('help').textContent='Walk around the landmark exterior • use arrows';};
$('enterVehicle').onclick=()=>{walking=false;vehicleGroup.visible=true;pedestrianGroup.visible=false;$('controls').classList.remove('hidden');$('walkControls').classList.add('hidden');$('exitVehicle').classList.remove('hidden');$('enterVehicle').classList.add('hidden');$('help').textContent='Hold ACCEL to drive • arrows to steer';};
function walkHold(id, x,z){hold(id,v=>{if(v)walkDir.set(x,0,z);else walkDir.set(0,0,0);});}
walkHold('walkLeft',-1,0);walkHold('walkRight',1,0);walkHold('walkForward',0,-1);walkHold('walkBack',0,1);
$('lookAround').onclick=()=>{cameraYaw=0;cameraPitch=.16;toast('View reset');};

function gpsSuccess(pos){
  gpsCoords={lat:pos.coords.latitude,lon:pos.coords.longitude};
  $('gpsStatus').textContent=`${gpsCoords.lat.toFixed(5)}, ${gpsCoords.lon.toFixed(5)}`;
  $('mapLink').disabled=false;
  $('mapLink').onclick=()=>window.open(`https://www.openstreetmap.org/?mlat=${gpsCoords.lat}&mlon=${gpsCoords.lon}#map=17/${gpsCoords.lat}/${gpsCoords.lon}`,'_blank');
  toast('GPS location received');
}
$('gps').onclick=async()=>{
  $('gpsStatus').textContent='Getting GPS permission…';
  try {
    const perm=await Geolocation.requestPermissions();
    const pos=await Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:15000});
    gpsSuccess(pos);
  } catch(err) {
    if(navigator.geolocation){
      navigator.geolocation.getCurrentPosition(gpsSuccess,e=>{$('gpsStatus').textContent='GPS unavailable or permission denied';toast('Allow location permission and try again');},{enableHighAccuracy:true,timeout:15000});
    } else {$('gpsStatus').textContent='GPS not available';toast('GPS requires location permission');}
  }
};

function update(dt){
  if(started&&!walking){
    const max=roadType==='expressway'?62:35;
    if(throttle)speed=Math.min(max,speed+24*dt);
    else speed=Math.max(0,speed-7*dt);
    if(braking)speed=Math.max(0,speed-48*dt);
    heading += steer*dt*(.72+speed/85);
    vehicleGroup.rotation.y=heading;
    vehicleGroup.position.x=THREE.MathUtils.clamp(vehicleGroup.position.x+Math.sin(heading)*speed*dt*.055,-7,7);
    vehicleGroup.position.z-=speed*dt*.095;
    distance+=speed*dt/3600;
    $('speed').textContent=Math.round(speed);
    $('distance').textContent=distance.toFixed(2);
  } else if(walking){
    pedestrianGroup.position.x=THREE.MathUtils.clamp(pedestrianGroup.position.x+walkDir.x*dt*5,-18,30);
    pedestrianGroup.position.z+=walkDir.z*dt*5;
    pedestrianGroup.rotation.y=Math.atan2(walkDir.x,-walkDir.z);
  }
  const target=walking?pedestrianGroup.position:vehicleGroup.position;
  const yaw=walking?cameraYaw:heading;
  const offset=new THREE.Vector3(Math.sin(yaw)*10,5.2,Math.cos(yaw)*10);
  camera.position.lerp(new THREE.Vector3(target.x+offset.x,target.y+offset.y,target.z+offset.z),.075);
  camera.lookAt(target.x,target.y+1,target.z-2);
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.04);
  update(dt);renderer.render(scene,camera);
}
animate();
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
