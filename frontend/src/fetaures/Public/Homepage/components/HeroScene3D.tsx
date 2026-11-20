import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';

/**
 * Decorative depth behind the LOVISM artwork: a few translucent shapes in the
 * brand colours drifting slowly, with a gentle lean toward the pointer.
 *
 * This module is only ever loaded through `React.lazy` by `HeroDepth`, which
 * decides whether 3D runs at all (desktop, WebGL, motion allowed) and pauses
 * rendering while the hero is off screen.
 */
interface ShapeProps {
  position: [number, number, number];
  color: string;
  scale: number;
  speed: number;
  kind: 'icosahedron' | 'torus' | 'octahedron';
}

function Shape({ position, color, scale, speed, kind }: ShapeProps) {
  const mesh = useRef<Mesh>(null);
  const [baseX, baseY] = position;

  useFrame(({ clock, pointer }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.getElapsedTime() * speed;
    m.rotation.x = t * 0.35;
    m.rotation.y = t * 0.5;
    // Float on a slow sine, and lean a little toward the pointer.
    m.position.y = baseY + Math.sin(t) * 0.18 + pointer.y * 0.12;
    m.position.x = baseX + pointer.x * 0.15;
  });

  return (
    <mesh ref={mesh} position={position} scale={scale}>
      {kind === 'icosahedron' && <icosahedronGeometry args={[1, 0]} />}
      {kind === 'torus' && <torusGeometry args={[0.8, 0.28, 16, 48]} />}
      {kind === 'octahedron' && <octahedronGeometry args={[1, 0]} />}
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} transparent opacity={0.85} flatShading />
    </mesh>
  );
}

const SHAPES: ShapeProps[] = [
  { position: [-2.1, 1.1, -1], color: '#2563EB', scale: 0.42, speed: 0.6, kind: 'icosahedron' },
  { position: [2.2, 0.9, -1.5], color: '#14B8A6', scale: 0.5, speed: 0.45, kind: 'torus' },
  { position: [-1.8, -1.3, -0.5], color: '#FDE047', scale: 0.3, speed: 0.7, kind: 'octahedron' },
  { position: [1.9, -1.2, -0.8], color: '#60A5FA', scale: 0.34, speed: 0.55, kind: 'icosahedron' },
];

export interface HeroScene3DProps {
  /** False while the hero is off screen: rendering stops entirely. */
  active: boolean;
}

export function HeroScene3D({ active }: HeroScene3DProps) {
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 5], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      aria-hidden
    >
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 4, 5]} intensity={1.2} />
      {SHAPES.map((shape) => (
        <Shape key={`${shape.kind}-${shape.position.join(',')}`} {...shape} />
      ))}
    </Canvas>
  );
}

export default HeroScene3D;
