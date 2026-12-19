"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

const INK = "#2D2D2D";

type Point = {
  x: number;
  y: number;
};

type ElementBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

function useMousePosition(): Point {
  const [mouse, setMouse] = useState<Point>({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (event: MouseEvent) => {
      setMouse({ x: event.clientX, y: event.clientY });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return mouse;
}

function useElementBox<T extends HTMLElement>(): [
  RefObject<T | null>,
  ElementBox,
] {
  const ref = useRef<T>(null);
  const [box, setBox] = useState<ElementBox>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const update = () => {
      const rect = element.getBoundingClientRect();
      setBox((previous) =>
        previous.left === rect.left &&
        previous.top === rect.top &&
        previous.width === rect.width &&
        previous.height === rect.height
          ? previous
          : {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            }
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, []);

  return [ref, box];
}

function lookOffset(
  box: ElementBox,
  mouse: Point,
  maxDistance: number,
  forceLookX?: number,
  forceLookY?: number
): Point {
  if (forceLookX !== undefined && forceLookY !== undefined) {
    return { x: forceLookX, y: forceLookY };
  }
  if (box.width === 0 && box.height === 0) {
    return { x: 0, y: 0 };
  }
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  const dx = mouse.x - centerX;
  const dy = mouse.y - centerY;
  const distance = Math.min(Math.hypot(dx, dy), maxDistance);
  const angle = Math.atan2(dy, dx);
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
}

type PupilProps = {
  size?: number;
  maxDistance?: number;
  pupilColor?: string;
  forceLookX?: number;
  forceLookY?: number;
  mouse: Point;
};

function Pupil({
  size = 12,
  maxDistance = 5,
  pupilColor = INK,
  forceLookX,
  forceLookY,
  mouse,
}: PupilProps) {
  const [ref, box] = useElementBox<HTMLDivElement>();
  const offset = lookOffset(box, mouse, maxDistance, forceLookX, forceLookY);

  return (
    <div
      ref={ref}
      className="rounded-full"
      style={{
        width: size,
        height: size,
        backgroundColor: pupilColor,
        transform: `translate(${offset.x}px, ${offset.y}px)`,
        transition: "transform 0.1s ease-out",
      }}
    />
  );
}

type EyeProps = {
  size?: number;
  pupilSize?: number;
  maxDistance?: number;
  eyeColor?: string;
  pupilColor?: string;
  isBlinking?: boolean;
  forceLookX?: number;
  forceLookY?: number;
  mouse: Point;
};

function Eye({
  size = 48,
  pupilSize = 16,
  maxDistance = 10,
  eyeColor = "white",
  pupilColor = INK,
  isBlinking = false,
  forceLookX,
  forceLookY,
  mouse,
}: EyeProps) {
  const [ref, box] = useElementBox<HTMLDivElement>();
  const offset = lookOffset(box, mouse, maxDistance, forceLookX, forceLookY);

  return (
    <div
      ref={ref}
      className="flex items-center justify-center rounded-full transition-all duration-150"
      style={{
        width: size,
        height: isBlinking ? 2 : size,
        backgroundColor: eyeColor,
        overflow: "hidden",
      }}
    >
      {!isBlinking && (
        <div
          className="rounded-full"
          style={{
            width: pupilSize,
            height: pupilSize,
            backgroundColor: pupilColor,
            transform: `translate(${offset.x}px, ${offset.y}px)`,
            transition: "transform 0.1s ease-out",
          }}
        />
      )}
    </div>
  );
}

function useRandomBlink() {
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let blinkTimer: ReturnType<typeof setTimeout>;
    let resetTimer: ReturnType<typeof setTimeout>;

    const schedule = () => {
      blinkTimer = setTimeout(
        () => {
          if (cancelled) return;
          setIsBlinking(true);
          resetTimer = setTimeout(() => {
            if (cancelled) return;
            setIsBlinking(false);
            schedule();
          }, 150);
        },
        3000 + Math.random() * 1000
      );
    };

    schedule();
    return () => {
      cancelled = true;
      clearTimeout(blinkTimer);
      clearTimeout(resetTimer);
    };
  }, []);

  return isBlinking;
}

type FaceState = {
  faceX: number;
  faceY: number;
  bodySkew: number;
};

function getFaceState(box: ElementBox, mouse: Point): FaceState {
  if (box.width === 0 && box.height === 0) {
    return { faceX: 0, faceY: 0, bodySkew: 0 };
  }
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 3;
  const dx = mouse.x - centerX;
  const dy = mouse.y - centerY;
  return {
    faceX: Math.max(-15, Math.min(15, dx / 20)),
    faceY: Math.max(-10, Math.min(10, dy / 30)),
    bodySkew: Math.max(-6, Math.min(6, -dx / 120)),
  };
}

type CharacterPuppetsProps = {
  isTyping?: boolean;
  showPassword?: boolean;
  passwordLength?: number;
};

export function CharacterPuppets({
  isTyping = false,
  showPassword = false,
  passwordLength = 0,
}: CharacterPuppetsProps) {
  const mouse = useMousePosition();
  const [peeking, setPeeking] = useState(false);
  const purpleBlinking = useRandomBlink();
  const blackBlinking = useRandomBlink();
  const [purpleRef, purpleBox] = useElementBox<HTMLDivElement>();
  const [blackRef, blackBox] = useElementBox<HTMLDivElement>();
  const [orangeRef, orangeBox] = useElementBox<HTMLDivElement>();
  const [yellowRef, yellowBox] = useElementBox<HTMLDivElement>();

  const hasPassword = passwordLength > 0;
  const passwordShown = showPassword && hasPassword;
  const passwordHidden = !showPassword && hasPassword;

  useEffect(() => {
    if (!passwordShown) return;
    let cancelled = false;
    let peekTimer: ReturnType<typeof setTimeout>;
    let resetTimer: ReturnType<typeof setTimeout>;

    const schedule = () => {
      peekTimer = setTimeout(
        () => {
          if (cancelled) return;
          setPeeking(true);
          resetTimer = setTimeout(() => {
            if (cancelled) return;
            setPeeking(false);
            schedule();
          }, 800);
        },
        2000 + Math.random() * 1000
      );
    };

    schedule();
    return () => {
      cancelled = true;
      clearTimeout(peekTimer);
      clearTimeout(resetTimer);
      setPeeking(false);
    };
  }, [passwordShown]);

  const purple = getFaceState(purpleBox, mouse);
  const black = getFaceState(blackBox, mouse);
  const orange = getFaceState(orangeBox, mouse);
  const yellow = getFaceState(yellowBox, mouse);
  const peekingNow = passwordShown && peeking;

  const purpleLookX = passwordShown
    ? peekingNow
      ? 4
      : -4
    : isTyping
      ? 3
      : undefined;
  const purpleLookY = passwordShown
    ? peekingNow
      ? 5
      : -4
    : isTyping
      ? 4
      : undefined;
  const blackLookX = passwordShown ? -4 : isTyping ? 0 : undefined;
  const blackLookY = passwordShown || isTyping ? -4 : undefined;

  return (
    <div className="relative" style={{ width: 550, height: 400 }}>
      <div
        ref={purpleRef}
        data-character="purple"
        className="absolute bottom-0 transition-all duration-700 ease-in-out"
        style={{
          left: 70,
          width: 180,
          height: isTyping || passwordHidden ? 440 : 400,
          backgroundColor: "#6C3FF5",
          borderRadius: "10px 10px 0 0",
          zIndex: 1,
          transform: passwordShown
            ? "skewX(0deg)"
            : isTyping || passwordHidden
              ? `skewX(${purple.bodySkew - 12}deg) translateX(40px)`
              : `skewX(${purple.bodySkew}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        <div
          className="absolute flex gap-8 transition-all duration-700 ease-in-out"
          style={{
            left: passwordShown ? 20 : isTyping ? 55 : 45 + purple.faceX,
            top: passwordShown ? 35 : isTyping ? 65 : 40 + purple.faceY,
          }}
        >
          <Eye
            size={18}
            pupilSize={7}
            maxDistance={5}
            eyeColor="white"
            pupilColor={INK}
            isBlinking={purpleBlinking}
            forceLookX={purpleLookX}
            forceLookY={purpleLookY}
            mouse={mouse}
          />
          <Eye
            size={18}
            pupilSize={7}
            maxDistance={5}
            eyeColor="white"
            pupilColor={INK}
            isBlinking={purpleBlinking}
            forceLookX={purpleLookX}
            forceLookY={purpleLookY}
            mouse={mouse}
          />
        </div>
      </div>

      <div
        ref={blackRef}
        data-character="black"
        className="absolute bottom-0 transition-all duration-700 ease-in-out"
        style={{
          left: 240,
          width: 120,
          height: 310,
          backgroundColor: INK,
          borderRadius: "8px 8px 0 0",
          zIndex: 2,
          transform: passwordShown
            ? "skewX(0deg)"
            : isTyping
              ? `skewX(${1.5 * black.bodySkew + 10}deg) translateX(20px)`
              : passwordHidden
                ? `skewX(${1.5 * black.bodySkew}deg)`
                : `skewX(${black.bodySkew}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        <div
          className="absolute flex gap-6 transition-all duration-700 ease-in-out"
          style={{
            left: passwordShown ? 10 : isTyping ? 32 : 26 + black.faceX,
            top: passwordShown ? 28 : isTyping ? 12 : 32 + black.faceY,
          }}
        >
          <Eye
            size={16}
            pupilSize={6}
            maxDistance={4}
            eyeColor="white"
            pupilColor={INK}
            isBlinking={blackBlinking}
            forceLookX={blackLookX}
            forceLookY={blackLookY}
            mouse={mouse}
          />
          <Eye
            size={16}
            pupilSize={6}
            maxDistance={4}
            eyeColor="white"
            pupilColor={INK}
            isBlinking={blackBlinking}
            forceLookX={blackLookX}
            forceLookY={blackLookY}
            mouse={mouse}
          />
        </div>
      </div>

      <div
        ref={orangeRef}
        data-character="orange"
        className="absolute bottom-0 transition-all duration-700 ease-in-out"
        style={{
          left: 0,
          width: 240,
          height: 200,
          zIndex: 3,
          backgroundColor: "#FF9B6B",
          borderRadius: "120px 120px 0 0",
          transform: passwordShown
            ? "skewX(0deg)"
            : `skewX(${orange.bodySkew}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        <div
          className="absolute flex gap-8 transition-all duration-200 ease-out"
          style={{
            left: passwordShown ? 50 : 82 + orange.faceX,
            top: passwordShown ? 85 : 90 + orange.faceY,
          }}
        >
          <Pupil
            size={12}
            maxDistance={5}
            pupilColor={INK}
            forceLookX={passwordShown ? -5 : undefined}
            forceLookY={passwordShown ? -4 : undefined}
            mouse={mouse}
          />
          <Pupil
            size={12}
            maxDistance={5}
            pupilColor={INK}
            forceLookX={passwordShown ? -5 : undefined}
            forceLookY={passwordShown ? -4 : undefined}
            mouse={mouse}
          />
        </div>
      </div>

      <div
        ref={yellowRef}
        data-character="yellow"
        className="absolute bottom-0 transition-all duration-700 ease-in-out"
        style={{
          left: 310,
          width: 140,
          height: 230,
          backgroundColor: "#E8D754",
          borderRadius: "70px 70px 0 0",
          zIndex: 4,
          transform: passwordShown
            ? "skewX(0deg)"
            : `skewX(${yellow.bodySkew}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        <div
          className="absolute flex gap-6 transition-all duration-200 ease-out"
          style={{
            left: passwordShown ? 20 : 52 + yellow.faceX,
            top: passwordShown ? 35 : 40 + yellow.faceY,
          }}
        >
          <Pupil
            size={12}
            maxDistance={5}
            pupilColor={INK}
            forceLookX={passwordShown ? -5 : undefined}
            forceLookY={passwordShown ? -4 : undefined}
            mouse={mouse}
          />
          <Pupil
            size={12}
            maxDistance={5}
            pupilColor={INK}
            forceLookX={passwordShown ? -5 : undefined}
            forceLookY={passwordShown ? -4 : undefined}
            mouse={mouse}
          />
        </div>
        <div
          className="absolute h-[4px] w-20 rounded-full transition-all duration-200 ease-out"
          style={{
            left: passwordShown ? 10 : 40 + yellow.faceX,
            top: passwordShown ? 88 : 88 + yellow.faceY,
            backgroundColor: INK,
          }}
        />
      </div>
    </div>
  );
}
