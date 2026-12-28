'use client';

// The final look over everything: light that blooms softly round lanterns, fireflies and
// the low sun, a film-like roll-off in the highlights, a touch of contrast and split
// toning (cool shadows, warm lights), a soft vignette and a whisper of grain, the way a
// camera would see the woods.
import { Component, useMemo, useState, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { EffectComposer, Bloom, N8AO, Vignette } from '@react-three/postprocessing';
import { BlendFunction, Effect } from 'postprocessing';
import type { EntryState } from './cottage';

class GradeEffect extends Effect {
  constructor() {
    super(
      'GradeEffect',
      /* glsl */ `
      float grainHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      uniform float uExposure;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = max(inputColor.rgb, 0.0) * uExposure;
        // highlights roll off like film rather than clipping
        vec3 hi = max(c - 0.72, 0.0);
        c = min(c, 0.72) + hi / (1.0 + hi * 2.0);
        c = clamp(c, 0.0, 1.0);
        // a little contrast around the middle
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.13);
        // cool shadows, warm lights
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c += vec3(-0.012, -0.002, 0.016) * (1.0 - l) * 0.7 + vec3(0.014, 0.006, -0.012) * l;
        // and a whisper of grain, stronger in the shadows
        float g = grainHash(uv * resolution + fract(time) * 913.0) - 0.5;
        c += g * 0.022 * (1.0 - l * 0.6);
        outputColor = vec4(c, inputColor.a);
      }`,
      { blendFunction: BlendFunction.SET, uniforms: new Map([['uExposure', new THREE.Uniform(1)]]) }
    );
  }
}

export function Grade({ quality, entry }: { quality: 'high' | 'low'; entry?: React.MutableRefObject<EntryState> }) {
  const grade = useMemo(() => new GradeEffect(), []);
  useFrame(() => {
    // inside by lamplight the eye opens up a little
    const k = entry?.current.k ?? 0;
    grade.uniforms.get('uExposure')!.value = 1 + 0.14 * k * k;
  });
  const high = quality === 'high';
  return (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      {/* soft contact shadow where things meet: under shelves, round roots and stones, in corners */}
      {high && <N8AO halfRes quality="performance" aoRadius={0.7} distanceFalloff={0.6} intensity={1.6} depthAwareUpsampling />}
      {high && <Bloom mipmapBlur luminanceThreshold={0.78} luminanceSmoothing={0.22} intensity={0.5} radius={0.65} />}
      <primitive object={grade} />
      <Vignette offset={0.34} darkness={0.36} />
    </EffectComposer>
  );
}

// Ben's Mac (Chrome) drew this pass black on Dec 23 and again on Dec 27 2026
// (it looked fine once in between), so it is off unless ?fx=1 asks for it.
// Any error falls back to the plain view.
class FxBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

export function OptInGrade(props: { quality: 'high' | 'low'; entry?: React.MutableRefObject<EntryState> }) {
  // Rendered inside the Canvas, so this only ever runs in the browser.
  const [on] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('fx') === '1'; } catch { return false; }
  });
  if (!on) return null;
  return <FxBoundary><Grade {...props} /></FxBoundary>;
}
