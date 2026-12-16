import * as THREE from 'three';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';

document.querySelector('#app').innerHTML = `
<div id="game"></div><div class="hud">
 <div class="top"><div class="panel"><div class="brand">TERRA RACER</div><div class="status" id="status">Ready • India</div></div>
 <div class="panel menu"><select id="vehicle"><option value="bike">Sports Bike</option><option value="car">Racing Car</option></select><select id="road"><option value="city">City Road</option><option value="express">Expressway</option></select><button id="mapToggle">Map</button><button id="walk">Walk</button></div></div>
 <div class="mapbox" id="mapbox"><div id="map"></div></div>
 <div class="controls"><div class="cluster"><button class="ctrl" id="left">◀</button><button class="ctrl" id="right">▶</button></div><div class="cluster"><button class="ctrl" id="brake">BRAKE</button><button class="ctrl" id="gas">GO</button></div></div>
 <div class="panel" style="position:absolute;left:12px;bottom:100px"><div id="speed">0 km/h</div><div class="hint">Hold GO to accelerate • ◀ ▶ to steer</div></div>
 <div id="accident" class="modal" style="display:none"><div class="modal-card"><h1>VEHICLE ACCIDENT</h1><p>Collision detected. Your vehicle is damaged and the drive has stopped.</p><p class="hint">No SOS or emergency-contact feature is included.</p><button id="restart">RESTART DRIVE</button></div></div>
</div>
<div class="modal" id="welcome"><div class="modal-card"><h1>Welcome to TerraRacer</h1><p>Explore an India-inspired driving world with city roads, expressways, landmarks, a sports bike, a racing car and a live OpenStreetMap view.</p><p class="hint">GPS and map tiles need internet and location permission. This is a playable prototype.</p><button id="start">START DRIVE</button></div></div>`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8cc9e8);
scene.fog = new THREE.Fog(0x8cc9e8, 45, 180);
const camera = new THREE.PerspectiveCamera(65, innerWidth/innerHeight, .1, 500);
camera.position.set(0,5,10);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; document.querySelector('#game').appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xd9f3ff,0x4a603a,2));
const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(-8,18,8);sun.castShadow=true;scene.add(sun);
const mat=(c)=>new THREE.MeshStandardMaterial({color:c,roughness:.8});
const roadMat=mat(0x303840), lineMat=mat(0xf4e7a0), grassMat=mat(0x47834b);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(260,500),grassMat);ground.rotation.x=-Math.PI/2;ground.position.z=-170;ground.receiveShadow=true;scene.add(ground);
const road=new THREE.Mesh(new THREE.PlaneGeometry(13,500),roadMat);road.rotation.x=-Math.PI/2;road.position.set(0,.015,-170);road.receiveShadow=true;scene.add(road);
for(let z=30;z>-420;z-=12){const dash=new THREE.Mesh(new THREE.BoxGeometry(.16,.025,5),lineMat);dash.position.set(0,.04,z);scene.add(dash)}
for(const x of [-6.5,6.5]){const edge=new THREE.Mesh(new THREE.BoxGeometry(.15,.08,500),mat(0xffffff));edge.position.set(x,.05,-170);scene.add(edge)}
function building(x,z,h,w=4){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),mat([0xb9a58a,0xd1d8dc,0x9eabb8,0xd8c3a1][Math.floor(Math.random()*4)]));m.position.set(x,h/2,z);m.castShadow=true;scene.add(m);for(let y=1.5;y<h-1;y+=2)for(let xx=-w/2+.7;xx<w/2;xx+=1.3){const win=new THREE.Mesh(new THREE.BoxGeometry(.55,.7,.04),mat(0x31566e));win.position.set(x+xx,y,z+w/2+.03);scene.add(win)}}
function tree(x,z){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.18,.25,2,7),mat(0x65452b));trunk.position.set(x,1,z);scene.add(trunk);const crown=new THREE.Mesh(new THREE.SphereGeometry(1.25,8,7),mat(0x236b3b));crown.position.set(x,2.6,z);scene.add(crown)}
for(let z=25;z>-400;z-=18){building(-12-Math.random()*4,z,7+Math.random()*18,3+Math.random()*3);building(12+Math.random()*4,z-7,8+Math.random()*20,3+Math.random()*3);tree(-8,z-8);tree(8,z-14)}
// Landmark-inspired gateway visible in the city environment
const archMat=mat(0xc8a477);
for(const x of [-4.4,4.4]){const p=new THREE.Mesh(new THREE.BoxGeometry(1.2,6,1.2),archMat);p.position.set(x,3,-65);scene.add(p)}
const lintel=new THREE.Mesh(new THREE.BoxGeometry(10,1.3,1.4),archMat);lintel.position.set(0,6,-65);scene.add(lintel);
const player=new THREE.Group();scene.add(player);
const body=new THREE.Mesh(new THREE.BoxGeometry(1.05,.55,2.0),mat(0x08a8e8));body.position.y=.9;body.castShadow=true;player.add(body);
const cabin=new THREE.Mesh(new THREE.BoxGeometry(.8,.55,.85),mat(0x162b3d));cabin.position.set(0,1.4,-.1);player.add(cabin);
const wheels=[];for(const x of [-.62,.62])for(const z of [-.65,.65]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.28,.28,.18,16),mat(0x111111));w.rotation.z=Math.PI/2;w.position.set(x,.35,z);player.add(w);wheels.push(w)}
let speed=0, steer=0, walking=false, vehicle='bike', roadType='city';
const held={gas:false,brake:false,left:false,right:false};
function setVehicle(){vehicle=document.querySelector('#vehicle').value;player.clear();if(vehicle==='car'){const b=new THREE.Mesh(new THREE.BoxGeometry(1.7,.65,3),mat(0xe34242));b.position.y=.8;player.add(b);const c=new THREE.Mesh(new THREE.BoxGeometry(1.25,.6,1.3),mat(0x172e43));c.position.set(0,1.35,-.1);player.add(c);for(const x of [-.85,.85])for(const z of [-1,1]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.2,16),mat(0x101010));w.rotation.z=Math.PI/2;w.position.set(x,.35,z);player.add(w)}}else{const frame=new THREE.Mesh(new THREE.BoxGeometry(.35,.65,1.8),mat(0x11b9e9));frame.position.y=.75;player.add(frame);for(const z of [-.72,.72]){const w=new THREE.Mesh(new THREE.TorusGeometry(.42,.12,8,18),mat(0x111111));w.rotation.y=Math.PI/2;w.position.set(0,.45,z);player.add(w)}const rider=new THREE.Mesh(new THREE.SphereGeometry(.32,12,10),mat(0xffc58b));rider.position.set(0,1.45,-.1);player.add(rider)}}
function setRoad(){roadType=document.querySelector('#road').value;scene.fog.far=roadType==='express'?260:180;document.querySelector('#status').textContent=roadType==='express'?'Expressway • India':'City Road • India'}
setVehicle();
let accident=false, damagePulse=0;
function triggerAccident(){
 if(accident) return;
 accident=true; speed=0; held.gas=false; held.brake=false;
 document.querySelector('#accident').style.display='grid';
 document.querySelector('#status').textContent='Accident • Vehicle stopped';
}
document.querySelector('#restart').onclick=()=>{
 accident=false; speed=0; steer=0; player.position.set(0,0,0); player.rotation.set(0,0,0);
 document.querySelector('#accident').style.display='none';
 document.querySelector('#status').textContent=roadType==='express'?'Expressway • India':'City Road • India';
};
function hold(id,key){const el=document.getElementById(id);el.addEventListener('pointerdown',e=>{e.preventDefault();held[key]=true});['pointerup','pointerleave','pointercancel'].forEach(ev=>el.addEventListener(ev,()=>held[key]=false))}
hold('gas','gas');hold('brake','brake');hold('left','left');hold('right','right');
document.querySelector('#vehicle').onchange=setVehicle;document.querySelector('#road').onchange=setRoad;
document.querySelector('#walk').onclick=()=>{walking=!walking;document.querySelector('#walk').textContent=walking?'Drive':'Walk';document.querySelector('#status').textContent=walking?'Walking mode':'Driving mode';speed=0};
document.querySelector('#start').onclick=()=>document.querySelector('#welcome').remove();
document.querySelector('#mapToggle').onclick=()=>{document.querySelector('#mapbox').classList.toggle('show');setTimeout(()=>map.invalidateSize(),100)};
const map=L.map('map').setView([22.9734,78.6569],5);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
const cities=[['Delhi',28.6139,77.209],['Mumbai',19.076,72.8777],['Jaipur',26.9124,75.7873],['Agra',27.1767,78.0081],['Varanasi',25.3176,82.9739],['Kolkata',22.5726,88.3639],['Hyderabad',17.385,78.4867],['Bengaluru',12.9716,77.5946],['Chennai',13.0827,80.2707],['Ahmedabad',23.0225,72.5714]];
cities.forEach(([n,a,b])=>L.marker([a,b]).addTo(map).bindPopup(n));
document.querySelector('#map').addEventListener('click',()=>{});
if(navigator.geolocation){document.querySelector('#status').title='GPS available when permission is granted';}
const gpsBtn=document.createElement('button');gpsBtn.textContent='GPS';gpsBtn.className='panel';gpsBtn.style.cssText='position:absolute;right:12px;bottom:100px;pointer-events:auto';document.querySelector('.hud').appendChild(gpsBtn);
gpsBtn.onclick=()=>{if(!navigator.geolocation){alert('GPS not supported');return}navigator.geolocation.getCurrentPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];map.setView(ll,14);L.marker(ll).addTo(map).bindPopup('Your location').openPopup();document.querySelector('#status').textContent='GPS location found'},()=>alert('Location permission unavailable'))};
let last=performance.now();
function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.04);last=now;
if(!accident){
 if(!walking){
  if(held.gas)speed=Math.min(speed+28*dt,180);else speed=Math.max(0,speed-8*dt);
  if(held.brake)speed=Math.max(0,speed-65*dt);
  if(held.left)steer=Math.max(-1,steer-2.4*dt);else if(held.right)steer=Math.min(1,steer+2.4*dt);else steer*=.92;
  player.position.x=Math.max(-4.9,Math.min(4.9,player.position.x+steer*speed*.009));
  // Leaving the safe road corridor triggers a simple arcade collision.
  if(Math.abs(player.position.x)>4.35 && speed>12) triggerAccident();
 } else {speed=0;if(held.left)player.position.x-=2*dt;if(held.right)player.position.x+=2*dt;}
} else {
 speed=0; damagePulse+=dt*7;
 player.rotation.z=Math.sin(damagePulse)*.035;
}
player.position.z=0;
if(!accident) player.rotation.y=-steer*.22;
camera.position.x+=(player.position.x*.45-camera.position.x)*.06;camera.lookAt(player.position.x*.25,1,-8);
document.querySelector('#speed').textContent=Math.round(speed)+' km/h';renderer.render(scene,camera)}
requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
