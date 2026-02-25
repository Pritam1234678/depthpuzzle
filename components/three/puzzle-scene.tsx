"use client";

import { RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Board } from "@/lib/puzzle";

const BASE_BOARD_ROTATION_X = 0.56;
const BASE_BOARD_ROTATION_Y = 0.62;
const BASE_BOARD_POSITION_X = -0.16;
const BASE_BOARD_POSITION_Y = 0.3;
const BOARD_SCALE = 1.2;
let sharedAudioContext: AudioContext | null = null;

type PuzzleSceneProps = {
  board: Board;
  hintTile: number | null;
  processing: boolean;
  analysisProgress: number;
  isMobile: boolean;
  rotationMode: "none" | "horizontal" | "vertical";
  userRotationX: number;
  userRotationY: number;
  onRotateDelta: (deltaX: number, deltaY: number) => void;
  onTileSelect: (tile: number) => void;
};

type TileProps = {
  tile: number;
  index: number;
  hintTile: number | null;
  processing: boolean;
  rotateEnabled: boolean;
  onSlideSound: () => void;
  onTileSelect: (tile: number) => void;
};

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedAudioContext) return sharedAudioContext;

  const audioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!audioContextClass) return null;

  sharedAudioContext = new audioContextClass();
  return sharedAudioContext;
}

function playSlideTone(): void {
  const context = getAudioContext();
  if (!context) return;
  if (context.state === "suspended") {
    void context.resume();
  }

  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();
  const filter = context.createBiquadFilter();

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(540, now);
  oscillator.frequency.exponentialRampToValueAtTime(280, now + 0.11);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1700, now);
  filter.Q.setValueAtTime(0.85, now);

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.exponentialRampToValueAtTime(0.035, now + 0.015);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

  oscillator.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(context.destination);

  oscillator.start(now);
  oscillator.stop(now + 0.13);
}

function indexToPosition(index: number): [number, number] {
  const row = Math.floor(index / 3);
  const col = index % 3;
  return [(col - 1) * 1.05, (row - 1) * 1.05];
}

function createWoodTexture(baseA: string, baseB: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");

  if (!context) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const gradient = context.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, baseA);
  gradient.addColorStop(1, baseB);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);

  for (let i = 0; i < 70; i += 1) {
    const y = Math.random() * size;
    const h = 1 + Math.random() * 3;
    context.fillStyle = `rgba(95, 62, 34, ${0.06 + Math.random() * 0.08})`;
    context.fillRect(0, y, size, h);
  }

  for (let i = 0; i < 100; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.4;
    context.fillStyle = "rgba(70, 44, 24, 0.16)";
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.2, 1.2);
  texture.needsUpdate = true;
  return texture;
}

function createNumberTexture(tile: number): THREE.CanvasTexture {
  const size = 384;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  context.clearRect(0, 0, size, size);
  context.fillStyle = "#3d2b18";
  context.font = "700 208px Poppins";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineWidth = 8;
  context.strokeStyle = "rgba(255, 255, 255, 0.25)";
  context.shadowColor = "rgba(61, 43, 24, 0.25)";
  context.shadowBlur = 6;
  context.strokeText(String(tile), size / 2, size / 2 + 10);
  context.fillText(String(tile), size / 2, size / 2 + 9);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

function TileLabel({ tile }: { tile: number }) {
  const texture = useMemo(() => createNumberTexture(tile), [tile]);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  return (
    <mesh
      position={[0, 0.186, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      renderOrder={2}
    >
      <planeGeometry args={[0.66, 0.66]} />
      <meshBasicMaterial
        map={texture}
        transparent
        toneMapped={false}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

function Tile({
  tile,
  index,
  hintTile,
  processing,
  rotateEnabled,
  onSlideSound,
  onTileSelect
}: TileProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [targetX, targetZ] = indexToPosition(index);
  const previousIndexRef = useRef(index);
  const highlighted = hintTile === tile;
  const tileTexture = useMemo(() => createWoodTexture("#ead8b8", "#cfb185"), []);

  useEffect(() => {
    return () => {
      tileTexture.dispose();
    };
  }, [tileTexture]);

  useEffect(() => {
    if (previousIndexRef.current !== index) {
      onSlideSound();
      previousIndexRef.current = index;
    }
  }, [index, onSlideSound]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const targetY = highlighted ? 0.34 : 0.31;
    const hoverTiltX = hovered ? -0.035 - state.pointer.y * 0.03 : 0;
    const hoverTiltZ = hovered ? state.pointer.x * 0.03 : 0;

    groupRef.current.position.x = THREE.MathUtils.damp(
      groupRef.current.position.x,
      targetX,
      10,
      delta
    );
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      targetY,
      12,
      delta
    );
    groupRef.current.position.z = THREE.MathUtils.damp(
      groupRef.current.position.z,
      targetZ,
      10,
      delta
    );

    groupRef.current.rotation.x = THREE.MathUtils.damp(
      groupRef.current.rotation.x,
      hoverTiltX,
      12,
      delta
    );
    groupRef.current.rotation.z = THREE.MathUtils.damp(
      groupRef.current.rotation.z,
      hoverTiltZ,
      12,
      delta
    );
  });

  return (
    <group
      ref={groupRef}
      onPointerOver={() => {
        if (!rotateEnabled) setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
      onPointerDown={(event) => {
        if (rotateEnabled) return;
        event.stopPropagation();
        onTileSelect(tile);
      }}
    >
      <RoundedBox
        args={[0.86, highlighted ? 0.28 : 0.24, 0.86]}
        radius={0.07}
        smoothness={5}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={
            highlighted
              ? "#d19a67"
              : processing
                ? "#d8c09d"
                : hovered
                  ? "#ecdcc3"
                  : "#e2cca9"
          }
          map={tileTexture}
          roughness={highlighted ? 0.34 : 0.5}
          metalness={0.05}
          emissive={highlighted ? "#83522d" : "#000000"}
          emissiveIntensity={highlighted ? 0.08 : 0}
        />
      </RoundedBox>
      <TileLabel tile={tile} />
    </group>
  );
}

function SceneContents({
  board,
  hintTile,
  processing,
  analysisProgress,
  isMobile,
  rotationMode,
  userRotationX,
  userRotationY,
  onTileSelect
}: PuzzleSceneProps) {
  const boardRef = useRef<THREE.Group>(null);
  const introRef = useRef(0);
  const lastSoundAtRef = useRef(0);
  const trayTexture = useMemo(() => createWoodTexture("#d2aa78", "#8f6038"), []);
  const topTexture = useMemo(() => createWoodTexture("#e8cc9f", "#bd9466"), []);

  const handleSlideSound = () => {
    const now = performance.now();
    if (now - lastSoundAtRef.current < 70) return;
    lastSoundAtRef.current = now;
    playSlideTone();
  };

  useEffect(() => {
    return () => {
      trayTexture.dispose();
      topTexture.dispose();
    };
  }, [topTexture, trayTexture]);

  useFrame((state, delta) => {
    introRef.current = THREE.MathUtils.damp(introRef.current, 1, 2.5, delta);
    const pointerX = 0;
    const pointerY = 0;
    const shiftX = isMobile ? 0 : -1.5 * analysisProgress;

    state.camera.position.x = THREE.MathUtils.damp(
      state.camera.position.x,
      shiftX * 0.08 + pointerX * 0.02,
      2.8,
      delta
    );
    state.camera.position.y = THREE.MathUtils.damp(
      state.camera.position.y,
      1.9 + pointerY * 0.02,
      2.8,
      delta
    );
    state.camera.position.z = THREE.MathUtils.damp(
      state.camera.position.z,
      THREE.MathUtils.lerp(5.0, 4.8 + analysisProgress * 0.18, introRef.current),
      2.4,
      delta
    );
    state.camera.lookAt(shiftX * 0.05, 0.08, 0);

    if (!boardRef.current) return;
    boardRef.current.position.x = THREE.MathUtils.damp(
      boardRef.current.position.x,
      BASE_BOARD_POSITION_X + shiftX * 0.58 + pointerX * 0.06,
      3.2,
      delta
    );
    boardRef.current.position.y = THREE.MathUtils.damp(
      boardRef.current.position.y,
      BASE_BOARD_POSITION_Y,
      3.2,
      delta
    );
    boardRef.current.position.z = THREE.MathUtils.damp(
      boardRef.current.position.z,
      pointerY * 0.03,
      3.2,
      delta
    );
    const nextRotationX = THREE.MathUtils.damp(
      boardRef.current.rotation.x,
      BASE_BOARD_ROTATION_X + userRotationX + pointerY * 0.01,
      3.2,
      delta
    );
    const nextRotationY = THREE.MathUtils.damp(
      boardRef.current.rotation.y,
      BASE_BOARD_ROTATION_Y + userRotationY + pointerX * 0.015,
      3.2,
      delta
    );
    boardRef.current.rotation.x = nextRotationX;
    boardRef.current.rotation.y = nextRotationY;
  });

  return (
    <>
      <color attach="background" args={["#d8b88d"]} />
      <fog attach="fog" args={["#d8b88d", 8, 18]} />
      <ambientLight intensity={processing ? 0.5 : 0.72} color="#ffeccf" />
      <directionalLight
        position={[4.4, 5.2, 1.6]}
        intensity={processing ? 0.58 : 1.02}
        color="#fff0d8"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={14}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <pointLight position={[-2, 2.1, 2.6]} intensity={0.2} color="#ffe1bd" />
      <pointLight position={[3.5, 1.2, -2]} intensity={0.28} color="#c2814f" />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.45, 0]}
        receiveShadow
      >
        <planeGeometry args={[10, 10]} />
        <shadowMaterial opacity={0.22} />
      </mesh>

      <group
        ref={boardRef}
        position={[BASE_BOARD_POSITION_X, BASE_BOARD_POSITION_Y, 0]}
        scale={[BOARD_SCALE, BOARD_SCALE, BOARD_SCALE]}
      >
        <RoundedBox
          args={[4.35, 0.34, 4.35]}
          radius={0.08}
          smoothness={6}
          receiveShadow
          castShadow
        >
          <meshStandardMaterial
            color={processing ? "#b18252" : "#c7935f"}
            map={trayTexture}
            roughness={0.66}
            metalness={0.04}
          />
        </RoundedBox>
        <RoundedBox
          args={[3.9, 0.1, 3.9]}
          radius={0.06}
          smoothness={4}
          position={[0, 0.2, 0]}
          receiveShadow
        >
          <meshStandardMaterial
            color={processing ? "#c69a6a" : "#dcb383"}
            map={topTexture}
            roughness={0.58}
            metalness={0.04}
          />
        </RoundedBox>

        {board.map((_, index) => {
          const [x, z] = indexToPosition(index);
          return (
            <RoundedBox
              key={`slot-${index}`}
              args={[0.9, 0.05, 0.9]}
              radius={0.04}
              smoothness={4}
              position={[x, 0.235, z]}
              receiveShadow
            >
              <meshStandardMaterial
                color={processing ? "#a57545" : "#b4814e"}
                map={trayTexture}
                roughness={0.82}
                metalness={0.03}
              />
            </RoundedBox>
          );
        })}

        {board.map((tile, index) =>
          tile === 0 ? null : (
            <Tile
              key={tile}
              tile={tile}
              index={index}
              hintTile={hintTile}
              processing={processing}
              rotateEnabled={rotationMode !== "none"}
              onSlideSound={handleSlideSound}
              onTileSelect={onTileSelect}
            />
          )
        )}
      </group>
    </>
  );
}

export function PuzzleScene(props: PuzzleSceneProps) {
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    lastX: number;
    lastY: number;
  }>({
    active: false,
    pointerId: null,
    lastX: 0,
    lastY: 0
  });
  const [dragging, setDragging] = useState(false);

  const endDrag = () => {
    dragRef.current.active = false;
    dragRef.current.pointerId = null;
    setDragging(false);
  };

  return (
    <div
      className={[
        "puzzleViewport",
        props.processing ? "processing" : "",
        props.rotationMode !== "none" ? "rotateEnabled" : "",
        dragging ? "dragging" : ""
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerDown={(event) => {
        if (props.rotationMode === "none") return;
        dragRef.current.active = true;
        dragRef.current.pointerId = event.pointerId;
        dragRef.current.lastX = event.clientX;
        dragRef.current.lastY = event.clientY;
        setDragging(true);
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (props.rotationMode === "none") return;
        if (!dragRef.current.active || dragRef.current.pointerId !== event.pointerId) return;
        const deltaX = event.clientX - dragRef.current.lastX;
        const deltaY = event.clientY - dragRef.current.lastY;
        dragRef.current.lastX = event.clientX;
        dragRef.current.lastY = event.clientY;
        if (props.rotationMode === "horizontal") {
          props.onRotateDelta(deltaX * 0.012, 0);
          return;
        }
        props.onRotateDelta(0, -deltaY * 0.01);
      }}
      onPointerUp={(event) => {
        if (dragRef.current.pointerId !== event.pointerId) return;
        event.currentTarget.releasePointerCapture(event.pointerId);
        endDrag();
      }}
      onPointerCancel={(event) => {
        if (dragRef.current.pointerId !== event.pointerId) return;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        endDrag();
      }}
    >
      <Canvas
        shadows
        dpr={[1, 1.8]}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <SceneContents {...props} />
      </Canvas>
    </div>
  );
}
