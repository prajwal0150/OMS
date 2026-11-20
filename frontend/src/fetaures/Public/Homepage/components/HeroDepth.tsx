import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

const HeroScene3D = lazy(() => import('./HeroScene3D'));

const DESKTOP_QUERY = '(min-width: 1024px)';

const webglAvailable = (): boolean => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
};

/** A failed 3D chunk or WebGL context must never take the hero down with it. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Optional 3D layer for the hero. Three.js is only downloaded on desktop-sized
 * screens with WebGL, when the visitor has not asked for reduced motion. On
 * phones, tablets and reduced-motion setups nothing loads and the static CSS
 * glow behind the artwork is the fallback.
 */
export function HeroDepth() {
  const reduce = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_QUERY);
    const update = () => setEnabled(media.matches && !reduce && webglAvailable());
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [reduce]);

  useEffect(() => {
    const node = host.current;
    if (!node || !enabled) return undefined;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)));
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);

  return (
    <div ref={host} aria-hidden className="pointer-events-none absolute -inset-[30%]">
      {enabled && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <HeroScene3D active={visible} />
          </Suspense>
        </SceneBoundary>
      )}
    </div>
  );
}

export default HeroDepth;
