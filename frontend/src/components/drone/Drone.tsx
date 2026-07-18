import { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useKeyboardControls } from '@react-three/drei';
import * as THREE from 'three';
import { useDroneStore } from '../../store/useDroneStore';

export function Drone() {
  const CENTER_LAT = 18.5175;
  const CENTER_LON = 73.8450;
  const LAT_DIST = 111132.0;
  const LON_DIST = 105000.0;

  const groupRef = useRef<THREE.Group>(null);
  const gimbalRef = useRef<THREE.Group>(null);
  
  const propsRef = [
    useRef<THREE.Mesh>(null),
    useRef<THREE.Mesh>(null),
    useRef<THREE.Mesh>(null),
    useRef<THREE.Mesh>(null)
  ];
  
  const gearLeftRef = useRef<THREE.Group>(null);
  const gearRightRef = useRef<THREE.Group>(null);

  const { 
    status, 
    currentPath, 
    updateTelemetry, 
    setStatus, 
    cameraMode,
    wind,
    weather,
    obstacles,
    setYoloDetections,
    addAiLog,
    incrementFlightDuration,
    recordTelemetryLog,
    hitlState
  } = useDroneStore();
  
  const [, getKeys] = useKeyboardControls();

  // Dynamic physics states
  const position = useRef(new THREE.Vector3(0, 0.5, 0));
  const velocity = useRef(new THREE.Vector3(0, 0, 0));
  const currentRotation = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const targetRotation = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  
  // Mission tracking
  const pathIndex = useRef(0);
  const totalDistanceFlown = useRef(0);
  
  // Landing gear animation angles (radians)
  // Folded up: -Math.PI / 2, Extended down: 0
  const gearAngle = useRef(0);

  // Periodic YOLO detection timer
  const lastYoloTime = useRef(0);

  // Evasions
  const evasionOffset = useRef(new THREE.Vector3(0, 0, 0));
  const isEvading = useRef(false);
  const currentEvasionTarget = useRef<THREE.Vector3 | null>(null);

  // Reset drone position on IDLE
  useEffect(() => {
    if (status === 'IDLE') {
      position.current.set(0, 0.5, 0);
      velocity.current.set(0, 0, 0);
      currentRotation.current.set(0, 0, 0);
      targetRotation.current.set(0, 0, 0);
      pathIndex.current = 0;
      totalDistanceFlown.current = 0;
      gearAngle.current = 0;
      isEvading.current = false;
      evasionOffset.current.set(0, 0, 0);
      if (groupRef.current) {
        groupRef.current.position.set(0, 0.5, 0);
        groupRef.current.rotation.set(0, 0, 0);
      }
    }
  }, [status]);

  // Start takeoff trigger
  useEffect(() => {
    if (status === 'TAKEOFF') {
      addAiLog("Drone systems online. Initiating auto-takeoff sequence...");
      addAiLog("Spinning up brushless motors to 6500 RPM.");
      addAiLog("Unlocking landing gear clamps.");
    }
  }, [status]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    
    const time = state.clock.getElapsedTime();

    // 1. Animate Propellers
    let targetRpm = 0;
    if (status === 'TAKEOFF') targetRpm = 6400;
    else if (status === 'FLYING') targetRpm = 5500;
    else if (status === 'AVOIDING') targetRpm = 5900;
    else if (status === 'LANDING') targetRpm = 4500;
    
    // Motor speed perturbation
    const rpm = targetRpm > 0 ? targetRpm + Math.random() * 200 : 0;
    const propSpeed = rpm > 0 ? (rpm / 60) * Math.PI * 2 * delta : 0;
    
    propsRef.forEach((prop, i) => {
      if (prop.current) {
        prop.current.rotation.y += i % 2 === 0 ? propSpeed : -propSpeed;
      }
    });

    // 2. Animate Retractable Landing Gear
    // Fold up (-1.4 rad) when flying/avoiding, extend (0 rad) during takeoff/landing
    const gearTarget = (status === 'FLYING' || status === 'AVOIDING') ? -Math.PI / 2.2 : 0;
    gearAngle.current = THREE.MathUtils.lerp(gearAngle.current, gearTarget, delta * 3.0);
    
    if (gearLeftRef.current) gearLeftRef.current.rotation.z = gearAngle.current;
    if (gearRightRef.current) gearRightRef.current.rotation.z = -gearAngle.current;

    // 3. Drone Autonomy & Physics Engine
    if (status === 'IDLE') {
      // Keep on ground
      position.current.y = 0.5;
      updateTelemetry({ altitude: 0, speed: 0, verticalSpeed: 0, rpm: 0 });
      return;
    }

    incrementFlightDuration(delta);

    // Get current wind force (vector)
    const windAngleRad = (wind.direction * Math.PI) / 180;
    const windForce = new THREE.Vector3(
      Math.cos(windAngleRad) * wind.speed * 0.05,
      0,
      Math.sin(windAngleRad) * wind.speed * 0.05
    );
    
    // Wind gust turbulence
    if (weather !== 'CLEAR') {
      windForce.add(new THREE.Vector3(
        (Math.random() - 0.5) * wind.speed * 0.02,
        (Math.random() - 0.5) * wind.speed * 0.01,
        (Math.random() - 0.5) * wind.speed * 0.02
      ));
    }

    const currentPos = position.current.clone();
    let steeringForce = new THREE.Vector3();
    let currentTarget = new THREE.Vector3();

    // Mission states
    if (hitlState.isPaused) {
      // Hover in place
      currentTarget.set(currentPos.x, currentPos.y, currentPos.z);
      steeringForce.set(0, 0, 0);
      velocity.current.multiplyScalar(0.95); // Damping
    } else if (hitlState.isManualOverride) {
      const keys = getKeys();
      const speed = 15.0;
      let moveZ = 0;
      let moveX = 0;
      let moveY = 0;
      
      if (keys.forward) moveZ = -speed;
      if (keys.backward) moveZ = speed;
      if (keys.left) moveX = -speed;
      if (keys.right) moveX = speed;
      if (keys.up) moveY = speed;
      if (keys.down) moveY = -speed;
      
      // Apply manual target velocity
      const manualVel = new THREE.Vector3(moveX, moveY, moveZ).applyEuler(new THREE.Euler(0, currentRotation.current.y, 0));
      steeringForce.subVectors(manualVel, velocity.current).multiplyScalar(2.0);
    } else if (status === 'TAKEOFF') {
      // Rise to hover height (20m)
      currentTarget.set(currentPos.x, 20.0, currentPos.z);
      
      const distToHover = currentTarget.y - currentPos.y;
      if (distToHover < 0.5) {
        setStatus('FLYING');
        addAiLog("Hover altitude reached. Commencing navigation track.");
      }
      
      // Vertical lift force
      steeringForce.set(0, (currentTarget.y - currentPos.y) * 1.5, 0);
      
    } else if ((status === 'FLYING' || status === 'AVOIDING') && currentPath.length > 0 && !hitlState.isPaused && !hitlState.isManualOverride) {
      // A. Fetch current waypoint target
      const idx = Math.min(pathIndex.current, currentPath.length - 1);
      const waypoint = currentPath[idx];
      const routeTarget = new THREE.Vector3(...waypoint);
      
      // B. Obstacle Avoidance Checking
      // Cast a forward detection sphere in JavaScript to respond instantly
      let nearestObs: any = null;
      let minObsDist = Infinity;
      
      obstacles.forEach(obs => {
        const obsPos = new THREE.Vector3(...obs.position);
        const distance = currentPos.distanceTo(obsPos);
        if (distance < minObsDist && distance < 25.0) {
          // Check if obstacle is roughly in front (angle check)
          const toObs = obsPos.clone().sub(currentPos).normalize();
          const forward = new THREE.Vector3(0, 0, 1).applyEuler(currentRotation.current);
          const angle = forward.angleTo(toObs);
          if (angle < Math.PI / 3) {
            minObsDist = distance;
            nearestObs = obs;
          }
        }
      });
      
      if (nearestObs && minObsDist < 25.0) {
        if (!isEvading.current) {
          isEvading.current = true;
          setStatus('AVOIDING');
          addAiLog(`[ALERT] YOLO detected obstacle: ${nearestObs.class_name} at ${minObsDist.toFixed(1)}m!`);
          
          // Evasive maneuver vector: compute detour
          // Elevate +8m and veer right
          const right = new THREE.Vector3(1, 0, 0).applyEuler(currentRotation.current);
          evasionOffset.current.copy(right).multiplyScalar(15.0).add(new THREE.Vector3(0, 10.0, 0));
          currentEvasionTarget.current = currentPos.clone().add(evasionOffset.current);
          
          addAiLog(`[AUTONOMY] Recalculating path dynamically. Detouring vertical +10m, lateral +15m.`);
        }
      }
      
      // C. Steer toward target
      if (isEvading.current && currentEvasionTarget.current) {
        currentTarget.copy(currentEvasionTarget.current);
        const distToEvasion = currentPos.distanceTo(currentTarget);
        
        if (distToEvasion < 2.0) {
          // Evasion checkpoint cleared
          isEvading.current = false;
          setStatus('FLYING');
          addAiLog("[AUTONOMY] Obstacle cleared. Resuming primary path track.");
        }
      } else {
        currentTarget.copy(routeTarget);
        const distToWay = currentPos.distanceTo(currentTarget);
        
        if (distToWay < 5.0 && pathIndex.current < currentPath.length - 1) {
          pathIndex.current += 1;
          addAiLog(`[NAV] Reached waypoint ${pathIndex.current}/${currentPath.length - 2}. Navigating next node.`);
        } else if (distToWay < 3.0 && pathIndex.current === currentPath.length - 1) {
          setStatus('LANDING');
          addAiLog("Reached destination airspace. Executing landing alignment...");
        }
      }
      
      // Calculate tracking force: steer = (target - pos) - velocity
      const desiredVel = currentTarget.clone().sub(currentPos).normalize().multiplyScalar(16.0); // cruise speed 16m/s
      steeringForce.subVectors(desiredVel, velocity.current).multiplyScalar(0.8);
      
    } else if (status === 'LANDING' && !hitlState.isPaused && !hitlState.isManualOverride) {
      // Descend vertically
      const groundY = 0.5;
      currentTarget.set(currentPos.x, groundY, currentPos.z);
      
      steeringForce.set(0, (groundY - currentPos.y) * 0.8, 0);
      
      if (currentPos.y < 0.6) {
        setStatus('COMPLETED');
        updateTelemetry({ rpm: 0, speed: 0, verticalSpeed: 0 });
        addAiLog("Precision landing completed successfully. Disarming motors. Flight log finalized.");
        
        // Save to Database
        useDroneStore.getState().calculateFinalScores();
        useDroneStore.getState().saveFlightReport();
      }
    }
    
    // D. Active Wind Compensation Force
    // Flight controller adds a counterforce equal and opposite to wind force
    const windCompensation = windForce.clone().multiplyScalar(-1.0);
    
    // E. Combine forces: Acceleration = steering + wind + windCompensation
    // Note: perfect wind compensation counteracts wind, but we add small lag / drift error
    const netForce = new THREE.Vector3()
      .copy(steeringForce)
      .add(windForce)
      .add(windCompensation.multiplyScalar(0.95)); // 95% perfect compensation
      
    // F. Apply Euler Integration
    velocity.current.add(netForce.multiplyScalar(delta));
    
    // Clamp velocity to maximum specs (max speed 25 m/s, vertical speed 10 m/s)
    velocity.current.x = THREE.MathUtils.clamp(velocity.current.x, -25.0, 25.0);
    velocity.current.y = THREE.MathUtils.clamp(velocity.current.y, -10.0, 10.0);
    velocity.current.z = THREE.MathUtils.clamp(velocity.current.z, -25.0, 25.0);
    
    position.current.add(velocity.current.clone().multiplyScalar(delta));
    
    // Prevent clipping underground
    if (position.current.y < 0.5) position.current.y = 0.5;
    
    // G. Calculate Tilt Angles based on acceleration
    // Accelerating forward tilts the nose down (pitch). Accelerating right rolls left.
    const acc = netForce;
    const targetPitch = acc.z * 0.05;
    const targetRoll = -acc.x * 0.05;
    
    // Yaw: Rotate drone to face direction of travel (horizontal speed)
    let targetYaw = currentRotation.current.y;
    if (velocity.current.x !== 0 || velocity.current.z !== 0) {
      targetYaw = Math.atan2(velocity.current.x, velocity.current.z);
    }
    
    targetRotation.current.set(targetPitch, targetYaw, targetRoll);
    
    // Smooth rotation interpolation
    const qCurrent = new THREE.Quaternion().setFromEuler(currentRotation.current);
    const qTarget = new THREE.Quaternion().setFromEuler(targetRotation.current);
    qCurrent.slerp(qTarget, delta * 5.0);
    currentRotation.current.setFromQuaternion(qCurrent);
    
    // Apply position & rotation to the group mesh
    groupRef.current.position.copy(position.current);
    groupRef.current.rotation.copy(currentRotation.current);

    // 4. Gimbal Stabilization
    // Gimbal rotates opposite to drone pitch/roll to keep camera looking forward/down
    if (gimbalRef.current) {
      gimbalRef.current.rotation.x = -currentRotation.current.x - 0.2; // slight downward angle
      gimbalRef.current.rotation.z = -currentRotation.current.z;
    }

    // 5. Update Telemetry state (Zustand)
    const horizSpeed = Math.sqrt(velocity.current.x**2 + velocity.current.z**2) * 3.6; // convert to km/h
    const vertSpeed = velocity.current.y;
    
    totalDistanceFlown.current += (velocity.current.length() * delta);
    
    // Estimate Battery decay (consumption increases with speed and wind resistance)
    const powerCons = (1.5 + (horizSpeed / 30) + (wind.speed / 10)) * delta * 0.06;
    const currentBat = Math.max(0, useDroneStore.getState().telemetry.battery - powerCons);

    // Estimate Distance/ETA
    let remainingDist = 0;
    if (currentPath.length > 0 && pathIndex.current < currentPath.length) {
      const idx = pathIndex.current;
      remainingDist = position.current.distanceTo(new THREE.Vector3(...currentPath[idx]));
      for (let k = idx; k < currentPath.length - 1; k++) {
        remainingDist += new THREE.Vector3(...currentPath[k]).distanceTo(new THREE.Vector3(...currentPath[k+1]));
      }
    }

    const eta = remainingDist / Math.max(2.0, velocity.current.length());
    
    // Project GPS from 3D meters
    const gpsLat = CENTER_LAT - (position.current.z / LAT_DIST);
    const gpsLon = CENTER_LON + (position.current.x / LON_DIST);
    
    // Motor temps rise slowly under high load
    const baseTemp = 24.0 + wind.temperature * 0.1;
    const tempMulti = targetRpm > 0 ? (targetRpm / 6000) * 15.0 : 0;
    const motorTemps: [number, number, number, number] = [
      baseTemp + tempMulti + Math.sin(time)*0.2,
      baseTemp + tempMulti + Math.cos(time)*0.2,
      baseTemp + tempMulti + Math.sin(time + 1)*0.2,
      baseTemp + tempMulti + Math.cos(time + 1)*0.2
    ];

    updateTelemetry({
      altitude: position.current.y,
      speed: parseFloat(horizSpeed.toFixed(1)),
      verticalSpeed: parseFloat(vertSpeed.toFixed(1)),
      battery: parseFloat(currentBat.toFixed(2)),
      distance: parseFloat(remainingDist.toFixed(1)),
      eta: Math.round(eta),
      rpm: Math.round(rpm),
      gpsLat,
      gpsLon,
      motorTemps,
      voltage: parseFloat((11.1 + (currentBat / 100) * 4.1).toFixed(1))
    });

    // 6. Record telemetry logs to database registry (every 1 second)
    const timeSec = Math.floor(time);
    if (timeSec > lastYoloTime.current) {
      lastYoloTime.current = timeSec;
      
      // Save record
      recordTelemetryLog({
        timestamp: timeSec,
        altitude: position.current.y,
        speed: horizSpeed,
        battery: currentBat,
        wind_speed: wind.speed,
        rpm,
        obstacle_detected: isEvading.current ? 1 : 0
      });
      
      // Trigger YOLO backend query!
      queryYoloBackend(position.current, currentRotation.current, obstacles, weather);
    }

    // 7. Camera follow interpolation
    if (cameraMode === 'FOLLOW') {
      const backOffset = new THREE.Vector3(0, 4.5, -9.0).applyEuler(currentRotation.current);
      state.camera.position.lerp(position.current.clone().add(backOffset), delta * 4.0);
      state.camera.lookAt(position.current.clone().add(new THREE.Vector3(0, 1, 0)));
    } else if (cameraMode === 'FPV') {
      // Placed on gimbal
      const fpvOffset = new THREE.Vector3(0, 0.1, 0.4).applyEuler(currentRotation.current);
      state.camera.position.copy(position.current).add(fpvOffset);
      
      // Look forward relative to gimbal yaw and pitch
      const lookVector = new THREE.Vector3(0, -0.15, 10).applyEuler(currentRotation.current);
      state.camera.lookAt(position.current.clone().add(lookVector));
    } else if (cameraMode === 'TOP') {
      state.camera.position.lerp(new THREE.Vector3(position.current.x, position.current.y + 40, position.current.z), delta * 5.0);
      state.camera.lookAt(position.current);
    } else if (cameraMode === 'CINEMATIC') {
      // Sweeping camera orbit
      const radius = 25.0;
      const camX = position.current.x + Math.cos(time * 0.25) * radius;
      const camZ = position.current.z + Math.sin(time * 0.25) * radius;
      state.camera.position.lerp(new THREE.Vector3(camX, position.current.y + 8, camZ), delta * 2.0);
      state.camera.lookAt(position.current);
    }
  });

  // Query backend YOLO predictor API
  const queryYoloBackend = async (
    pos: THREE.Vector3, 
    rot: THREE.Euler, 
    activeObstacles: any[], 
    weatherCond: string
  ) => {
    try {
      const obstacleItems = activeObstacles.map(obs => ({
        id: obs.id,
        class_name: obs.class_name,
        position: obs.position,
        size: obs.size
      }));
      
      const response = await fetch("http://localhost:8000/api/predict/obstacles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          drone_pos: [pos.x, pos.y, pos.z],
          drone_rot: [rot.x, rot.z, rot.y], // pitch, roll, yaw
          obstacles: obstacleItems,
          weather: weatherCond,
          fov: 60.0
        })
      });
      if (response.ok) {
        const data = await response.json();
        setYoloDetections(data.detections || []);
      }
    } catch (e) {
      // Backend not running, run offline fallback projection
      const detections = runOfflineYolo(pos, rot, activeObstacles, weatherCond);
      setYoloDetections(detections);
    }
  };

  return (
    <group ref={groupRef}>
      {/* Visual Shadow project */}
      <ContactShadowsOverlay />

      {/* Drone Chassis Body */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.2, 0.25, 0.45]} />
        <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.9} />
      </mesh>
      
      {/* Futuristic central core hood */}
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[0.3, 16, 16]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.1} metalness={0.7} emissive="#0284c7" emissiveIntensity={0.2} />
      </mesh>

      {/* Arm support rods */}
      {[
        [-0.5, 0, -0.4],
        [0.5, 0, -0.4],
        [-0.5, 0, 0.4],
        [0.5, 0, 0.4]
      ].map((armPos, i) => (
        <group key={`arm-${i}`} position={armPos as [number, number, number]}>
          {/* Carbon rod */}
          <mesh rotation={[0, 0, i % 2 === 0 ? 0.2 : -0.2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.8} />
          </mesh>
          
          {/* Motor hub */}
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.1]} />
            <meshStandardMaterial color="#0f172a" metalness={0.9} />
          </mesh>

          {/* Rotor blade blade */}
          <mesh ref={propsRef[i]} position={[0, 0.16, 0]} castShadow>
            <boxGeometry args={[0.8, 0.015, 0.04]} />
            <meshStandardMaterial color="#64748b" transparent opacity={(status !== 'IDLE' && status !== 'PLANNING') ? 0.45 : 0.9} />
          </mesh>

          {/* Flashing Nav LEDs */}
          <pointLight 
            color={i < 2 ? "#ff003c" : "#00ff66"} 
            intensity={status !== 'IDLE' ? 2.5 : 0} 
            distance={3.5} 
            position={[0, -0.05, 0]} 
          />
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.04]} />
            <meshBasicMaterial color={i < 2 ? "#ff003c" : "#00ff66"} />
          </mesh>
        </group>
      ))}

      {/* Retractable Landing Gear Legs */}
      {/* Left side gear */}
      <group ref={gearLeftRef} position={[-0.45, -0.1, 0]}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.55]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} />
        </mesh>
        {/* Footpad skids */}
        <mesh position={[0, -0.5, 0]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9]} />
          <meshStandardMaterial color="#0f172a" metalness={0.9} />
        </mesh>
      </group>
      
      {/* Right side gear */}
      <group ref={gearRightRef} position={[0.45, -0.1, 0]}>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.55]} />
          <meshStandardMaterial color="#1e293b" metalness={0.8} />
        </mesh>
        {/* Footpad skids */}
        <mesh position={[0, -0.5, 0]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 0.9]} />
          <meshStandardMaterial color="#0f172a" metalness={0.9} />
        </mesh>
      </group>

      {/* Gimbal Camera Pod */}
      <group ref={gimbalRef} position={[0, -0.18, 0.2]}>
        {/* Swivel mount */}
        <mesh>
          <cylinderGeometry args={[0.06, 0.06, 0.08]} />
          <meshStandardMaterial color="#1e293b" metalness={0.9} />
        </mesh>
        {/* Camera ball */}
        <mesh position={[0, -0.1, 0.05]}>
          <sphereGeometry args={[0.13, 16, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.1} />
        </mesh>
        {/* Lens glow */}
        <mesh position={[0, -0.1, 0.16]} rotation={[Math.PI/2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.02]} />
          <meshBasicMaterial color="#00ffff" toneMapped={false} />
        </mesh>
        <pointLight color="#00e1ff" intensity={1.5} distance={2.5} position={[0, -0.1, 0.17]} />
      </group>

      {/* Nose headlight cone */}
      <spotLight 
        color="#ffffff" 
        intensity={status !== 'IDLE' ? 4 : 0} 
        distance={45} 
        angle={Math.PI / 4} 
        penumbra={0.5} 
        position={[0, 0, 0.35]} 
        rotation={[0, 0, 0]} 
        castShadow
      />
    </group>
  );
}

// Simple contact shadow helper
function ContactShadowsOverlay() {
  return (
    <mesh position={[0, -0.49, 0]} rotation={[-Math.PI/2, 0, 0]}>
      <planeGeometry args={[1.5, 1.5]} />
      <meshBasicMaterial color="#000000" transparent opacity={0.4} />
    </mesh>
  );
}

// Offline fallback for YOLO 2D projections when backend is unreachable
function runOfflineYolo(pos: THREE.Vector3, rot: THREE.Euler, obstacles: any[], weather: string) {
  const detections: any[] = [];
  const fov = 60.0;
  const fovRad = (fov * Math.PI) / 180;
  
  obstacles.forEach(obs => {
    const obsPos = new THREE.Vector3(...obs.position);
    const dist = pos.distanceTo(obsPos);
    if (dist > 100.0) return;
    
    // Direction vector
    const toObs = obsPos.clone().sub(pos);
    
    // Rotate into camera space
    // Simple projection approximation for offline fallback
    const forward = new THREE.Vector3(0, 0, 1).applyEuler(rot);
    const angle = forward.angleTo(toObs);
    
    if (angle < fovRad / 1.5) {
      // Calculate basic bounding box percentage
      const screenX = 50.0 + (Math.sin(angle) * 35.0);
      const screenY = 50.0 + (Math.cos(angle) * 20.0);
      
      const size = 60.0 / Math.max(1, dist);
      const x1 = Math.max(0, screenX - size);
      const y1 = Math.max(0, screenY - size);
      const x2 = Math.min(100, screenX + size);
      const y2 = Math.min(100, screenY + size);
      
      let confidence = 0.95 * Math.exp(-dist / 80.0);
      if (weather === 'FOG') confidence *= 0.6;
      if (weather === 'RAIN') confidence *= 0.8;
      
      if (confidence > 0.4) {
        detections.push({
          id: obs.id,
          class: obs.class_name,
          confidence: parseFloat(confidence.toFixed(2)),
          bbox: [parseFloat(x1.toFixed(1)), parseFloat(y1.toFixed(1)), parseFloat(x2.toFixed(1)), parseFloat(y2.toFixed(1))],
          distance: parseFloat(dist.toFixed(1))
        });
      }
    }
  });
  
  return detections;
}
