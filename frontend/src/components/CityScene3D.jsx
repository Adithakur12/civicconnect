import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, MeshDistortMaterial, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';

function Building({ position, scale = [1, 1, 1], color = '#1F6F54' }) {
  const ref = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 0.8 + position[0]) * 0.05;
  });
  return (
    <mesh ref={ref} position={position} scale={scale} castShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.15} />
    </mesh>
  );
}

function Orb() {
  const ref = useRef();
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.rotation.y = s.clock.elapsedTime * 0.35;
    ref.current.rotation.x = Math.sin(s.clock.elapsedTime * 0.4) * 0.2;
  });
  return (
    <Float speed={2} rotationIntensity={0.4} floatIntensity={1.2}>
      <mesh ref={ref} position={[0, 1.2, 0]}>
        <icosahedronGeometry args={[0.85, 1]} />
        <MeshDistortMaterial color="#2DD4BF" distort={0.35} speed={2} roughness={0.2} metalness={0.4} />
      </mesh>
    </Float>
  );
}

function Pin() {
  const ref = useRef();
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.position.y = 0.35 + Math.abs(Math.sin(s.clock.elapsedTime * 2)) * 0.25;
  });
  return (
    <group ref={ref} position={[1.4, 0, 0.8]}>
      <mesh>
        <sphereGeometry args={[0.18, 24, 24]} />
        <meshStandardMaterial color="#E85D4C" emissive="#E85D4C" emissiveIntensity={0.25} />
      </mesh>
      <mesh position={[0, -0.28, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.1, 0.35, 16]} />
        <meshStandardMaterial color="#E85D4C" />
      </mesh>
    </group>
  );
}

function City() {
  const buildings = useMemo(
    () => [
      { p: [-2.2, 0.7, -1.2], s: [0.8, 1.4, 0.8], c: '#0C2D48' },
      { p: [-1.1, 1.1, -0.6], s: [0.7, 2.2, 0.7], c: '#0E7490' },
      { p: [0.2, 0.9, -1.4], s: [0.9, 1.8, 0.7], c: '#155E75' },
      { p: [1.5, 0.6, -0.9], s: [0.7, 1.2, 0.7], c: '#0C2D48' },
      { p: [-1.8, 0.5, 0.6], s: [0.6, 1.0, 0.6], c: '#0891B2' },
      { p: [0.8, 1.3, 0.2], s: [0.75, 2.6, 0.75], c: '#0E7490' },
      { p: [2.2, 0.85, 0.4], s: [0.65, 1.7, 0.65], c: '#164E63' },
    ],
    []
  );

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[6, 64]} />
        <meshStandardMaterial color="#071018" roughness={0.9} />
      </mesh>
      {buildings.map((b, i) => (
        <Building key={i} position={b.p} scale={b.s} color={b.c} />
      ))}
      <Orb />
      <Pin />
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 8, 3]} intensity={1.2} castShadow color="#e0f7fa" />
      <pointLight position={[-3, 3, 2]} intensity={0.7} color="#2DD4BF" />
    </group>
  );
}

export default function CityScene3D({ className = '' }) {
  return (
    <div className={`relative h-full min-h-[280px] w-full ${className}`}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [4.2, 3.2, 5.2], fov: 42 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
      >
        <color attach="background" args={['transparent']} />
        <City />
        <ContactShadows position={[0, 0.01, 0]} opacity={0.45} scale={10} blur={2.5} />
      </Canvas>
    </div>
  );
}
