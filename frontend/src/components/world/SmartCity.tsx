import { useMemo, useRef, useEffect, memo } from 'react';

import * as THREE from 'three';

import { useFrame } from '@react-three/fiber';

import { useDroneStore } from '../../store/useDroneStore';

import osmData from '../../assets/pune_osm_data.json';



// Center projection (Shivajinagar / Deccan Gymkhana area)

const CENTER_LAT = 18.5175;

const CENTER_LON = 73.8450;

const LAT_DIST = 111320.0;

const LON_DIST = 111320.0 * Math.cos(( CENTER_LAT * Math.PI / 180 ));



function latlonToMeters(lat: number, lon: number): [number, number] {

  const x = (lon - CENTER_LON) * LON_DIST;

  const z = -(lat - CENTER_LAT) * LAT_DIST;

  return [x, z];

}



interface BuildingData {

  position: [number, number, number];

  scale: [number, number, number];

  color: string;

  isNeon: boolean;

  levels: number;

}



interface RoadSegment {

  points: THREE.Vector3[];

  type: string;

  width: number;

}



interface RiverSegment {

  points: THREE.Vector3[];

}



export const SmartCity = memo(function SmartCity() {

  const { timeOfDay, setObstacles } = useDroneStore();

  

  // Load OSM JSON data

  useMemo(() => {

    return osmData;

  }, []);



  // Parse OSM elements into spatial features

  const parsedMap = useMemo(() => {

    if (!osmData || !osmData.elements) {

      return { buildings: [], roads: [], river: [], parks: [], trees: [] };

    }

    

    const elements = osmData.elements;

    

    // 1. Gather nodes

    const nodesMap = new Map<number, [number, number, number, number]>(); // id -> [x, z, lat, lon]

    for (const el of elements) {

      if (el.type === 'node') {

        const [x, z] = latlonToMeters(el.lat, el.lon);

        nodesMap.set(el.id, [x, z, el.lat, el.lon]);

      }

    }

    

    const buildings: BuildingData[] = [];

    const roads: RoadSegment[] = [];

    const river: RiverSegment[] = [];

    const parks: { points: [number, number][] }[] = [];

    const trees: [number, number, number][] = [];

    

    // 2. Parse ways and relations

    for (const el of elements) {

      if (el.type === 'way') {

        const tags = el.tags || {};

        const wayNodes = el.nodes || [];

        

        // Resolve nodes to coordinates

        const pts: [number, number][] = [];

        for (const nid of wayNodes) {

          const coords = nodesMap.get(nid);

          if (coords) {

            pts.push([coords[0], coords[1]]);

          }

        }

        

        if (pts.length < 2) continue;

        

        // A. Rivers / Waterways

        if (tags.natural === 'water' || tags.waterway === 'river' || tags.waterway === 'stream') {

          river.push({

            points: pts.map(p => new THREE.Vector3(p[0], 0.05, p[1]))

          });

        }

        

        // B. Highways (Roads)

        else if (tags.highway) {

          let width = 3;

          if (tags.highway === 'motorway' || tags.highway === 'trunk') width = 10;

          else if (tags.highway === 'primary') width = 8;

          else if (tags.highway === 'secondary') width = 6;

          else if (tags.highway === 'tertiary') width = 5;

          

          roads.push({

            points: pts.map(p => new THREE.Vector3(p[0], 0.02, p[1])),

            type: tags.highway,

            width

          });

        }

        

        // C. Buildings

        else if (tags.building) {

          // Calculate centroid & approximate size

          let sumX = 0, sumZ = 0;

          let minX = Infinity, maxX = -Infinity;

          let minZ = Infinity, maxZ = -Infinity;

          

          for (const p of pts) {

            sumX += p[0];

            sumZ += p[1];

            if (p[0] < minX) minX = p[0];

            if (p[0] > maxX) maxX = p[0];

            if (p[1] < minZ) minZ = p[1];

            if (p[1] > maxZ) maxZ = p[1];

          }

          

          const count = pts.length;

          const cx = sumX / count;

          const cz = sumZ / count;

          const w = Math.max(4, maxX - minX);

          const d = Math.max(4, maxZ - minZ);

          

          const levels = parseInt(tags['building:levels']) || Math.floor(Math.random() * 8) + 2;

          const height = levels * 3.5;

          

          // Leave takeoff clearing at (0,0)

          if (Math.abs(cx) < 25 && Math.abs(cz) < 25) continue;

          

          buildings.push({

            position: [cx, height / 2, cz],

            scale: [w, height, d],

            color: getBuildingColor(tags['building:amenity'] || tags.amenity, levels),

            isNeon: Math.random() > 0.85 || levels > 8,

            levels

          });

        }

        

        // D. Parks / Gardens

        else if (tags.leisure === 'park' || tags.landuse === 'grass' || tags.landuse === 'meadow') {

          parks.push({ points: pts });

          

          // Seed a few trees inside this park

          if (pts.length > 2) {

            // Find centroid

            let sx = 0, sz = 0;

            pts.forEach(p => { sx += p[0]; sz += p[1]; });

            const cx = sx / pts.length;

            const cz = sz / pts.length;

            

            trees.push([cx, 0, cz]);

            // Add a few scattered around

            for (let k = 0; k < 4; k++) {

              trees.push([cx + (Math.random() - 0.5) * 15, 0, cz + (Math.random() - 0.5) * 15]);

            }

          }

        }

      }

      

      // E. Tree Nodes

      else if (el.type === 'node' && el.tags && el.tags.natural === 'tree') {

        const coords = nodesMap.get(el.id);

        if (coords) {

          trees.push([coords[0], 0, coords[1]]);

        }

      }

    }

    

    // Fallbacks if OSM data is sparse or failed to parse

    if (buildings.length === 0) {

      generateMockTwin(buildings, roads, river, parks, trees);

    }

    

    return { buildings, roads, river, parks, trees };

  }, [osmData]);



  // Instanced Meshes references for performance

  const buildingMeshRef = useRef<THREE.InstancedMesh>(null);

  

  const treeMeshRef = useRef<THREE.InstancedMesh>(null);

  const leafMeshRef = useRef<THREE.InstancedMesh>(null);

  



  // Sync instances once loaded

  useEffect(() => {

    // 1. Setup Buildings & Windows

    if (buildingMeshRef.current && parsedMap.buildings.length > 0) {

      const dummy = new THREE.Object3D();

      const colorObj = new THREE.Color();

      

      parsedMap.buildings.forEach((b, i) => {

        dummy.position.set(...b.position);

        dummy.scale.set(...b.scale);

        dummy.updateMatrix();

        buildingMeshRef.current!.setMatrixAt(i, dummy.matrix);

        buildingMeshRef.current!.setColorAt(i, colorObj.set(b.color));

      });

      

      buildingMeshRef.current.instanceMatrix.needsUpdate = true;

      if (buildingMeshRef.current.instanceColor) {

        buildingMeshRef.current.instanceColor.needsUpdate = true;

      }

    }



    // 2. Setup Trees (Instanced Trunks and Foliage)

    if (treeMeshRef.current && leafMeshRef.current && parsedMap.trees.length > 0) {

      const trunkDummy = new THREE.Object3D();

      const leafDummy = new THREE.Object3D();

      

      parsedMap.trees.forEach((pos, i) => {

        const treeH = Math.random() * 2 + 2;

        

        // Trunk

        trunkDummy.position.set(pos[0], treeH / 2, pos[2]);

        trunkDummy.scale.set(0.2, treeH, 0.2);

        trunkDummy.updateMatrix();

        treeMeshRef.current!.setMatrixAt(i, trunkDummy.matrix);

        

        // Leaves

        leafDummy.position.set(pos[0], treeH, pos[2]);

        const leafSize = Math.random() * 0.8 + 1.2;

        leafDummy.scale.set(leafSize, leafSize, leafSize);

        leafDummy.updateMatrix();

        leafMeshRef.current!.setMatrixAt(i, leafDummy.matrix);

      });

      

      treeMeshRef.current.instanceMatrix.needsUpdate = true;

      leafMeshRef.current.instanceMatrix.needsUpdate = true;

    }

  }, [parsedMap]);



  // Dynamic Obstacles (Birds & Drones) spawning for physics & collision checking

  useEffect(() => {

    const list: any[] = [];

    

    // Spawn 15 dynamic obstacles

    // 10 Birds

    for (let i = 0; i < 10; i++) {

      list.push({

        id: i,

        class_name: 'BIRD',

        position: [

          (Math.random() - 0.5) * 300,

          Math.random() * 15 + 10,

          (Math.random() - 0.5) * 300

        ] as [number, number, number],

        size: [1.5, 0.4, 1.5] as [number, number, number],

        speed: Math.random() * 6 + 4, // 4-10 m/s

        direction: [Math.random() - 0.5, 0.05, Math.random() - 0.5] as [number, number, number]

      });

    }

    

    // 5 Other Drones (patrolling)

    for (let i = 0; i < 5; i++) {

      list.push({

        id: i + 10,

        class_name: 'OTHER_DRONE',

        position: [

          (Math.random() - 0.5) * 200,

          Math.random() * 10 + 15,

          (Math.random() - 0.5) * 200

        ] as [number, number, number],

        size: [2.0, 0.5, 2.0] as [number, number, number],

        speed: Math.random() * 4 + 5, // 5-9 m/s

        direction: [Math.random() - 0.5, 0, Math.random() - 0.5] as [number, number, number]

      });

    }

    

    setObstacles(list);

  }, [setObstacles]);



  // Dynamic Traffic and light emissions

  const carCount = 60;

  const carsRef = useRef<THREE.InstancedMesh>(null);

  

  const trafficPaths = useMemo(() => {

    // Collect road paths that have secondary or primary type

    const mainRoads = parsedMap.roads.filter(r => r.type === 'primary' || r.type === 'secondary' || r.type === 'trunk' || r.points.length > 3);

    const paths = mainRoads.map(r => r.points);

    if (paths.length === 0 && parsedMap.roads.length > 0) {

      paths.push(parsedMap.roads[0].points);

    }

    return paths;

  }, [parsedMap.roads]);



  const carsData = useMemo(() => {

    const list = [];

    for (let i = 0; i < carCount; i++) {

      // Pick a random road path

      const pathIdx = Math.floor(Math.random() * Math.max(1, trafficPaths.length));

      const points = trafficPaths[pathIdx] || [new THREE.Vector3(0,0,0), new THREE.Vector3(100,0,100)];

      

      list.push({

        points,

        segmentIdx: Math.floor(Math.random() * (points.length - 1)),

        progress: Math.random(),

        speed: Math.random() * 0.15 + 0.08,

        color: Math.random() > 0.6 ? '#38bdf8' : Math.random() > 0.5 ? '#f43f5e' : '#a855f7'

      });

    }

    return list;

  }, [trafficPaths]);



  // Animate cars along roads, water flow, and birds

  const riverMaterialRef = useRef<THREE.MeshStandardMaterial>(null);

  const birdGroupRef = useRef<THREE.Group>(null);

  

  useFrame((state, delta) => {

    // 1. Move cars

    if (carsRef.current && carsData.length > 0) {

      const dummy = new THREE.Object3D();

      const colorObj = new THREE.Color();

      

      carsData.forEach((car, i) => {

        car.progress += car.speed * delta;

        if (car.progress >= 1.0) {

          car.progress = 0;

          car.segmentIdx = (car.segmentIdx + 1) % (car.points.length - 1);

        }

        

        const ptStart = car.points[car.segmentIdx];

        const ptEnd = car.points[car.segmentIdx + 1];

        if (ptStart && ptEnd) {

          const pos = new THREE.Vector3().lerpVectors(ptStart, ptEnd, car.progress);

          dummy.position.copy(pos);

          dummy.position.y = 0.3; // slightly above road

          

          dummy.lookAt(ptEnd);

          dummy.scale.set(1.4, 0.8, 2.5); // Car dimension

          dummy.updateMatrix();

          

          carsRef.current!.setMatrixAt(i, dummy.matrix);

          

          // Headlight glow

          const isNight = timeOfDay < 6.0 || timeOfDay > 18.5;

          const carColor = isNight ? '#ffffff' : car.color;

          carsRef.current!.setColorAt(i, colorObj.set(carColor));

        }

      });

      

      carsRef.current.instanceMatrix.needsUpdate = true;

      if (carsRef.current.instanceColor) {

        carsRef.current.instanceColor.needsUpdate = true;

      }

    }

    

    // 2. Animate River coordinates flow

    if (riverMaterialRef.current) {

      // Drift normal offsets

      const speed = 0.05;

      if (riverMaterialRef.current.normalMap) {

        riverMaterialRef.current.normalMap.offset.x += speed * delta;

        riverMaterialRef.current.normalMap.offset.y += speed * delta * 0.5;

      }

    }

    

    // 3. Flap birds wings (visualized by oscillating scale of dynamic group)

    if (birdGroupRef.current) {

      birdGroupRef.current.children.forEach((bird, idx) => {

        const wing = bird.children[0];

        if (wing) {

          wing.rotation.z = Math.sin(state.clock.getElapsedTime() * 15 + idx) * 0.8;

        }

      });

    }

  });



  // Calculate environmental color adjustments based on Day/Night cycle

  const isNight = timeOfDay < 6.0 || timeOfDay > 19.0;

  const opacityLights = isNight ? 2.5 : 0.0;

  

  return (

    <group>

      {/* Ground plane representing Pune terrain */}

      <mesh 

        rotation={[-Math.PI / 2, 0, 0]} 

        receiveShadow

        onClick={(e) => {

          e.stopPropagation();

          window.dispatchEvent(new CustomEvent('ground-click', {

            detail: { x: e.point.x, z: e.point.z }

          }));

        }}

      >

        <planeGeometry args={[1200, 1200]} />

        <meshStandardMaterial 

          color={isNight ? "#080b18" : "#0f172a"} 

          roughness={0.85} 

          metalness={0.1} 

        />

      </mesh>

      

      {/* Tron Grid lines overlay */}

      <gridHelper 

        args={[1000, 100, isNight ? '#00e1ff' : '#475569', isNight ? '#161d36' : '#1e293b']} 

        position={[0, 0.005, 0]} 

      />



      {/* Buildings Instanced mesh */}

      <instancedMesh 

        ref={buildingMeshRef} 

        args={[null as any, null as any, parsedMap.buildings.length]} 

        castShadow 

        receiveShadow

      >

        <boxGeometry args={[1, 1, 1]} />

        <meshStandardMaterial 

          roughness={0.15} 

          metalness={0.8} 

          roughnessMap={null}

          emissive="#38bdf8"

          emissiveIntensity={isNight ? 0.35 : 0.01}

        />

      </instancedMesh>



      {/* Roads */}

      {parsedMap.roads.map((road, index) => (

        <group key={`road-${index}`}>

          <Line2D points={road.points} width={road.width} color="#1e293b" />

          {/* Glowing border at night */}

          {isNight && (

            <Line2D points={road.points} width={road.width + 0.15} color="#00f2ff" opacity={0.3} transparent />

          )}

        </group>

      ))}



      {/* Flowing Mula-Mutha River */}

      {parsedMap.river.map((riv, index) => (

        <Line2D 

          key={`river-${index}`} 

          points={riv.points} 

          width={28} 

          color="#0d9488" 

          roughness={0.05} 

          metalness={0.9}

        />

      ))}



      {/* Parks grounds */}

      {parsedMap.parks.map((pk, idx) => {

        // Draw flat polygon shapes for parks

        const shape = new THREE.Shape();

        if (pk.points.length > 0) {

          shape.moveTo(pk.points[0][0], pk.points[0][1]);

          for (let k = 1; k < pk.points.length; k++) {

            shape.lineTo(pk.points[k][0], pk.points[k][1]);

          }

        }

        return (

          <mesh 

            key={`park-${idx}`} 

            rotation={[-Math.PI / 2, 0, 0]} 

            position={[0, 0.01, 0]} 

            receiveShadow

          >

            <shapeGeometry args={[shape]} />

            <meshStandardMaterial 

              color={isNight ? "#064e3b" : "#14532d"} 

              roughness={0.9} 

            />

          </mesh>

        );

      })}



      {/* Instanced Trees */}

      <instancedMesh 

        ref={treeMeshRef} 

        args={[null as any, null as any, Math.max(1, parsedMap.trees.length)]}

      >

        <cylinderGeometry args={[1, 1, 1, 5]} />

        <meshStandardMaterial color="#78350f" roughness={0.9} />

      </instancedMesh>

      

      <instancedMesh 

        ref={leafMeshRef} 

        args={[null as any, null as any, Math.max(1, parsedMap.trees.length)]} 

        castShadow

      >

        <dodecahedronGeometry args={[1]} />

        <meshStandardMaterial color={isNight ? "#14532d" : "#166534"} roughness={0.8} />

      </instancedMesh>



      {/* Dynamic traffic cars */}

      <instancedMesh ref={carsRef} args={[null as any, null as any, carCount]}>

        <boxGeometry args={[1, 1, 1]} />

        <meshStandardMaterial roughness={0.1} metalness={0.9} />

      </instancedMesh>



      {/* No-Fly Zone glow cylinders */}

      <group>

        {/* Core Zone near Pune University */}

        <mesh position={[0, 100, 0]}>

          <cylinderGeometry args={[50, 50, 200, 32]} />

          <meshBasicMaterial 

            color="#ff0044" 

            transparent 

            opacity={isNight ? 0.08 : 0.04} 

            side={THREE.DoubleSide} 

            depthWrite={false}

          />

        </mesh>

        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI/2, 0, 0]}>

          <ringGeometry args={[48, 50, 64]} />

          <meshBasicMaterial color="#ff0044" side={THREE.DoubleSide} />

        </mesh>

      </group>

    </group>

  );

});


// Flat 2D Line generator in 3D space
function Line2D({ points, width, color, opacity = 1.0, transparent = false, roughness = 0.5, metalness = 0.1 }: any) {
  if (points.length < 2) return null;
  
  // Creates road segments as custom plane geometries connecting the path
  const segments = useMemo(() => {
    const geometries: THREE.BufferGeometry[] = [];
    
    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const length = dir.length();
      const angle = Math.atan2(dir.z, dir.x);
      
      const geom = new THREE.PlaneGeometry(length, width);
      geom.rotateX(-Math.PI / 2);
      geom.translate(length / 2, 0, 0);
      geom.rotateY(-angle);
      geom.translate(p1.x, p1.y, p1.z);
      
      geometries.push(geom);
    }
    
    if (geometries.length === 0) return null;
    return geometries;
  }, [points, width]);

  if (!segments) return null;

  return (
    <group>
      {segments.map((geom, idx) => (
        <mesh key={idx} geometry={geom} receiveShadow>
          <meshStandardMaterial 
            color={color} 
            roughness={roughness} 
            metalness={metalness}
            opacity={opacity}
            transparent={transparent}
          />
        </mesh>
      ))}
    </group>
  );
}

function getBuildingColor(amenity: string, levels: number): string {
  if (levels > 12) return '#1e1b4b'; // super tall skyskraper dark indigo
  if (amenity === 'university' || amenity === 'school') return '#311005'; // college rust brown
  if (amenity === 'hospital') return '#0f172a';
  if (Math.random() > 0.7) return '#020617';
  if (Math.random() > 0.5) return '#1e293b';
  return '#0f172a';
}

function generateMockTwin(buildings: any[], roads: any[], river: any[], parks: any[], trees: any[]) {
  // River
  const riverPts = [];
  for (let x = -300; x <= 300; x += 30) {
    riverPts.push(new THREE.Vector3(x, 0.05, 50 + Math.sin(x/50) * 20));
  }
  river.push({ points: riverPts });
  
  // Roads
  roads.push({
    points: [new THREE.Vector3(-400, 0.02, 0), new THREE.Vector3(400, 0.02, 0)],
    type: 'primary',
    width: 8
  });
  roads.push({
    points: [new THREE.Vector3(0, 0.02, -400), new THREE.Vector3(0, 0.02, 400)],
    type: 'primary',
    width: 8
  });
  
  // Outer roads
  for (let z = -200; z <= 200; z += 100) {
    if (z === 0) continue;
    roads.push({
      points: [new THREE.Vector3(-300, 0.02, z), new THREE.Vector3(300, 0.02, z)],
      type: 'secondary',
      width: 6
    });
  }

  // Buildings
  for (let x = -200; x <= 200; x += 30) {
    for (let z = -200; z <= 200; z += 30) {
      if (Math.abs(x) < 30 && Math.abs(z) < 30) continue; // clearing
      if (Math.abs(z - (50 + Math.sin(x/50) * 20)) < 35) continue; // river clearing
      
      const levels = Math.floor(Math.random() * 9) + 2;
      const height = levels * 3.5;
      
      buildings.push({
        position: [x + (Math.random()-0.5)*5, height/2, z + (Math.random()-0.5)*5],
        scale: [Math.random()*8+6, height, Math.random()*8+6],
        color: Math.random() > 0.8 ? '#1e1b4b' : '#0f172a',
        isNeon: Math.random() > 0.8,
        levels
      });
    }
  }

  // Parks & Trees
  parks.push({
    points: [[-150, -150], [-80, -150], [-80, -80], [-150, -80]]
  });
  for (let k = 0; k < 30; k++) {
    trees.push([-115 + (Math.random()-0.5)*60, 0, -115 + (Math.random()-0.5)*60]);
  }
}
