import { useRef, useMemo, memo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useDroneStore } from '../../store/useDroneStore';

export const WeatherEffects = memo(function WeatherEffects() {
  const { weather, wind } = useDroneStore();
  const pointsRef = useRef<THREE.Points>(null);

  const particleCount = 1000;

  // Initial random positions for rain/snow particles
  const [positions] = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const vel = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      // Spawn particles in a cylinder/box area around center (0,0) above ground
      pos[i * 3] = (Math.random() - 0.5) * 400; // X
      pos[i * 3 + 1] = Math.random() * 80 + 5;  // Y (height)
      pos[i * 3 + 2] = (Math.random() - 0.5) * 400; // Z
      
      // Vertical speeds: Rain falls faster than Snow
      vel[i * 3 + 1] = -np_random_fall_speed(weather);
    }
    return [pos, vel];
  }, [weather]);

  function np_random_fall_speed(w: string) {
    if (w === 'RAIN') return Math.random() * 15 + 20; // 20 - 35 m/s
    if (w === 'SNOW') return Math.random() * 2 + 3;    // 3 - 5 m/s
    return 0.0;
  }

  useFrame((_state, delta) => {
    if (!pointsRef.current || weather === 'CLEAR') return;

    const geo = pointsRef.current.geometry;
    const posAttr = geo.attributes.position;
    
    // Wind drift calculations
    // Convert wind angle (degrees) to radian vectors
    const windAngleRad = (wind.direction * Math.PI) / 180;
    const driftX = Math.cos(windAngleRad) * wind.speed * delta;
    const driftZ = Math.sin(windAngleRad) * wind.speed * delta;
    
    const count = posAttr.count;
    
    for (let i = 0; i < count; i++) {
      let x = posAttr.getX(i);
      let y = posAttr.getY(i);
      let z = posAttr.getZ(i);

      // Speed configuration
      const fallSpeed = weather === 'RAIN' ? 40 : 8;
      
      y -= fallSpeed * delta;
      x += driftX;
      z += driftZ;

      // Reset when particle hits the ground
      if (y < 0.1) {
        y = Math.random() * 80 + 10;
        x = (Math.random() - 0.5) * 400;
        z = (Math.random() - 0.5) * 400;
      }

      posAttr.setXYZ(i, x, y, z);
    }
    
    posAttr.needsUpdate = true;
  });

  if (weather === 'CLEAR' || weather === 'FOG') return null;

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[positions, 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        color={weather === 'RAIN' ? '#7dd3fc' : '#ffffff'}
        size={weather === 'RAIN' ? 0.15 : 0.4}
        transparent
        opacity={weather === 'RAIN' ? 0.4 : 0.8}
        depthWrite={false}
      />
    </points>
  );
});
