import * as THREE from 'three';
import './style.css';

document.body.innerHTML = `
<div id="game"></div>
<div class="hud">
  <header>
    <h2>TERRA RACER</h2>
    <select id="vehicle">
      <option value="bike">Sports Bike</option>
      <option value="car">Racing Car</option>
    </select>
    <select id="road">
      <option value="city">City Road</option>
      <option value="express">Expressway</option>
    </select>
  </header>

  <div class="info">
    <span id="speed">0 km/h</span>
    <span id="status">Ready to drive</span>
  </div>

  <div class="controls">
    <button id="left">◀</button>
    <button id="right">▶</button>
    <button id="brake">BRAKE</button>
    <button id="gas">GO</button>
  </div>

  <div id="accident" class="overlay" style="display:none">
    <div class="dialog">
      <h1>ACCIDENT!</h1>
      <p>Your vehicle has stopped.</p>
      <button id="restart">RESTART</button>
    </div>
  </div>
</div>
`;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 50, 220);

const camera = new THREE.PerspectiveCamera(
  65, window.innerWidth / window.innerHeight, 0.1, 500
);
camera.position.set(0, 5, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.querySelector('#game').appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x526b42, 2));

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-10, 20, 10);
sun.castShadow = true;
scene.add(sun);

const material = color =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8 });

const grass = new THREE.Mesh(
  new THREE.PlaneGeometry(300, 600),
  material(0x43834a)
);
grass.rotation.x = -Math.PI / 2;
grass.position.z = -220;
scene.add(grass);

const road = new THREE.Mesh(
  new THREE.PlaneGeometry(14, 600),
  material(0x30343a)
);
road.rotation.x = -Math.PI / 2;
road.position.y = 0.02;
road.position.z = -220;
scene.add(road);

for (let z = 20; z > -600; z -= 12) {
  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 5),
    material(0xffffff)
  );
  dash.position.set(0, 0.06, z);
  scene.add(dash);
}

function building(x, z) {
  const height = 8 + Math.random() * 18;
  const house = new THREE.Mesh(
    new THREE.BoxGeometry(4, height, 4),
    material([0xc6b59a, 0xb9c8d2, 0xd8d0bd][
      Math.floor(Math.random() * 3)
    ])
  );
  house.position.set(x, height / 2, z);
  house.castShadow = true;
  scene.add(house);
}

for (let z = 20; z > -550; z -= 22) {
  building(-12, z);
  building(12, z - 8);
}

const player = new THREE.Group();
scene.add(player);

let vehicle = 'bike';

function makeVehicle() {
  while (player.children.length) {
    player.remove(player.children[0]);
  }

  if (vehicle === 'car') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.7, 3),
      material(0xe53935)
    );
    body.position.y = 0.8;
    player.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.7, 1.4),
      material(0x172b40)
    );
    cabin.position.set(0, 1.4, -0.1);
    player.add(cabin);

    for (const x of [-0.9, 0.9]) {
      for (const z of [-1, 1]) {
        const wheel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 0.2, 16),
          material(0x111111)
        );
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(x, 0.35, z);
        player.add(wheel);
      }
    }
  } else {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.7, 1.8),
      material(0x08a9e8)
    );
    body.position.y = 0.8;
    player.add(body);

    for (const z of [-0.75, 0.75]) {
      const wheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.12, 8, 18),
        material(0x111111)
      );
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(0, 0.45, z);
      player.add(wheel);
    }

    const rider = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 12, 10),
      material(0xffc58b)
    );
    rider.position.set(0, 1.45, -0.1);
    player.add(rider);
  }
}

document.querySelector('#vehicle').onchange = e => {
  vehicle = e.target.value;
  makeVehicle();
};

makeVehicle();

const held = {
  gas: false,
  brake: false,
  left: false,
  right: false
};

function holdButton(id, key) {
  const button = document.getElementById(id);

  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    held[key] = true;
  });

  ['pointerup', 'pointerleave', 'pointercancel'].forEach(event => {
    button.addEventListener(event, () => held[key] = false);
  });
}

holdButton('gas', 'gas');
holdButton('brake', 'brake');
holdButton('left', 'left');
holdButton('right', 'right');

let speed = 0;
let accident = false;
let roadType = 'city';

document.querySelector('#road').onchange = e => {
  roadType = e.target.value;
  scene.fog.far = roadType === 'express' ? 280 : 180;
  document.querySelector('#status').textContent =
    roadType === 'express' ? 'Expressway' : 'City Road';
};

document.querySelector('#restart').onclick = () => {
  accident = false;
  speed = 0;
  player.position.set(0, 0, 0);
  player.rotation.set(0, 0, 0);
  document.querySelector('#accident').style.display = 'none';
  document.querySelector('#status').textContent = 'Ready to drive';
};

function animate() {
  requestAnimationFrame(animate);

  if (!accident) {
    if (held.gas) speed = Math.min(speed + 0.35, 160);
    else speed = Math.max(speed - 0.12, 0);

    if (held.brake) speed = Math.max(speed - 0.8, 0);

    if (held.left) player.position.x -= 0.09;
    if (held.right) player.position.x += 0.09;

    player.position.x = THREE.MathUtils.clamp(
      player.position.x, -9, 9
    );

    if (Math.abs(player.position.x) > 7.5 && speed > 35) {
      accident = true;
      speed = 0;
      document.querySelector('#accident').style.display = 'grid';
      document.querySelector('#status').textContent = 'Accident - stopped';
    }

    camera.position.x += (player.position.x * 0.35 - camera.position.x) * 0.04;
    camera.lookAt(player.position.x * 0.2, 1, -8);
  }

  document.querySelector('#speed').textContent =
    Math.round(speed) + ' km/h';

  renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
