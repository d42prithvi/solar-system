
// Planetarium++ with moons, minimap, godrays, narration
import React, { Suspense, useRef, useState, useEffect, useMemo, useContext, createContext } from 'https://esm.sh/react@18.2.0';
import { createRoot } from 'https://esm.sh/react-dom@18.2.0/client';
import * as THREE from 'https://esm.sh/three@0.172.0';
import { Canvas, useFrame, useThree } from 'https://esm.sh/@react-three/fiber@8.17.7';
import { OrbitControls, Stars, Text, useTexture, Sky, Html } from 'https://esm.sh/@react-three/drei@9.121.3';
import { EffectComposer, Bloom, SSAO, DepthOfField, Vignette, GodRays } from 'https://esm.sh/@react-three/postprocessing@2.2.5';
import { easing } from 'https://esm.sh/maath@0.10.7/easing';

const DEG = Math.PI / 180;

// Planet & moon data (scaled)
const planets = [
  { name:'Mercury', size:0.38, distance:8,  orbitDuration:  8, rotationPeriod: 58, tilt:  0.03, color:'#b1a7a6',
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/mercury.jpg',
            normal:'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/mercury_normal.jpg' } },
  { name:'Venus',   size:0.95, distance:11, orbitDuration: 20, rotationPeriod:-243, tilt: 177.4, color:'#f2c078',
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/venus.jpg' } },
  { name:'Earth',   size:1.00, distance:14, orbitDuration: 30, rotationPeriod:  1, tilt: 23.4, color:'#6ea8fe',
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/earth.jpg',
            night:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/earth_night.jpg',
            normal:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/earth_normal.jpg',
            specular:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/earth_specular.jpg',
            clouds:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/earth_clouds.jpg' },
    moons: [
      { name:'Moon', size:0.27, distance:2.5, orbitDuration:3.0, maps:{ color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/moon.jpg' } }
    ]
  },
  { name:'Mars',    size:0.53, distance:17, orbitDuration: 57, rotationPeriod: 1.03, tilt: 25.2, color:'#e67e22',
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/mars.jpg',
            normal:'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/mars_1k_normal.jpg' },
    moons: [
      { name:'Phobos', size:0.1, distance:1.6, orbitDuration:1.2, maps:{ color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/phobos.jpg' } },
      { name:'Deimos', size:0.06, distance:2.3, orbitDuration:2.0, maps:{ color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/deimos.jpg' } }
    ]
  },
  { name:'Jupiter', size:11.2, distance:22, orbitDuration:360, rotationPeriod:0.41, tilt: 3.1, color:'#d7b084',
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/jupiter.jpg' },
    moons: [
      { name:'Io', size:0.29, distance:13, orbitDuration:6, maps:{ color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/io.jpg' } },
      { name:'Europa', size:0.25, distance:16, orbitDuration:8, maps:{ color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/europa.jpg' } },
      { name:'Ganymede', size:0.41, distance:19, orbitDuration:12, maps:{ color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/ganymede.jpg' } },
      { name:'Callisto', size:0.38, distance:23, orbitDuration:16, maps:{ color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/callisto.jpg' } },
    ]
  },
  { name:'Saturn',  size: 9.5, distance:28, orbitDuration:900, rotationPeriod:0.45, tilt:26.7, color:'#ecd9a3',
    rings:true,
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/saturn.jpg',
            ring:'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/saturnringcolor.jpg',
            ringAlpha:'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/planets/saturnringpattern.gif' }
  },
  { name:'Uranus',  size: 4.0, distance:34, orbitDuration:1800, rotationPeriod:-0.72, tilt:97.8, color:'#9ad9e8',
    rings:true,
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/uranus.jpg' } },
  { name:'Neptune', size: 3.9, distance:40, orbitDuration:3500, rotationPeriod:0.67, tilt:28.3, color:'#6aa6ff',
    maps: { color:'https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/neptune.jpg' } },
  { name:'Pluto', size:0.18, distance:46, orbitDuration:5200, rotationPeriod:-6.4, tilt:122.5, color:'#d2c7c2',
    maps: { color:'https://raw.githubusercontent.com/TheAustrianBrick/threejs-solar-system-textures/master/pluto_b.jpg' } }
];

// Contexts
const SettingsContext = createContext(null);
const SettingsUpdate = createContext(null);
const useSettings = () => useContext(SettingsContext);
const useSetSettings = () => useContext(SettingsUpdate);

// Atmosphere
function Atmosphere({ radius = 1.02, color = '#87cefa' }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { color: { value: new THREE.Color(color) } },
    vertexShader: `varying vec3 vNormal; void main(){ vNormal = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vNormal; uniform vec3 color; void main(){ float i = pow(1.0 - abs(vNormal.z), 3.0); gl_FragColor = vec4(color, i * 0.6); }`
  }), [color]);
  return <mesh><sphereGeometry args={[radius,64,64]} /><primitive object={mat} attach="material" /></mesh>;
}

// Sun with ref for GodRays
const SunRefContext = createContext(null);
function Sun() {
  const tex = useTexture('https://raw.githubusercontent.com/pmndrs/drei-assets/master/textures/planets/sun.jpg');
  const core = useRef();
  return (
    <group>
      <mesh ref={core}>
        <sphereGeometry args={[4.8, 128, 128]} />
        <meshStandardMaterial map={tex} emissive={'#ffbb66'} emissiveIntensity={1.7} metalness={0.1} roughness={0.7} />
      </mesh>
      <mesh>
        <sphereGeometry args={[6.2, 32, 32]} />
        <meshBasicMaterial color={'#ffaa44'} transparent opacity={0.06} />
      </mesh>
      <SunRefContext.Provider value={core}>{/* children composer will read this */}</SunRefContext.Provider>
    </group>
  );
}

// Earth layers
function EarthLayer({ maps, radius }) {
  const color = useTexture(maps.color);
  const normal = maps.normal ? useTexture(maps.normal) : null;
  const specular = maps.specular ? useTexture(maps.specular) : null;
  return (
    <mesh>
      <sphereGeometry args={[radius, 128, 128]} />
      <meshStandardMaterial map={color} normalMap={normal || null} roughnessMap={specular || null} metalness={0.0} roughness={1.0} />
    </mesh>
  );
}
function EarthClouds({ url, radius }) {
  const clouds = useTexture(url);
  const ref = useRef();
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 0.02; });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[radius * 1.02, 64, 64]} />
      <meshStandardMaterial map={clouds} transparent opacity={0.5} depthWrite={false} />
    </mesh>
  );
}

// Moon (generic)
function Moon({ data }) {
  const ref = useRef();
  const tex = data.maps?.color ? useTexture(data.maps.color) : null;
  const angle = useRef(Math.random() * Math.PI * 2);
  const { timeMultiplier } = useSettings();
  useFrame((_, d) => {
    const dt = d * timeMultiplier;
    angle.current += dt * (2 * Math.PI / Math.max(0.0001, data.orbitDuration));
    const x = data.distance * Math.cos(angle.current);
    const z = data.distance * Math.sin(angle.current);
    ref.current.position.set(x, 0, z);
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[data.size, 32, 32]} />
      <meshStandardMaterial map={tex || null} metalness={0.1} roughness={0.9} />
    </mesh>
  );
}

// Planet
function Planet({ data, onSelect, registerRef }) {
  const { timeMultiplier, labels } = useSettings();
  const group = useRef();
  const body = useRef();
  const angle = useRef(Math.random() * Math.PI * 2);
  const mapColor = data.maps?.color ? useTexture(data.maps.color) : null;
  const mapNormal = data.maps?.normal ? useTexture(data.maps.normal) : null;

  useEffect(() => { if (group.current) group.current.rotation.z = (data.tilt || 0) * DEG; }, [data.tilt]);
  useEffect(() => { if (registerRef) registerRef(data.name, group); }, [registerRef]);

  useFrame((_, delta) => {
    const dt = delta * timeMultiplier;
    angle.current += dt * (2 * Math.PI / Math.max(0.0001, data.orbitDuration));
    const x = data.distance * Math.cos(angle.current);
    const z = data.distance * Math.sin(angle.current);
    group.current.position.set(x, 0, z);
    if (body.current) body.current.rotation.y += dt * (2 * Math.PI / Math.abs(data.rotationPeriod || 1));
  });

  const isEarth = data.name === 'Earth';

  return (
    <group>
      {/* orbit ring */}
      <mesh rotation={[-Math.PI/2, 0, 0]}>
        <ringGeometry args={[data.distance-0.01, data.distance+0.01, 256]} />
        <meshBasicMaterial color={data.color || 'white'} transparent opacity={0.22} />
      </mesh>

      <group ref={group} onClick={(e) => { e.stopPropagation(); onSelect(data, group.current.position, data.size); }}>
        {/* body */}
        {isEarth ? (
          <group>
            <group ref={body}>
              <EarthLayer maps={data.maps} radius={data.size} />
              <Atmosphere radius={data.size*1.03} color="#78b7ff" />
            </group>
            {data.maps?.clouds && <EarthClouds url={data.maps.clouds} radius={data.size} />}
          </group>
        ) : (
          <mesh ref={body} castShadow receiveShadow>
            <sphereGeometry args={[data.size, 64, 64]} />
            <meshStandardMaterial map={mapColor || null} normalMap={mapNormal || null} metalness={0.2} roughness={0.9} />
          </mesh>
        )}

        {/* rings */}
        {data.rings && (
          <group rotation={[-Math.PI/2, 0, 0]}>
            <mesh>
              <ringGeometry args={[data.size*1.6, data.size*2.6, 256]} />
              <meshStandardMaterial color={'#d9cdb6'} transparent opacity={0.6} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )}

        {/* moons */}
        {data.moons && data.moons.map(m => <Moon key={m.name} data={m} />)}

        {/* label */}
        {labels && (
          <Text fontSize={Math.max(0.5, data.size * 0.45)} color="white" anchorX="center" anchorY="bottom" position={[0, data.size*1.4, 0]}>
            {data.name}
          </Text>
        )}
      </group>
    </group>
  );
}

// Asteroid Belt
function AsteroidBelt() {
  const { showAsteroids } = useSettings();
  const inst = useRef();
  const count = 3200;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const colors = useMemo(() => new Float32Array(count * 3), [count]);

  useEffect(() => {
    if (!inst.current || !showAsteroids) return;
    for (let i = 0; i < count; i++) {
      const radius = 24 + Math.random() * 6;
      const angle = Math.random() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const y = (Math.random() - 0.5) * 0.4;
      const z = Math.sin(angle) * radius;
      dummy.position.set(x, y, z);
      dummy.rotation.set(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI);
      const s = Math.random() * 0.09 + 0.015;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      inst.current.setMatrixAt(i, dummy.matrix);
      const c = new THREE.Color().setHSL(0, 0, 0.38 + Math.random() * 0.15);
      colors[i*3+0] = c.r; colors[i*3+1] = c.g; colors[i*3+2] = c.b;
    }
    inst.current.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    inst.current.instanceMatrix.needsUpdate = true;
  }, [showAsteroids]);

  if (!showAsteroids) return null;
  return (
    <instancedMesh ref={inst} args={[null, null, count]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial vertexColors metalness={0.1} roughness={0.9} color={'#8c8c8c'} />
    </instancedMesh>
  );
}

// Comet
function Comet({ a=60, b=20, period=80 }) {
  const head = useRef(); const tail = useRef();
  useFrame(({ clock }) => {
    const t = (clock.getElapsedTime() % period) / period * Math.PI * 2;
    const r = (a*b)/Math.sqrt((b*Math.cos(t))**2 + (a*Math.sin(t))**2);
    const x = r * Math.cos(t) - 50; const z = r * Math.sin(t);
    head.current.position.set(x, 0, z);
    tail.current.position.lerp(head.current.position, 0.1);
    tail.current.lookAt(head.current.position);
  });
  return (
    <group>
      <mesh ref={head}><sphereGeometry args={[0.25, 16, 16]} /><meshStandardMaterial color={'white'} emissive={'white'} emissiveIntensity={2} /></mesh>
      <mesh ref={tail}><coneGeometry args={[0.12, 1.8, 12]} /><meshBasicMaterial color={'white'} transparent opacity={0.4} /></mesh>
    </group>
  );
}

// Fly-to
function useFlyTo() {
  const { camera, controls } = useThree();
  return (target, distance = 6) => {
    const dir = new THREE.Vector3().subVectors(camera.position, target).normalize();
    const dest = target.clone().add(dir.multiplyScalar(distance));
    const look = target.clone();
    let t = 0; const duration = 1.2;
    function animate() {
      t += 1/60;
      easing.damp3(camera.position, dest, 1.8, 1/60);
      if (controls) { controls.target.lerp(look, 0.15); controls.update(); }
      if (t < duration) requestAnimationFrame(animate);
    }
    animate();
  }
}

// HUD
function HUD({ onStartTour, onStopTour, touring }) {
  const s = useSettings(); const set = useSetSettings();
  return (
    <div className="hud">
      <h3>Planetarium Controls</h3>
      <p>Orbit: drag • Pan: right-drag • Zoom: scroll • <span className="pill">F</span> focus</p>
      <div className="row">
        <span>Time speed</span>
        <input type="range" min="0.1" max="30" step="0.1" value={s.timeMultiplier}
          onChange={e => set(v => ({ ...v, timeMultiplier: parseFloat(e.target.value) }))} />
        <span className="pill">{s.timeMultiplier.toFixed(1)}×</span>
      </div>
      <div className="row">
        <label><input type="checkbox" checked={s.showAsteroids}
          onChange={e => set(v => ({ ...v, showAsteroids: e.target.checked }))} /> Asteroid belt</label>
        <label><input type="checkbox" checked={s.labels}
          onChange={e => set(v => ({ ...v, labels: e.target.checked }))} /> Labels</label>
        <label><input type="checkbox" checked={s.audio}
          onChange={e => set(v => ({ ...v, audio: e.target.checked }))} /> Narration</label>
      </div>
      <div className="row">
        {!touring
          ? <button className="btn" onClick={onStartTour}>Start Cinematic Tour</button>
          : <button className="btn" onClick={onStopTour}>Stop Tour</button>
        }
        <button className="btn" onClick={() => set(v => ({ ...v, focus: 'Sun' }))}>Center Sun</button>
      </div>
      <p style={{marginTop:10}}>Click any planet for a close-up. Great for kids—guided narration explains each stop.</p>
    </div>
  );
}

// Modal
function PlanetModal({ planet, onClose }) {
  if (!planet) return null;
  return (
    <div className="modal">
      <h2>{planet.name}</h2>
      {'tilt' in planet && <p><strong>Axial tilt:</strong> {planet.tilt}&deg;</p>}
      {'rotationPeriod' in planet && <p><strong>Rotation period:</strong> {planet.rotationPeriod} Earth days</p>}
      {'orbitDuration' in planet && <p><strong>Sim orbit duration:</strong> {planet.orbitDuration}s</p>}
      <p style={{marginTop:8}}>Textures from NASA / pmndrs assets. Distances and sizes are scaled for clarity.</p>
      <div style="display:flex; gap:8px; margin-top:10px">
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

// Narrator
function Narrator({ line }) {
  const { audio } = useSettings();
  useEffect(() => {
    if (!audio || !line || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(line);
    u.rate = 1.03; u.pitch = 1.0;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    return () => speechSynthesis.cancel();
  }, [line, audio]);
  return null;
}

// Spaceship free-fly
function Spaceship() {
  const ref = useRef(); const vel = useRef(new THREE.Vector3()); const keys = useRef({});
  const { camera } = useThree(); const speedBase = 10;
  useEffect(() => { const d=e=>keys.current[e.code]=true, u=e=>keys.current[e.code]=false;
    window.addEventListener('keydown', d); window.addEventListener('keyup', u);
    return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, []);
  useFrame((_, dt) => {
    const speed = (keys.current['ShiftLeft'] ? 3 : 1) * speedBase;
    const dir = new THREE.Vector3();
    if (keys.current['KeyW']) dir.z -= 1;
    if (keys.current['KeyS']) dir.z += 1;
    if (keys.current['KeyA']) dir.x -= 1;
    if (keys.current['KeyD']) dir.x += 1;
    if (keys.current['Space']) dir.y += 1;
    if (keys.current['ControlLeft']) dir.y -= 1;
    dir.normalize().multiplyScalar(speed * dt); vel.current.lerp(dir, 0.3);
    ref.current.position.add(vel.current);
    const desired = ref.current.position.clone().add(new THREE.Vector3(0, 2, 6));
    easing.damp3(camera.position, desired, 2.0, dt); camera.lookAt(ref.current.position);
  });
  return <mesh ref={ref} position={[0,0,10]}><coneGeometry args={[0.2,0.8,12]} /><meshStandardMaterial color={'#8ab4ff'} metalness={0.8} roughness={0.2} /></mesh>;
}

// Minimap (2D canvas)
function Minimap({ refs }) {
  useFrame(() => {
    const cvs = document.getElementById('minimapCanvas'); if (!cvs) return;
    const ctx = cvs.getContext('2d'); const W = cvs.width, H = cvs.height;
    ctx.clearRect(0,0,W,H);
    // draw background grid
    ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1;
    // scale: 1 unit -> 2 px
    const S = 2.5; const cx = W/2, cz = H/2;
    // orbits
    ctx.beginPath();
    for (let r of [8,11,14,17,22,28,34,40,46]) {
      ctx.moveTo(cx+r*S, cz);
      ctx.arc(cx, cz, r*S, 0, Math.PI*2);
    }
    ctx.stroke();
    // Sun
    ctx.fillStyle = '#ffb74d'; ctx.beginPath(); ctx.arc(cx, cz, 6, 0, Math.PI*2); ctx.fill();
    // Planets
    for (let [name, ref] of Object.entries(refs.current)) {
      if (!ref.current) continue;
      const p = ref.current.position; const x = cx + p.x * S; const z = cz + p.z * S;
      ctx.fillStyle = '#e7ecf3'; ctx.beginPath(); ctx.arc(x, z, 3, 0, Math.PI*2); ctx.fill();
    }
  });
  return null;
}

// App
function App() {
  const [selected, setSelected] = useState(null);
  const [touring, setTouring] = useState(false);
  const [narration, setNarration] = useState('');
  const [settings, setSettings] = useState({ timeMultiplier:1, showAsteroids:true, labels:true, audio:true });
  const planetRefs = useRef({}); // for minimap

  const flyTo = useFlyTo();
  useEffect(() => {
    const onKey = (e) => { if (e.key.toLowerCase() === 'f' && selected?.__pos) flyTo(selected.__pos, Math.max(6, selected.size*2.2)); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const registerRef = (name, ref) => { planetRefs.current[name] = ref; };

  const onSelect = (p, pos, size) => {
    const withPos = { ...p, __pos: pos.clone(), size }; setSelected(withPos);
    flyTo(pos, Math.max(6, size*2.2));
    setNarration(`${p.name}. Tilt ${p.tilt || 0} degrees. Rotation ${p.rotationPeriod || 0} Earth days. Let's take a closer look!`);
  };

  const startTour = async () => {
    setTouring(true);
    const seq = ['Sun', ...planets.map(p => p.name)];
    for (let name of seq) {
      if (!touring) break;
      if (name === 'Sun') {
        flyTo(new THREE.Vector3(0,0,0), 12);
        setNarration('Welcome to our Solar System! This bright star is the Sun. Hold on—we are starting our journey.');
        await new Promise(r => setTimeout(r, 5000)); continue;
      }
      const p = planets.find(x => x.name === name); if (!p) continue;
      const pos = new THREE.Vector3(p.distance, 0, 0);
      flyTo(pos, Math.max(7, p.size * 2.3));
      setSelected({ ...p, __pos: pos, size: p.size });
      const fun = p.name==='Jupiter' ? 'It is so big that more than 1,000 Earths could fit inside!' :
                  p.name==='Saturn' ? 'Those rings are made of ice and rock. They are huge and beautiful.' :
                  p.name==='Earth' ? 'Our home world! Notice the clouds and the thin blue atmosphere.' :
                  p.name==='Mars' ? 'The Red Planet. Some robots live here—no humans yet!' : '';
      setNarration(`${p.name}. Axial tilt ${p.tilt}°. One day here equals about ${p.rotationPeriod} Earth days. ${fun}`);
      await new Promise(r => setTimeout(r, Math.min(6500, 3500 + p.size * 220)));
      if (!touring) break;
    }
    setTouring(false);
    setNarration('Tour complete. You can click on any planet and fly around!');
  };

  const stopTour = () => { setTouring(false); setNarration('Tour stopped.'); };

  return (
    <SettingsContext.Provider value={settings}>
      <SettingsUpdate.Provider value={setSettings}>
        <HUD onStartTour={() => { if (!touring) { setTouring(true); startTour(); } }} onStopTour={stopTour} touring={touring} />
        <PlanetModal planet={selected} onClose={() => setSelected(null)} />
        <Narrator line={narration} />
        <Canvas shadows camera={{ position:[0, 18, 46], fov: 60 }} dpr={[1, 2]}>
          <Suspense fallback={<Html center><div class="pill">Loading planetarium…</div></Html>}>
            <Sky sunPosition={[100,20,100]} turbidity={8} />
            <ambientLight intensity={0.45} />
            <directionalLight position={[10, 8, 5]} intensity={1.9} castShadow shadow-mapSize={[2048,2048]} />
            <Stars radius={260} depth={120} count={16000} factor={3.0} fade />
            <Sun />
            <group>{planets.map(p => <Planet key={p.name} data={p} onSelect={onSelect} registerRef={registerRef} />)}</group>
            {settings.showAsteroids && <AsteroidBelt />}
            <Comet />
            <Minimap refs={planetRefs} />
            <Spaceship />
            <OrbitControls makeDefault maxDistance={360} minDistance={3} />
            <EffectComposer multisampling={4}>
              <Bloom intensity={0.75} luminanceThreshold={0.18} luminanceSmoothing={0.55} />
              <SSAO samples={11} radius={0.2} intensity={1.0} />
              <DepthOfField focusDistance={0.02} focalLength={0.02} bokehScale={2.0} />
              <Vignette eskil={false} offset={0.2} darkness={0.7} />
              {/* GodRays approximated to sun core position (center). Some implementations require a reference; here the sun at origin works visually */}
              <GodRays sunPosition={[0,0,0]} />
            </EffectComposer>
          </Suspense>
        </Canvas>
        <div className="fps" id="fps"></div>
      </SettingsUpdate.Provider>
    </SettingsContext.Provider>
  );
}

// FPS meter
(function fpsMeter(){
  let last=performance.now(), frames=0;
  function loop(){
    const now=performance.now(); frames++;
    if (now-last>=1000) { const el=document.getElementById('fps'); if (el) el.textContent = frames + " fps"; frames=0; last=now; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();

createRoot(document.getElementById('root')).render(<App />);
