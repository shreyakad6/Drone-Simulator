import { Sky, Environment, CameraControls, Line, Bvh } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { useDroneStore } from '../../store/useDroneStore';
import { SmartCity } from './SmartCity';
import { Drone } from '../drone/Drone';
import { WeatherEffects } from './WeatherEffects';
import { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';

export function Scene() {
  const { 
    weather, 
    timeOfDay, 
    status, 
        startCoords, 
    destCoords, 
    waypoints, 
    currentPath, 
    selectedRouteType 
  } = useDroneStore();
  const cameraControlsRef = useRef<CameraControls>(null);

  // Initialize camera position on first load
  useEffect(() => {
    if (status === 'IDLE' && cameraControlsRef.current) {
      cameraControlsRef.current.setLookAt(80, 60, 100, 0, 0, 0, true);
    }
  }, [status]);

  // Adjust environment lighting based on time of day (0.0 to 24.0 hours)
  const envLighting = useMemo(() => {
    // 0-6: Night, 6-8: Sunrise, 8-17: Day, 17-19: Sunset, 19-24: Night
    let ambientIntensity = 0.15;
    let dirIntensity = 0.1;
    let sunPos: [number, number, number] = [0, -10, 0];
    let skyColor = "#02020a";
    let preset: "night" | "sunset" | "park" | "city" = "night";
    
    if (timeOfDay >= 6.0 && timeOfDay < 8.0) {
      // Sunrise transition
      const progress = (timeOfDay - 6.0) / 2.0;
      ambientIntensity = 0.15 + progress * 0.35;
      dirIntensity = 0.1 + progress * 0.7;
      sunPos = [100 * progress, 15 * progress, 50];
      skyColor = "#fdba74";
      preset = "sunset";
    } else if (timeOfDay >= 8.0 && timeOfDay < 17.0) {
      // Full Day
      ambientIntensity = 0.5;
      dirIntensity = 1.6;
      sunPos = [100, 80, 50];
      skyColor = "#0ea5e9";
      preset = "city";
    } else if (timeOfDay >= 17.0 && timeOfDay < 19.0) {
      // Sunset transition
      const progress = (timeOfDay - 17.0) / 2.0;
      ambientIntensity = 0.5 - progress * 0.35;
      dirIntensity = 1.6 - progress * 1.5;
      sunPos = [100 * (1 - progress), 80 * (1 - progress), -50];
      skyColor = "#ea580c";
      preset = "sunset";
    } else {
      // Night
      ambientIntensity = 0.15;
      dirIntensity = 0.05;
      sunPos = [0, -50, 0];
      skyColor = "#020617";
      preset = "night";
    }
    
    // Weather lighting attenuation
    if (weather === 'RAIN' || weather === 'FOG') {
      ambientIntensity *= 0.7;
      dirIntensity *= 0.3;
    }
    
    return { ambientIntensity, dirIntensity, sunPos, skyColor, preset };
  }, [timeOfDay, weather]);

  // Adjust fog density based on weather
  const fogColor = envLighting.preset === 'night' ? '#040612' : '#cbd5e1';
  const fogDensity = weather === 'FOG' ? 0.015 : weather === 'RAIN' ? 0.005 : 0.0005;

  return (
    <>
      <color attach="background" args={[envLighting.skyColor]} />
      
      {/* Three.js Fog */}
      <fogExp2 attach="fog" args={[fogColor, fogDensity]} />
      
      {/* Lighting Setup */}
      <ambientLight intensity={envLighting.ambientIntensity} />
      
      <directionalLight 
        castShadow 
        position={envLighting.sunPos} 
        intensity={envLighting.dirIntensity} 
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-200}
        shadow-camera-right={200}
        shadow-camera-top={200}
        shadow-camera-bottom={-200}
        color={envLighting.preset === 'sunset' ? '#f59e0b' : '#ffffff'}
      />
      
      {/* Environmental Reflections Preset */}
      <Environment preset={envLighting.preset} />
      
      {/* Procedural sky elements */}
      {envLighting.preset !== 'night' && (
        <Sky 
          sunPosition={envLighting.sunPos} 
          turbidity={weather === 'FOG' ? 8 : 1} 
          rayleigh={weather === 'RAIN' ? 3 : 0.6} 
        />
      )}
      
      <Bvh firstHitOnly>
        {/* Pune 3D Twin */}
        <SmartCity />
        
        {/* Falling Rain/Snow Particles */}
        <WeatherEffects />
      </Bvh>

      {/* Flight Planning Overlays */}
      {startCoords && (
        <group position={startCoords}>
          <mesh position={[0, 2.0, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.5, 1.5, 4]} />
            <meshBasicMaterial color="#10b981" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI/2, 0, 0]}>
            <ringGeometry args={[1.4, 1.6, 32]} />
            <meshBasicMaterial color="#10b981" side={THREE.DoubleSide} />
          </mesh>
          <pointLight color="#10b981" intensity={3} distance={10} position={[0, 1.5, 0]} />
        </group>
      )}

      {destCoords && (
        <group position={destCoords}>
          <mesh position={[0, 2.0, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.5, 1.5, 4]} />
            <meshBasicMaterial color="#ef4444" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI/2, 0, 0]}>
            <ringGeometry args={[1.4, 1.6, 32]} />
            <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} />
          </mesh>
          <pointLight color="#ef4444" intensity={3} distance={10} position={[0, 1.5, 0]} />
        </group>
      )}

      {waypoints.map((wp, i) => (
        <group key={`wp-marker-${i}`} position={wp}>
          <mesh>
            <sphereGeometry args={[0.4, 8, 8]} />
            <meshBasicMaterial color="#f97316" toneMapped={false} />
          </mesh>
          <pointLight color="#f97316" intensity={1.5} distance={5} />
        </group>
      ))}

      {currentPath.length > 0 && (
        <Line
          points={currentPath.map(p => new THREE.Vector3(...p))}
          color={
            selectedRouteType === 'SAFEST' 
              ? '#10b981' 
              : selectedRouteType === 'FASTEST' 
              ? '#0ea5e9' 
              : '#f97316'
          }
          lineWidth={4}
          dashed={status === 'PLANNING' || status === 'IDLE'}
          dashSize={3}
          gapSize={1.5}
        />
      )}

      {/* Autonomous Flying Drone */}
      <Drone />
      
      {/* Post Processing Bloom & Vignette for cinematic AAA realism */}
      <EffectComposer>
        <Bloom luminanceThreshold={0.9} mipmapBlur intensity={1.2} />
        <Vignette eskil={false} offset={0.12} darkness={1.0} />
      </EffectComposer>
      
      {/* Camera Controls system */}
      <CameraControls 
        ref={cameraControlsRef} 
        makeDefault 
        minDistance={5} 
        maxDistance={400} 
      />
    </>
  );
}
